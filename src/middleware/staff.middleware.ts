import { NextFunction, Response } from "express";
import CustomRequestI from "../interfaces/customrequest.interface";
import { prisma } from "../db/prismaClient";

/** Solo personal del panel (admin / support). Los cajeros y clientes quedan fuera. */
export const MiddleStaffRoute = async (
  req: CustomRequestI,
  res: Response,
  next: NextFunction,
) => {
  try {
    const userId = Number(req.idUser);
    if (!Number.isSafeInteger(userId) || userId <= 0) {
      return res.status(401).json({ message: "Sesión inválida" });
    }
    const user = await prisma.users.findFirst({
      where: { idUser: userId, active: 1 },
      select: { role: true },
    });
    if (user?.role !== "admin" && user?.role !== "support") {
      return res.status(403).json({
        ok: false,
        message: "No tienes permisos para esta acción.",
      });
    }
    next();
  } catch {
    return res.status(500).json({
      ok: false,
      message: "No fue posible validar los permisos.",
    });
  }
};
