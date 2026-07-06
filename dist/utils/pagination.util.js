"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MAX_PAGE_SIZE = exports.DEFAULT_PAGE_SIZE = void 0;
exports.parsePaginationQuery = parsePaginationQuery;
exports.buildPaginationMeta = buildPaginationMeta;
exports.DEFAULT_PAGE_SIZE = 25;
exports.MAX_PAGE_SIZE = 50;
function parsePaginationQuery(query) {
    const page = Math.max(1, Number(query.page) || 1);
    const rawSize = Number(query.pageSize ?? query.limit) || exports.DEFAULT_PAGE_SIZE;
    const pageSize = Math.min(exports.MAX_PAGE_SIZE, Math.max(1, Number.isFinite(rawSize) ? rawSize : exports.DEFAULT_PAGE_SIZE));
    const skip = (page - 1) * pageSize;
    return { page, pageSize, skip, take: pageSize };
}
function buildPaginationMeta(page, pageSize, totalRows) {
    return {
        page,
        pageSize,
        totalRows,
        totalPages: totalRows > 0 ? Math.ceil(totalRows / pageSize) : 0,
    };
}
//# sourceMappingURL=pagination.util.js.map