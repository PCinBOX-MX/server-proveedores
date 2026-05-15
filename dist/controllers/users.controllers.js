"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getListUsers = void 0;
const prismaPrincipal_1 = require("../db/prismaPrincipal");
const getListUsers = async (req, res) => {
    try {
        const { page } = req.query;
        const pageInt = page ? parseInt(page.toString()) : 1;
        const LIMIT = 25;
        const users = await prismaPrincipal_1.prismaPrincipal.users.findMany({
            skip: (pageInt - 1) * LIMIT,
            orderBy: {
                idUser: "desc",
            },
            take: LIMIT,
        });
        const total = await prismaPrincipal_1.prismaPrincipal?.users.count();
        res.status(200).json({
            page,
            totalPages: Math.ceil(total / LIMIT),
            totalUsers: total,
            users: bigIntToNumber(users.map((u) => {
                return {
                    ...u,
                    createdAT: u.createdAT?.toISOString(),
                };
            })),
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