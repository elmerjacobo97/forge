import type { PostBlogStatus, PostFormat, PostStatus } from "../types";

export const POST_STATUS_LABELS: Record<PostStatus, string> = {
  idea: "Idea",
  scheduled: "Scheduled",
  published: "Published",
};

export const POST_STATUS_DOT: Record<PostStatus, string> = {
  idea: "bg-slate-400",
  scheduled: "bg-sky-400",
  published: "bg-emerald-400",
};

export const POST_FORMAT_LABELS: Record<PostFormat, string> = {
  carousel: "Carousel",
  video: "Video",
  both: "Carousel + video",
};

export const POST_BLOG_STATUS_LABELS: Record<PostBlogStatus, string> = {
  none: "No blog",
  pending: "Blog pending",
  published: "On the blog",
};
