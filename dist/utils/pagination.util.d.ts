export declare const DEFAULT_PAGE_SIZE = 25;
export declare const MAX_PAGE_SIZE = 50;
export interface PaginationMeta {
    page: number;
    pageSize: number;
    totalRows: number;
    totalPages: number;
}
export declare function parsePaginationQuery(query: {
    page?: unknown;
    pageSize?: unknown;
    limit?: unknown;
}): {
    page: number;
    pageSize: number;
    skip: number;
    take: number;
};
export declare function buildPaginationMeta(page: number, pageSize: number, totalRows: number): PaginationMeta;
//# sourceMappingURL=pagination.util.d.ts.map