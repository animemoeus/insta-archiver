import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { getPost, getPosts, getSimilarPosts } from "@/lib/api/posts";
import {
  POPULAR_HOME_LIMIT,
  POPULAR_ORDERING,
  queryKeys,
} from "@/lib/query-keys";

const INFINITE_LIST_STALE_TIME = 5 * 60_000;
const INFINITE_LIST_GC_TIME = 15 * 60_000;

export function useInfinitePosts(
  userUuid?: string,
  search?: string,
  ordering?: string
) {
  return useInfiniteQuery({
    queryKey: queryKeys.posts.list(userUuid, search, ordering),
    queryFn: ({ pageParam }) =>
      getPosts(pageParam, userUuid, search, undefined, ordering),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => lastPage.next,
    staleTime: INFINITE_LIST_STALE_TIME,
    gcTime: INFINITE_LIST_GC_TIME,
    refetchOnWindowFocus: false,
  });
}

export function usePopularPosts() {
  return useQuery({
    queryKey: queryKeys.posts.popular(),
    queryFn: () =>
      getPosts(
        undefined,
        undefined,
        undefined,
        POPULAR_HOME_LIMIT,
        POPULAR_ORDERING
      ),
    staleTime: INFINITE_LIST_STALE_TIME,
    refetchOnWindowFocus: false,
  });
}

export function usePost(id: string) {
  return useQuery({
    queryKey: queryKeys.posts.detail(id),
    queryFn: () => getPost(id),
    staleTime: INFINITE_LIST_STALE_TIME,
    refetchOnWindowFocus: false,
  });
}

export function useSimilarPosts(postId: string) {
  return useInfiniteQuery({
    queryKey: queryKeys.posts.similar(postId),
    queryFn: ({ pageParam }) => getSimilarPosts(postId, pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => lastPage.next,
    staleTime: INFINITE_LIST_STALE_TIME,
    gcTime: INFINITE_LIST_GC_TIME,
    refetchOnWindowFocus: false,
  });
}
