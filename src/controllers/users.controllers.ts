import { Request, Response } from "express";
import { prisma } from "../db/prismaClient";
import { Prisma } from "../../generated/prisma";
import {
  buildPaginationMeta,
  parsePaginationQuery,
} from "../utils/pagination.util";
import CustomRequestI from "../interfaces/customrequest.interface";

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

/**
 * Soft-delete: users.active 1 → 0 (no borra la fila).
 * Bloquea auto-desactivación y cuentas con rol admin.
 */
export const deactivateUser = async (req: CustomRequestI, res: Response) => {
  try {
    const rawId = req.params.idUser;
    const idUser = Number(rawId);
    if (!Number.isFinite(idUser) || idUser <= 0) {
      return res.status(400).json({
        ok: false,
        message: "Identificador de usuario inválido.",
      });
    }

    const actorId = req.idUser != null ? Number(req.idUser) : null;
    if (actorId != null && actorId === idUser) {
      return res.status(400).json({
        ok: false,
        message: "No puedes desactivar tu propia cuenta desde este panel.",
      });
    }

    const user = await prisma.users.findUnique({
      where: { idUser: BigInt(idUser) },
      select: {
        idUser: true,
        name: true,
        lastname: true,
        email: true,
        active: true,
        role: true,
      },
    });

    if (!user) {
      return res.status(404).json({
        ok: false,
        message: "Usuario no encontrado.",
      });
    }

    if (user.role === "admin") {
      return res.status(403).json({
        ok: false,
        message: "No se puede desactivar una cuenta de administrador.",
      });
    }

    if (user.active === 0) {
      return res.status(409).json({
        ok: false,
        message: "Esta cuenta ya está desactivada.",
      });
    }

    const updated = await prisma.users.update({
      where: { idUser: BigInt(idUser) },
      data: { active: 0 },
      select: {
        idUser: true,
        name: true,
        lastname: true,
        email: true,
        active: true,
      },
    });

    return res.status(200).json({
      ok: true,
      message: "Cuenta desactivada correctamente.",
      user: bigIntToNumber(updated),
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
