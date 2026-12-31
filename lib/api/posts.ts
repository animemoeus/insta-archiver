import { buildApiUrl, fetchJson, type FetchJsonInit } from "./client";
import type { Paginated, Post, PostListItem } from "./types";

export function getPosts(
  cursorUrl?: string | null,
  userUuid?: string,
  search?: string,
  pageSize = 60,
  ordering?: string,
  init?: FetchJsonInit
) {
  const url =
    cursorUrl ??
    buildApiUrl("/instagram/posts/", {
      page_size: String(pageSize),
      user: userUuid,
      search: search || undefined,
      ordering: ordering || undefined,
    });
  return fetchJson<Paginated<PostListItem>>(url, { auth: false, ...init });
}

export function getPost(id: string) {
  return fetchJson<Post>(buildApiUrl(`/instagram/posts/${id}/`), {
    auth: false,
  });
}

export function getSimilarPosts(postId: string, cursorUrl?: string | null) {
  const url =
    cursorUrl ??
    buildApiUrl(`/instagram/posts/${postId}/similar/`, { page_size: "24" });
  return fetchJson<Paginated<PostListItem>>(url, { auth: false });
}
