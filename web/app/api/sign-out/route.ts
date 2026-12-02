import { auth } from "@/lib/auth";

// Sign-out as a plain form POST: no auth client JavaScript on every page, and the 303 is a full
// page load, so no signed-in content stays in the client router cache.
export async function POST(req: Request) {
  const origin = req.headers.get("origin");
  if (origin && origin !== new URL(req.url).origin) return new Response("forbidden", { status: 403 });
  const form = await req.formData();
  const locale = form.get("locale") === "hi" ? "hi" : "en";
  const result = await auth.api.signOut({ headers: req.headers, asResponse: true });
  const headers = new Headers({ location: `/${locale}`, "cache-control": "no-store" });
  for (const cookie of result.headers.getSetCookie()) headers.append("set-cookie", cookie);
  return new Response(null, { status: 303, headers });
}
