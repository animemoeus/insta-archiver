"use client";

import { useParams } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import type { PostListItem, SiteStatistics } from "@/lib/api/types";
import { findCachedItem } from "@/lib/cached-item";
import { queryKeys } from "@/lib/query-keys";
import { PostDetailSkeleton } from "./post-detail-content";

export default function Loading() {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const cachedPost = findCachedItem<PostListItem>(
    queryClient,
    "posts",
    (p) => p.id === id
  );
  const stats = cachedPost
    ? undefined
    : queryClient.getQueryData<SiteStatistics>(queryKeys.stats);
  const post =
    cachedPost ??
    (Array.isArray(stats?.popular_posts)
      ? stats.popular_posts.find((p) => p.id === id)
      : undefined);
  return <PostDetailSkeleton post={post} />;
}
