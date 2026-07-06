"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getListUsers = void 0;
const prismaClient_1 = require("../db/prismaClient");
const pagination_util_1 = require("../utils/pagination.util");
const getListUsers = async (req, res) => {
    try {
        const { page, pageSize, skip, take } = (0, pagination_util_1.parsePaginationQuery)(req.query);
        const searchStr = String(req.query.search ?? "").trim();
        const where = {};
        if (searchStr) {
            where.OR = [
                { email: { contains: searchStr } },
                { name: { contains: searchStr } },
                { lastname: { contains: searchStr } },
            ];
        }
        const [totalRows, users] = await Promise.all([
            prismaClient_1.prisma.users.count({ where }),
            prismaClient_1.prisma.users.findMany({
                where,
                skip,
                take,
                orderBy: { idUser: "desc" },
            }),
        ]);
        const pagination = (0, pagination_util_1.buildPaginationMeta)(page, pageSize, totalRows);
        const formattedUsers = bigIntToNumber(users.map((u) => ({
            ...u,
            createdAT: u.createdAT?.toISOString(),
        })));
        return res.status(200).json({
            ok: true,
            message: "OK!",
            page,
            totalPages: pagination.totalPages,
            totalUsers: totalRows,
            users: formattedUsers,
            data: {
                data: formattedUsers,
                users: formattedUsers,
                totalUsers: totalRows,
                totalRows,
                pagination,
            },
        });
    }
    catch (error) {
        return res.status(500).json({
            ok: false,
            message: "Error interno del servidor",
            error: error.message,
        });
    }
};
exports.getListUsers = getListUsers;
function bigIntToNumber(obj) {
    if (typeof obj === "bigint")
        return Number(obj);
    if (Array.isArray(obj))
        return obj.map(bigIntToNumber);
    if (obj && typeof obj === "object") {
        const newObj = {};
        for (const key in obj) {
            newObj[key] = bigIntToNumber(obj[key]);
        }
        return newObj;
    }
    return obj;
}
//# sourceMappingURL=users.controllers.js.map