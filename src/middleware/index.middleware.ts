import { NextFunction, Response } from "express";
import jwt from "jsonwebtoken";
import "../config/loadEnv";
import CustomRequestI from "./../interfaces/customrequest.interface";
import { prisma } from "./../db/prismaClient";
import { extractAuthToken } from "../utils/authCookie.util";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);
const CLIENT_HEADER = "x-pcinbox-client";

function hasBearerHeader(req: CustomRequestI): boolean {
  const auth = req.headers.authorization;
  return Boolean(auth && auth.startsWith("Bearer ") && auth.length > 8);
}

function rejectCookieOnlyCsrf(req: CustomRequestI, res: Response): boolean {
  const method = String(req.method || "GET").toUpperCase();
  if (SAFE_METHODS.has(method)) return false;
  if (hasBearerHeader(req)) return false;
  const marker = String(req.headers[CLIENT_HEADER] || "").trim();
  if (marker === "1") return false;
  res.status(403).json({
    ok: false,
    message: "Solicitud rechazada (falta cabecera anti-CSRF).",
  });
  return true;
}

export const MiddleAuthRoute = async (
  req: CustomRequestI,
  res: Response,
  next: NextFunction,
) => {
  const token = extractAuthToken(req);

  if (!token) {
    return res.status(401).json({ message: "Token no proporcionado" });
  }

  if (rejectCookieOnlyCsrf(req, res)) {
    return;
  }

  try {
    const secret = process.env.KEY_JWT || "";
    const decoded: any = jwt.verify(token, secret);

    if (!decoded) {
      return res.status(401).json({ message: "Token expirado o invalido" });
    }

    if (!decoded.idUser) {
      const slcUser = await prisma.users.findFirst({
        where: { email: decoded.email },
        select: { idUser: true },
      });
      req.idUser = slcUser?.idUser;
      next();
      return;
    }

    req.idUser = decoded.idUser;
    next();
  } catch {
    return res.status(401).json({ message: "Token inválido o expirado" });
  }
};
