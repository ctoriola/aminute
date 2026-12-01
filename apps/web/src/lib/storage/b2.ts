import "server-only";

import {
  DeleteObjectCommand,
  DeleteObjectsCommand,
  GetObjectCommand,
  HeadObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { HttpError } from "@/lib/http/errors";

/** Recordings live in a private Backblaze B2 bucket, reached with its S3-compatible API. */
export const SIGNED_GET_SECONDS = 60 * 60; // providers fetch audio with these (spec: 1 hour)
export const SIGNED_PUT_SECONDS = 15 * 60;

let client: { key: string; s3: S3Client } | null = null;

/**
 * Accepts the endpoint as B2 shows it ("s3.eu-central-003.backblazeb2.com"), with https://,
 * with a trailing slash, or with the bucket name in front; returns "https://s3.<region>.backblazeb2.com".
 */
export function normaliseEndpoint(raw: string | undefined): { endpoint: string; region: string } | null {
  const host = raw
    ?.trim()
    .replace(/^https?:\/\//i, "")
    .replace(/\/.*$/, "")
    .toLowerCase();
  const region = host?.match(/(?:^|\.)s3\.([a-z0-9-]+)\.backblazeb2\.com$/)?.[1];
  if (!host || !region) return null;
  return { endpoint: `https://s3.${region}.backblazeb2.com`, region };
}

function config() {
  const ep = normaliseEndpoint(process.env.B2_S3_ENDPOINT);
  const region = process.env.B2_REGION?.trim() || ep?.region;
  const bucket = process.env.B2_BUCKET?.trim();
  const accessKeyId = process.env.B2_KEY_ID?.trim();
  const secretAccessKey = process.env.B2_APPLICATION_KEY?.trim();
  if (!ep || !region || !bucket || !accessKeyId || !secretAccessKey) {
    throw new HttpError(503, "storage_not_configured");
  }
  return { endpoint: ep.endpoint, region, bucket, accessKeyId, secretAccessKey };
}

function s3(): { s3: S3Client; bucket: string } {
  const c = config();
  const key = [c.endpoint, c.region, c.accessKeyId].join("|");
  if (client?.key !== key) client = { key, s3: new S3Client({
    endpoint: c.endpoint,
    region: c.region,
    credentials: { accessKeyId: c.accessKeyId, secretAccessKey: c.secretAccessKey },
    // B2 does not accept the SDK's default CRC32 checksum headers on presigned uploads.
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
  }) };
  return { s3: client.s3, bucket: c.bucket };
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
 * Sets the bucket's CORS rule with B2's native API (the documented way to allow S3 uploads from browsers).
 * The key needs the writeBuckets capability: B2 keys limited to one bucket don't have it.
 * Returns "ok" or a short code such as "missing_writeBuckets".
 */
export async function setBucketCorsNative(origins: string[], fetchImpl: typeof fetch = fetch): Promise<string> {
  const keyId = process.env.B2_KEY_ID?.trim();
  const appKey = process.env.B2_APPLICATION_KEY?.trim();
  const bucketName = process.env.B2_BUCKET?.trim();
  if (!keyId || !appKey || !bucketName) return "storage_not_configured";
  try {
    const authRes = await fetchImpl("https://api.backblazeb2.com/b2api/v2/b2_authorize_account", {
      headers: { Authorization: `Basic ${Buffer.from(`${keyId}:${appKey}`).toString("base64")}` },
    });
    if (!authRes.ok) return `authorize_http_${authRes.status}`;
    const auth = (await authRes.json()) as {
      accountId: string;
      authorizationToken: string;
      apiUrl: string;
      allowed?: { bucketId?: string | null; bucketName?: string | null; capabilities?: string[] };
    };
    if (!auth.allowed?.capabilities?.includes("writeBuckets")) return "missing_writeBuckets";
    const call = async (name: string, body: unknown) => {
      const res = await fetchImpl(`${auth.apiUrl}/b2api/v2/${name}`, {
        method: "POST",
        headers: { Authorization: auth.authorizationToken, "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error(`${name}_http_${res.status}`);
      return res.json() as Promise<Record<string, unknown>>;
    };
    let bucketId = auth.allowed.bucketName === bucketName ? auth.allowed.bucketId : null;
    if (!bucketId) {
      const list = (await call("b2_list_buckets", { accountId: auth.accountId, bucketName })) as {
        buckets?: { bucketId: string }[];
      };
      bucketId = list.buckets?.[0]?.bucketId ?? null;
    }
    if (!bucketId) return "bucket_not_found";
    await call("b2_update_bucket", {
      accountId: auth.accountId,
      bucketId,
      corsRules: [
        {
          corsRuleName: "aminuteUploads",
          allowedOrigins: origins,
          allowedOperations: ["s3_put", "s3_get", "s3_head"],
          allowedHeaders: ["content-type", "range"],
          exposeHeaders: ["etag"],
          maxAgeSeconds: 3600,
        },
      ],
    });
    return "ok";
  } catch (err) {
    return ((err as Error).message || "error").slice(0, 60);
  }
}
