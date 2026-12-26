import { setCookieValue, useCookieValue } from "@/lib/hooks/use-cookie-value";

const REVIEWER_NAME_COOKIE = "forge_reviewer_name";

function writeName(name: string) {
  setCookieValue(REVIEWER_NAME_COOKIE, name);
}

/** The reader's name, shared by every comment form so they type it only once. */
export function useReviewerName() {
  const name = useCookieValue(REVIEWER_NAME_COOKIE);
  return [name, writeName] as const;
}
