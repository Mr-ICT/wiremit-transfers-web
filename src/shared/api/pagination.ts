import "server-only";

import type { ListQuery, Pagination } from "@/shared/types/api";

import type { ApiListResponse } from "./envelope";

export const DEFAULT_PAGE_LIMIT = 20;
export const MAX_PAGE_LIMIT = 100;

/** One page of a cursor-paginated list, ready for a "Load more" button. */
export type Page<T> = {
  items: T[];
  /** Pass back as `cursor` to load the next page; null on the last page. */
  nextCursor: string | null;
  hasMore: boolean;
};

export function toPage<T>(response: ApiListResponse<T>): Page<T> {
  return {
    items: response.data,
    nextCursor: nextCursorOf(response.pagination),
    hasMore: response.pagination.hasMore,
  };
}

/** The cursor for the next page, or null when there is none. */
export function nextCursorOf(pagination: Pagination): string | null {
  return pagination.hasMore ? pagination.nextCursor : null;
}

/**
 * `limit` and `cursor` as query parameters. The limit is clamped to 1–100 (the API rejects more);
 * an empty cursor is dropped so the first page is requested.
 */
export function listQuery(query: ListQuery = {}): Record<string, string> {
  const params: Record<string, string> = {};
  if (query.limit !== undefined) {
    params.limit = String(Math.min(MAX_PAGE_LIMIT, Math.max(1, Math.trunc(query.limit))));
  }
  if (query.cursor) {
    params.cursor = query.cursor;
  }
  return params;
}
