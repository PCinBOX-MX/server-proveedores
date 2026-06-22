import { Request, Response } from "express";
import { prismaPrincipal } from "../db/prismaPrincipal";
import {
  buildPaginationMeta,
  parsePaginationQuery,
} from "../utils/pagination.util";

export const getListUsers = async (req: Request, res: Response) => {
  try {
    const { page, pageSize, skip, take } = parsePaginationQuery(req.query);

    const [totalRows, users] = await Promise.all([
      prismaPrincipal.users.count(),
      prismaPrincipal.users.findMany({
        skip,
        take,
        orderBy: { idUser: "desc" },
      }),
    ]);

    const pagination = buildPaginationMeta(page, pageSize, totalRows);
    const formattedUsers = bigIntToNumber(
      users.map((u) => ({
        ...u,
        createdAT: u.createdAT?.toISOString(),
      })),
    );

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
  } catch (error: any) {
    return res.status(500).json({
      ok: false,
      message: "Error interno del servidor",
      error: error.message,
    });
  }
};

function bigIntToNumber(obj: any): any {
  if (typeof obj === "bigint") return Number(obj);
  if (Array.isArray(obj)) return obj.map(bigIntToNumber);
  if (obj && typeof obj === "object") {
    const newObj: any = {};
    for (const key in obj) {
      newObj[key] = bigIntToNumber(obj[key]);
    }
    return newObj;
  }
  return obj;
}
