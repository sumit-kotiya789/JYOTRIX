import { redirect } from "next/navigation";

export default async function ProPage({ params }: PageProps<"/[locale]/pro">) {
  const { locale } = await params;
  redirect(`/${locale}/pro/clients`);
}
