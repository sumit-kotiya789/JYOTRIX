import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { auth } from "./auth";

// Dynamic (reads request headers): call only inside <Suspense> boundaries.
export const getSession = cache(async () => auth.api.getSession({ headers: await headers() }));

export async function requireUser(locale: string, next: string) {
  const session = await getSession();
  if (!session) redirect(`/${locale}/login?next=${encodeURIComponent(next)}`);
  return session.user;
}
