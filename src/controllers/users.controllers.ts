import { Request, Response } from "express";
import { prisma } from "../db/prismaClient";
import { Prisma } from "../../generated/prisma";
import {
  buildPaginationMeta,
  parsePaginationQuery,
} from "../utils/pagination.util";

export const getListUsers = async (req: Request, res: Response) => {
  try {
    const { page, pageSize, skip, take } = parsePaginationQuery(req.query);
    const searchStr = String(req.query.search ?? "").trim();

    const where: Prisma.usersWhereInput = {};
    if (searchStr) {
      where.OR = [
        { email: { contains: searchStr } },
        { name: { contains: searchStr } },
        { lastname: { contains: searchStr } },
      ];
    }

    const [totalRows, users] = await Promise.all([
      prisma.users.count({ where }),
      prisma.users.findMany({
        where,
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
