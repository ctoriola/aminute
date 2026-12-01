// TEMPORARY diagnostic (remove once Vercel API routes work): loads server modules one by one.
export async function GET(req: Request) {
  const probe = new URL(req.url).searchParams.get("probe");
  const result: Record<string, string> = { node: process.version };
  if (probe) {
    const loaders: Record<string, () => Promise<unknown>> = {
      zod: () => import("zod"),
      shared: () => import("@aminute/shared"),
      "firebase-admin/app": () => import("firebase-admin/app"),
      "firebase-admin/auth": () => import("firebase-admin/auth"),
      "firebase-admin/firestore": () => import("firebase-admin/firestore"),
      cors: () => import("@/lib/http/cors"),
      errors: () => import("@/lib/http/errors"),
      admin: () => import("@/lib/firebase/admin"),
      auth: () => import("@/lib/auth/getUserFromRequest"),
    };
    for (const [name, load] of Object.entries(loaders)) {
      try {
        await load();
        result[name] = "ok";
      } catch (err) {
        result[name] = `${(err as Error).name}: ${(err as Error).message}`.slice(0, 300);
      }
    }
  }
  return Response.json(result);
}
