export const DEFAULT_PAGE_SIZE = 25;
export const MAX_PAGE_SIZE = 50;

export interface PaginationMeta {
  page: number;
  pageSize: number;
  totalRows: number;
  totalPages: number;
}

export function parsePaginationQuery(query: {
  page?: unknown;
  pageSize?: unknown;
  limit?: unknown;
}): { page: number; pageSize: number; skip: number; take: number } {
  const page = Math.max(1, Number(query.page) || 1);
  const rawSize =
    Number(query.pageSize ?? query.limit) || DEFAULT_PAGE_SIZE;
  const pageSize = Math.min(
    MAX_PAGE_SIZE,
    Math.max(1, Number.isFinite(rawSize) ? rawSize : DEFAULT_PAGE_SIZE),
  );
  const skip = (page - 1) * pageSize;

  return { page, pageSize, skip, take: pageSize };
}

export function buildPaginationMeta(
  page: number,
  pageSize: number,
  totalRows: number,
): PaginationMeta {
  return {
    page,
    pageSize,
    totalRows,
    totalPages: totalRows > 0 ? Math.ceil(totalRows / pageSize) : 0,
  };
}
