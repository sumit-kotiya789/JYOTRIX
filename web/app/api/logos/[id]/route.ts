import { LOGO_HEADERS } from "@/lib/logo";
import { getStorage } from "@/lib/storage";

// Pandit logos (spec A32). Keys are random, so the URL is unguessable and content-addressed:
// a new upload gets a new key, which makes the response safe to cache forever.
export async function GET(_req: Request, { params }: RouteContext<"/api/logos/[id]">) {
  const { id } = await params;
  if (!/^[a-f0-9]{24}$/.test(id)) return new Response("not found", { status: 404 });
  const file = await (await getStorage()).get(`logos/${id}`);
  if (!file) return new Response("not found", { status: 404 });
  return new Response(new Uint8Array(file.data), {
    headers: { ...LOGO_HEADERS, "content-type": file.contentType },
  });
}
