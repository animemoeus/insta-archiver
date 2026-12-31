"use client";

import { useParams } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import type { SiteStatistics, Story } from "@/lib/api/types";
import { findCachedItem } from "@/lib/cached-item";
import { queryKeys } from "@/lib/query-keys";
import { StoryDetailSkeleton } from "./story-detail-content";

export default function Loading() {
  const { storyId } = useParams<{ storyId: string }>();
  const queryClient = useQueryClient();
  const cachedStory = findCachedItem<Story>(
    queryClient,
    "stories",
    (s) => s.story_id === storyId
  );
  const stats = cachedStory
    ? undefined
    : queryClient.getQueryData<SiteStatistics>(queryKeys.stats);
  const story =
    cachedStory ??
    (Array.isArray(stats?.popular_stories)
      ? stats.popular_stories.find((s) => s.story_id === storyId)
      : undefined);
  return <StoryDetailSkeleton story={story} />;
}
