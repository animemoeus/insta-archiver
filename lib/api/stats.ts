import { buildApiUrl, fetchJson, type FetchJsonInit } from "./client";
import type { SiteStatistics } from "./types";

export function getStatistics(init?: FetchJsonInit): Promise<SiteStatistics> {
  return fetchJson<SiteStatistics>(buildApiUrl("/instagram/statistic/"), {
    auth: false,
    ...init,
  });
}
