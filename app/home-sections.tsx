"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, GridFour } from "@phosphor-icons/react";
import { useStatistics } from "@/hooks/use-stats";
import type { PostListItem, SiteStatisticCountKey } from "@/lib/api/types";
import { formatCount } from "@/lib/format";
import { getPostAspectRatio, PostCard } from "@/components/posts/post-card";
import { InfiniteGrid } from "@/components/ui/infinite-grid";
import { StoryCard } from "@/components/stories/story-card";
import { SearchInput } from "@/components/ui/search-input";
import { CardSkeletonGrid, Skeleton } from "@/components/ui/skeleton";
import { COLUMNS_2_3_4_5 } from "@/components/ui/grid-columns";

const noop = () => {};
const getPostKey = (post: PostListItem) => post.id;
const renderMasonryPost = (post: PostListItem) => (
  <PostCard post={post} aspectRatio={getPostAspectRatio(post)} />
);

export function HomeSearchForm() {
  const router = useRouter();
  const [query, setQuery] = useState("");

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const trimmed = query.trim().replace(/^@/, "");
    router.push(trimmed ? `/users?q=${encodeURIComponent(trimmed)}` : "/users");
  }

  return (
    <form
      onSubmit={onSubmit}
      className="mx-auto mt-6 flex max-w-md flex-col gap-2 sm:flex-row"
    >
      <div className="flex-1">
        <SearchInput
          value={query}
          onChange={setQuery}
          onClear={() => setQuery("")}
          placeholder="Search by @username or name..."
          aria-label="Look up an Instagram user"
        />
      </div>
      <button
        type="submit"
        className="flex min-h-11 shrink-0 cursor-pointer items-center justify-center rounded-lg bg-accent px-5 text-sm font-medium text-accent-foreground transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        Find user
      </button>
    </form>
  );
}

export function StatCount({ statKey }: { statKey: SiteStatisticCountKey }) {
  const { data, isLoading } = useStatistics();

  if (isLoading) {
    return <Skeleton className="h-7 w-14 sm:h-8" />;
  }

  if (!data) {
    return (
      <p
        className="text-xl font-semibold tabular-nums text-muted-foreground sm:text-2xl"
        title="Archive totals unavailable"
      >
        —
      </p>
    );
  }

  const raw = data[statKey];
  return (
    <p
      className="text-xl font-semibold tabular-nums text-foreground sm:text-2xl"
      title={raw.toLocaleString("en-US")}
    >
      {formatCount(raw)}
    </p>
  );
}

export function HomeStatsErrorNotice() {
  const { data, isError, refetch } = useStatistics();
  if (!isError || data) return null;

  return (
    <div
      role="alert"
      className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-border bg-card px-4 py-2.5 text-sm"
    >
      <p className="text-muted-foreground">
        Couldn&apos;t load archive totals and popular content.
      </p>
      <button
        type="button"
        onClick={() => void refetch()}
        className="flex min-h-11 cursor-pointer items-center rounded-lg px-3 text-sm font-medium text-accent hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        Try again
      </button>
    </div>
  );
}

function PopularSection({
  title,
  href,
  isLoading,
  skeletonAspectClass,
  masonry = false,
  children,
}: {
  title: string;
  href: string;
  isLoading: boolean;
  skeletonAspectClass: string;
  /** Children lay themselves out (e.g. a masonry InfiniteGrid). */
  masonry?: boolean;
  children: React.ReactNode;
}) {
  return (
    <section className="mt-16">
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-2xl font-semibold text-foreground">{title}</h2>
        <Link
          href={href}
          className="flex min-h-11 shrink-0 items-center gap-1 whitespace-nowrap rounded-lg px-1 text-sm font-medium text-accent hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          Browse all <ArrowRight size={16} aria-hidden="true" />
        </Link>
      </div>
      {isLoading ? (
        <div className="mt-6">
          <CardSkeletonGrid
            count={10}
            columns={COLUMNS_2_3_4_5}
            aspectClass={skeletonAspectClass}
            showFooter={false}
          />
        </div>
      ) : masonry ? (
        <div className="mt-6">{children}</div>
      ) : (
        <div className={`mt-6 grid gap-4 ${COLUMNS_2_3_4_5.className}`}>
          {children}
        </div>
      )}
    </section>
  );
}

export function PopularStories() {
  const { data, isLoading } = useStatistics();
  const stories = Array.isArray(data?.popular_stories)
    ? data.popular_stories
    : [];

  if (!isLoading && stories.length === 0) return null;

  return (
    <PopularSection
      title="Popular stories"
      href="/stories"
      isLoading={isLoading}
      skeletonAspectClass="aspect-[9/16]"
    >
      {stories.map((story) => (
        <StoryCard key={story.story_id} story={story} />
      ))}
    </PopularSection>
  );
}

export function PopularPosts() {
  const { data, isLoading } = useStatistics();
  const posts = Array.isArray(data?.popular_posts) ? data.popular_posts : [];

  if (!isLoading && posts.length === 0) return null;

  return (
    <PopularSection
      title="Popular posts"
      href="/posts"
      isLoading={isLoading}
      skeletonAspectClass="aspect-square"
      masonry
    >
      <InfiniteGrid
        items={posts}
        getKey={getPostKey}
        renderItem={renderMasonryPost}
        hasNextPage={false}
        isFetchingNextPage={false}
        fetchNextPage={noop}
        isLoading={false}
        isError={false}
        onRetry={noop}
        emptyIcon={GridFour}
        emptyTitle="No posts archived yet"
        columns={COLUMNS_2_3_4_5}
        cardAspectRatio={1}
        getItemAspectRatio={getPostAspectRatio}
        scrollKey="home:popular-posts"
      />
    </PopularSection>
  );
}
