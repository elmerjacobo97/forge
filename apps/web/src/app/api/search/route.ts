import { NextResponse } from "next/server";
import { z } from "zod";

import { getCurrentUser } from "@/features/auth/server";
import { SEARCH_MAX_QUERY_LENGTH, SEARCH_MIN_QUERY_LENGTH } from "@/features/search/config";
import { searchService } from "@/features/search/services/search-service";

const querySchema = z.string().trim().min(SEARCH_MIN_QUERY_LENGTH).max(SEARCH_MAX_QUERY_LENGTH);

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in to search." }, { status: 401 });
  }

  const query = querySchema.safeParse(new URL(request.url).searchParams.get("q"));
  if (!query.success) {
    return NextResponse.json({ error: "Invalid search." }, { status: 400 });
  }

  try {
    return NextResponse.json(await searchService.search(query.data));
  } catch {
    return NextResponse.json({ error: "Failed to search." }, { status: 500 });
  }
}
