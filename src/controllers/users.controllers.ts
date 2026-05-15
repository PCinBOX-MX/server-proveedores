import { Request, Response } from "express";
import { prismaPrincipal } from "../db/prismaPrincipal";

export const getListUsers = async (req: Request, res: Response) => {
  try {
    const { page } = req.query;

    const pageInt = page ? parseInt(page!.toString()) : 1;
    const LIMIT = 25;

    const users = await prismaPrincipal.users.findMany({
      skip: (pageInt - 1) * LIMIT,
      orderBy: {
        idUser: "desc",
      },
      take: LIMIT,
    });

    const total = await prismaPrincipal?.users.count();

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
