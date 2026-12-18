import { redirect } from "next/navigation";

export default async function NotesRedirectPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const query = new URLSearchParams();

  for (const [key, value] of Object.entries(params)) {
    if (Array.isArray(value)) {
      for (const item of value) {
        if (item.length > 0) query.append(key, item);
      }
    } else if (typeof value === "string" && value.length > 0) {
      query.set(key, value);
    }
  }

  const qs = query.toString();
  redirect(qs ? `/docs?${qs}` : "/docs");
}
