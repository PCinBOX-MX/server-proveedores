import { Request, Response } from "express";
import { prismaPrincipal } from "../db/prismaPrincipal";

export const getListUsers = async (req: Request, res: Response) => {
  try {
    const { page, pageSize: pageSizeQuery, search } = req.query;

    const pageInt = page ? parseInt(page.toString()) : 1;
    const LIMIT = Math.min(100, Math.max(1, Number(pageSizeQuery) || 25));

    const where: Record<string, unknown> = {};
    const searchStr = search?.toString().trim();
    if (searchStr) {
      where.OR = [
        { email: { contains: searchStr } },
        { name: { contains: searchStr } },
        { lastname: { contains: searchStr } },
      ];
    }

    const users = await prismaPrincipal.users.findMany({
      where,
      skip: (pageInt - 1) * LIMIT,
      orderBy: { idUser: "desc" },
      take: LIMIT,
    });

    const total = await prismaPrincipal?.users.count({ where });

    res.status(200).json({
      page,
      totalPages: Math.ceil(total / LIMIT),
      totalUsers: total,
      users: bigIntToNumber(
        users.map((u) => {
          return {
            ...u,
            createdAT: u!.createdAT?.toISOString(),
          };
        }),
      ),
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
