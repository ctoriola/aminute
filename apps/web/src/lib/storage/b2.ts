import "server-only";

import {
  DeleteObjectCommand,
  DeleteObjectsCommand,
  GetObjectCommand,
  HeadObjectCommand,
  ListObjectsV2Command,
  PutBucketCorsCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { HttpError } from "@/lib/http/errors";

/** Recordings live in a private Backblaze B2 bucket, reached with its S3-compatible API. */
export const SIGNED_GET_SECONDS = 60 * 60; // providers fetch audio with these (spec: 1 hour)
export const SIGNED_PUT_SECONDS = 15 * 60;

let client: S3Client | null = null;

function config() {
  const endpoint = process.env.B2_S3_ENDPOINT;
  const region = process.env.B2_REGION || endpoint?.match(/s3\.([a-z0-9-]+)\.backblazeb2\.com/)?.[1];
  const bucket = process.env.B2_BUCKET;
  const accessKeyId = process.env.B2_KEY_ID;
  const secretAccessKey = process.env.B2_APPLICATION_KEY;
  if (!endpoint || !region || !bucket || !accessKeyId || !secretAccessKey) {
    throw new HttpError(503, "storage_not_configured");
  }
  return { endpoint, region, bucket, accessKeyId, secretAccessKey };
}

function s3(): { s3: S3Client; bucket: string } {
  const c = config();
  client ??= new S3Client({
    endpoint: c.endpoint,
    region: c.region,
    credentials: { accessKeyId: c.accessKeyId, secretAccessKey: c.secretAccessKey },
    // B2 does not accept the SDK's default CRC32 checksum headers on presigned uploads.
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
  });
  return { s3: client, bucket: c.bucket };
}

const KEY_PATTERN = /^[A-Za-z0-9_-]{1,128}\/[A-Za-z0-9_-]{1,128}\/(single|mic|tab)-\d{1,4}\.(webm|ogg|mp3|m4a|mp4|wav)$/;

/** Keys must be {userId}/{meetingId}/{track}-{segment}.{ext} inside the caller's own folder. */
export function assertOwnKey(userId: string, key: string): void {
  if (!KEY_PATTERN.test(key) || !key.startsWith(`${userId}/`)) throw new HttpError(403, "forbidden_key");
}

export async function signedGetUrl(key: string, seconds = SIGNED_GET_SECONDS): Promise<string> {
  const { s3: c, bucket } = s3();
  return getSignedUrl(c, new GetObjectCommand({ Bucket: bucket, Key: key }), { expiresIn: seconds });
}

export async function signedPutUrl(key: string, contentType: string, seconds = SIGNED_PUT_SECONDS): Promise<string> {
  const { s3: c, bucket } = s3();
  // Signing content-type means the upload must use exactly this audio type.
  return getSignedUrl(c, new PutObjectCommand({ Bucket: bucket, Key: key, ContentType: contentType }), {
    expiresIn: seconds,
    signableHeaders: new Set(["content-type"]),
  });
}

/** Size in bytes, or null if the object does not exist. */
export async function objectSize(key: string): Promise<number | null> {
  const { s3: c, bucket } = s3();
  try {
    const head = await c.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
    return head.ContentLength ?? 0;
  } catch (err) {
    if ((err as { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode === 404) return null;
    throw err;
  }
}

export async function deleteObject(key: string): Promise<void> {
  const { s3: c, bucket } = s3();
  await c.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
}

/** Deletes every object under a prefix such as "{userId}/{meetingId}/". */
export async function deletePrefix(prefix: string): Promise<void> {
  if (!/^[A-Za-z0-9_-]+\/[A-Za-z0-9_-]+\/$/.test(prefix)) throw new Error("unsafe_prefix");
  const { s3: c, bucket } = s3();
  let token: string | undefined;
  do {
    const page = await c.send(new ListObjectsV2Command({ Bucket: bucket, Prefix: prefix, ContinuationToken: token }));
    const keys = (page.Contents ?? []).map((o) => ({ Key: o.Key! }));
    if (keys.length) await c.send(new DeleteObjectsCommand({ Bucket: bucket, Delete: { Objects: keys, Quiet: true } }));
    token = page.IsTruncated ? page.NextContinuationToken : undefined;
  } while (token);
}

/**
 * Lets browsers (dashboard, extension) PUT and GET objects with presigned URLs.
 * Needs a B2 key allowed to change bucket settings; returns an error code otherwise.
 */
export async function putBucketCors(origins: string[]): Promise<"ok" | string> {
  const { s3: c, bucket } = s3();
  try {
    await c.send(
      new PutBucketCorsCommand({
        Bucket: bucket,
        CORSConfiguration: {
          CORSRules: [
            {
              AllowedOrigins: origins,
              AllowedMethods: ["PUT", "GET", "HEAD"],
              AllowedHeaders: ["*"],
              ExposeHeaders: ["ETag"],
              MaxAgeSeconds: 3600,
            },
          ],
        },
      }),
    );
    return "ok";
  } catch (err) {
    const e = err as { name?: string; $metadata?: { httpStatusCode?: number } };
    return `${e.name ?? "error"}_${e.$metadata?.httpStatusCode ?? 0}`;
  }
}
