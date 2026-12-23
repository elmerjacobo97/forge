import { redirect } from "next/navigation";
import { z } from "zod";

import { getCurrentUser } from "@/features/auth/server";
import { Posts } from "@/features/posts/posts";
import { parsePostFilters } from "@/features/posts/schemas/post-filters";
import { postsService } from "@/features/posts/services/posts-service";
import { todayForPosts, toMonth } from "@/features/posts/utils/dates";

export default async function PostsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [params, user] = await Promise.all([searchParams, getCurrentUser()]);
  if (!user) redirect("/login");

  const today = todayForPosts();
  const filters = parsePostFilters(params, toMonth(today));
  const linkedId = z.uuid().safeParse(params.post);

  const [{ posts, hasMorePublished }, accounts, linkedPost] = await Promise.all([
    postsService.fetchPage(filters),
    postsService.listAccounts(),
    linkedId.success ? postsService.findPost(linkedId.data) : null,
  ]);

  return (
    <Posts
      userId={user.id}
      posts={posts}
      hasMorePublished={hasMorePublished}
      linkedPost={linkedPost}
      accounts={accounts}
      filters={filters}
      today={today}
    />
  );
}
