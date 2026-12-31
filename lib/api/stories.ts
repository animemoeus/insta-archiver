import { buildApiUrl, fetchJson, type FetchJsonInit } from "./client";
import type { Paginated, Story } from "./types";

export function getStories(
  cursorUrl?: string | null,
  userUuid?: string,
  search?: string,
  pageSize = 60,
  ordering?: string,
  init?: FetchJsonInit
) {
  const url =
    cursorUrl ??
    buildApiUrl("/instagram/stories/", {
      page_size: String(pageSize),
      user: userUuid,
      search: search || undefined,
      ordering: ordering || undefined,
    });
  return fetchJson<Paginated<Story>>(url, { auth: false, ...init });
}

export function getStory(storyId: string) {
  return fetchJson<Story>(buildApiUrl(`/instagram/stories/${storyId}/`));
}

export function getSimilarStories(storyId: string, cursorUrl?: string | null) {
  const url =
    cursorUrl ??
    buildApiUrl(`/instagram/stories/${storyId}/similar/`, { page_size: "24" });
  return fetchJson<Paginated<Story>>(url);
}
