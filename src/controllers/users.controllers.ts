import { Request, Response } from "express";
import bcrypt from "bcrypt";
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
    // Filtro por tipo de cuenta (lista cerrada; cualquier otro valor se ignora = todos).
    const roleFilter = String(req.query.role ?? "").trim();
    if (roleFilter === "cashier" || roleFilter === "customer") {
      where.role = roleFilter;
    }
    if (searchStr) {
      where.OR = [
        { email: { contains: searchStr } },
        { username: { contains: searchStr } },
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

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
/** Nombre de usuario de login: minúsculas, números, punto, guion y guion bajo. */
const USERNAME_REGEX = /^[a-z0-9][a-z0-9._-]{2,39}$/;
/** Correo interno para cajeros sin correo (la columna email es obligatoria). */
const NO_EMAIL_DOMAIN = "sin-correo.local";
const placeholderEmail = (username: string) => `${username}@${NO_EMAIL_DOMAIN}`;
const ADMIN_PASS_MAX_FAILS = 5;
const ADMIN_PASS_LOCK_MS = 15 * 60_000;
/** Fallos de contraseña de admin al crear usuarios (en memoria del proceso). */
const adminPassFails = new Map<string, { count: number; lockedUntil: number }>();

/**
 * El admin confirma su propia contraseña para dar de alta usuarios.
 * Devuelve null si es correcta o el mensaje de error. Tras 5 fallos se bloquea 15 min.
 */
async function verifyAdminPassword(adminId: bigint, rawPassword: unknown): Promise<string | null> {
  const password = String(rawPassword ?? "");
  if (!password) return "Ingresa tu contraseña de administrador.";
  const key = adminId.toString();
  const now = Date.now();
  const st = adminPassFails.get(key);
  if (st && st.lockedUntil > now) {
    const mins = Math.ceil((st.lockedUntil - now) / 60_000);
    return `Demasiados intentos fallidos. Intenta de nuevo en ${mins} minuto${mins === 1 ? "" : "s"}.`;
  }
  const admin = await prisma.users.findUnique({
    where: { idUser: adminId },
    select: { password: true },
  });
  const ok = !!admin?.password && (await bcrypt.compare(password, admin.password));
  if (!ok) {
    const count = (st && st.lockedUntil <= now && st.lockedUntil !== 0 ? 0 : st?.count ?? 0) + 1;
    adminPassFails.set(key, {
      count: count >= ADMIN_PASS_MAX_FAILS ? 0 : count,
      lockedUntil: count >= ADMIN_PASS_MAX_FAILS ? now + ADMIN_PASS_LOCK_MS : 0,
    });
    return "Tu contraseña de administrador es incorrecta.";
  }
  adminPassFails.delete(key);
  return null;
}

/**
 * Validación mínima de contraseña. La fortaleza NO bloquea el registro: el panel
 * avisa al admin si es débil y él decide. Aquí solo se exigen límites técnicos
 * (bcrypt ignora lo que pase de 72 bytes).
 */
export function getPasswordStrengthError(password: string): string | null {
  if (Buffer.byteLength(password, "utf8") > 72) {
    return "La contraseña es demasiado larga (máximo 72 caracteres).";
  }
  return null;
}

/** Roles que el panel admin puede asignar al crear usuarios (lista cerrada). */
const CREATABLE_ROLES = ["customer", "cashier"] as const;
type CreatableRole = (typeof CREATABLE_ROLES)[number];

/**
 * Crea un usuario desde el panel admin con rol "customer" o "cashier".
 * Solo un usuario con rol admin puede ejecutarlo. El rol se valida contra una
 * lista cerrada: nunca se acepta admin/support/provider desde el body.
 * Sin rol en el body (ruta legacy /createCashier) se asume "cashier".
 */
export const createCashierUser = async (req: CustomRequestI, res: Response) => {
  try {
    const actorId = req.idUser != null ? BigInt(req.idUser as any) : null;
    const actor = actorId
      ? await prisma.users.findUnique({
          where: { idUser: actorId },
          select: { role: true, active: true },
        })
      : null;
    if (!actor || actor.role !== "admin" || actor.active === 0) {
      return res.status(403).json({
        ok: false,
        message: "No tienes permisos para crear usuarios.",
      });
    }

    const body = req.body || {};
    const name = String(body.name ?? "").trim();
    const lastname = String(body.lastname ?? "").trim();
    let email = String(body.email ?? "").trim().toLowerCase();
    const username = String(body.username ?? "").trim().toLowerCase();
    const password = String(body.password ?? "");
    const confirmPassword = String(body.confirmPassword ?? "");
    const rawRole = body.role == null || body.role === "" ? "cashier" : String(body.role);
    if (!(CREATABLE_ROLES as readonly string[]).includes(rawRole)) {
      return res.status(400).json({
        ok: false,
        message: "Tipo de usuario inválido. Elige Cliente o Cajero.",
      });
    }
    const role = rawRole as CreatableRole;

    const isCashier = role === "cashier";
    if (!name || !lastname || !password || (!isCashier && !email)) {
      return res.status(400).json({
        ok: false,
        message: isCashier
          ? "Nombre, apellido, usuario y contraseña son obligatorios."
          : "Nombre, apellido, correo y contraseña son obligatorios.",
      });
    }
    if (isCashier && !username) {
      return res.status(400).json({ ok: false, message: "El nombre de usuario es obligatorio." });
    }
    if (name.length > 100 || lastname.length > 100 || email.length > 100) {
      return res.status(400).json({
        ok: false,
        message: "Nombre, apellido o correo exceden la longitud permitida.",
      });
    }
    if (isCashier && !USERNAME_REGEX.test(username)) {
      return res.status(400).json({
        ok: false,
        message:
          "El usuario debe tener de 3 a 40 caracteres: letras minúsculas, números, punto, guion o guion bajo.",
      });
    }
    if (email && !EMAIL_REGEX.test(email)) {
      return res.status(400).json({ ok: false, message: "Correo electrónico inválido." });
    }
    if (email.endsWith(`@${NO_EMAIL_DOMAIN}`)) {
      return res.status(400).json({ ok: false, message: "Correo electrónico inválido." });
    }
    if (isCashier && !email) email = placeholderEmail(username);
    if (password !== confirmPassword) {
      return res.status(400).json({ ok: false, message: "Las contraseñas no coinciden." });
    }
    const strengthError = getPasswordStrengthError(password);
    if (strengthError) {
      return res.status(400).json({ ok: false, message: strengthError });
    }

    const existing = await prisma.users.findFirst({
      where: { email },
      select: { idUser: true },
    });
    if (existing) {
      return res.status(409).json({
        ok: false,
        message: "Ya existe un usuario con ese correo.",
      });
    }
    if (isCashier) {
      const dupUser = await prisma.users.findFirst({
        where: { username },
        select: { idUser: true },
      });
      if (dupUser) {
        return res.status(409).json({
          ok: false,
          message: "Ya existe un usuario con ese nombre de usuario.",
        });
      }
    }

    // Último paso antes de crear: confirma la contraseña del admin que registra.
    const passError = await verifyAdminPassword(actorId!, body.adminPassword);
    if (passError) {
      return res.status(403).json({ ok: false, message: passError, code: "ADMIN_PASSWORD_INVALID" });
    }

    const hashed = await bcrypt.hash(password, 10);
    const created = await prisma.users.create({
      data: {
        name,
        lastname,
        email,
        username: isCashier ? username : null,
        password: hashed,
        role,
        active: 1,
      },
      select: {
        idUser: true,
        name: true,
        lastname: true,
        email: true,
        username: true,
        role: true,
        active: true,
        createdAT: true,
      },
    });

    return res.status(201).json({
      ok: true,
      message: "Usuario creado correctamente.",
      user: bigIntToNumber({ ...created, createdAT: created.createdAT?.toISOString() }),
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

/**
 * Restablece la contraseña de un CAJERO. Solo admin. El objetivo debe tener rol
 * "cashier" y estar activo: no sirve para admin/support/clientes.
 */
export const resetCashierPassword = async (req: CustomRequestI, res: Response) => {
  try {
    const actorId = Number(req.idUser);
    const actor = Number.isSafeInteger(actorId) && actorId > 0
      ? await prisma.users.findUnique({
          where: { idUser: actorId },
          select: { role: true, active: true },
        })
      : null;
    if (!actor || actor.role !== "admin" || actor.active === 0) {
      return res.status(403).json({
        ok: false,
        message: "Solo un administrador puede restablecer contraseñas.",
      });
    }

    const targetId = Number(req.params.idUser);
    if (!Number.isSafeInteger(targetId) || targetId <= 0) {
      return res.status(400).json({ ok: false, message: "Usuario inválido." });
    }
    const password = String(req.body?.password ?? "");
    const confirmPassword = String(req.body?.confirmPassword ?? "");
    if (!password) {
      return res.status(400).json({ ok: false, message: "Indica la nueva contraseña." });
    }
    if (password !== confirmPassword) {
      return res.status(400).json({ ok: false, message: "Las contraseñas no coinciden." });
    }
    const strengthError = getPasswordStrengthError(password);
    if (strengthError) {
      return res.status(400).json({ ok: false, message: strengthError });
    }

    const target = await prisma.users.findUnique({
      where: { idUser: targetId },
      select: { idUser: true, role: true, active: true },
    });
    if (!target || target.role !== "cashier") {
      return res.status(404).json({
        ok: false,
        message: "Solo se puede restablecer la contraseña de cuentas de cajero.",
      });
    }
    if (target.active === 0) {
      return res.status(400).json({ ok: false, message: "La cuenta del cajero está inactiva." });
    }

    const hashed = await bcrypt.hash(password, 10);
    await prisma.users.update({
      where: { idUser: targetId },
      data: { password: hashed },
    });
    // Seguridad: tras cambiar la contraseña, los navegadores "habituales" de esa cuenta
    // dejan de serlo (tendrá que verificar con código otra vez). Tabla de pcinbox-server.
    try {
      await prisma.$executeRaw`DELETE FROM staff_trusted_devices WHERE idUser = ${targetId}`;
    } catch (error) {
      console.warn("[resetCashierPassword] no se pudieron revocar dispositivos:", error);
    }
    return res.json({ ok: true, message: "Contraseña restablecida." });
  } catch (error) {
    console.error("[resetCashierPassword]", error);
    return res.status(500).json({
      ok: false,
      message: "No fue posible restablecer la contraseña.",
    });
  }
};

/**
 * Edita los datos de un CAJERO (nombre, apellido, correo, teléfono). Solo admin.
 * El objetivo debe tener rol "cashier": no sirve para admin/support/clientes.
 * No cambia contraseña ni rol (eso tiene sus propios flujos).
 */
export const updateCashierUser = async (req: CustomRequestI, res: Response) => {
  try {
    const actorId = Number(req.idUser);
    const actor = Number.isSafeInteger(actorId) && actorId > 0
      ? await prisma.users.findUnique({
          where: { idUser: actorId },
          select: { role: true, active: true },
        })
      : null;
    if (!actor || actor.role !== "admin" || actor.active === 0) {
      return res.status(403).json({
        ok: false,
        message: "Solo un administrador puede editar cajeros.",
      });
    }

    const targetId = Number(req.params.idUser);
    if (!Number.isSafeInteger(targetId) || targetId <= 0) {
      return res.status(400).json({ ok: false, message: "Usuario inválido." });
    }

    const body = req.body || {};
    const name = String(body.name ?? "").trim();
    const lastname = String(body.lastname ?? "").trim();
    let email = String(body.email ?? "").trim().toLowerCase();
    const usernameIn = String(body.username ?? "").trim().toLowerCase();
    const phone = String(body.phone ?? "").trim();

    if (!name || !lastname) {
      return res.status(400).json({
        ok: false,
        message: "Nombre y apellido son obligatorios.",
      });
    }
    if (usernameIn && !USERNAME_REGEX.test(usernameIn)) {
      return res.status(400).json({
        ok: false,
        message:
          "El usuario debe tener de 3 a 40 caracteres: letras minúsculas, números, punto, guion o guion bajo.",
      });
    }
    if (name.length > 100 || lastname.length > 100 || email.length > 100) {
      return res.status(400).json({
        ok: false,
        message: "Nombre, apellido o correo exceden la longitud permitida.",
      });
    }
    if (phone.length > 45) {
      return res.status(400).json({ ok: false, message: "El teléfono es demasiado largo." });
    }
    if (email && (!EMAIL_REGEX.test(email) || email.endsWith(`@${NO_EMAIL_DOMAIN}`))) {
      return res.status(400).json({ ok: false, message: "Correo electrónico inválido." });
    }

    const target = await prisma.users.findUnique({
      where: { idUser: targetId },
      select: { idUser: true, role: true, active: true, username: true },
    });
    if (!target || target.role !== "cashier") {
      return res.status(404).json({
        ok: false,
        message: "Solo se puede editar información de cuentas de cajero.",
      });
    }
    if (target.active === 0) {
      return res.status(400).json({ ok: false, message: "La cuenta del cajero está inactiva." });
    }

    const finalUsername = usernameIn || target.username || "";
    if (!email && !finalUsername) {
      return res.status(400).json({
        ok: false,
        message: "Indica un correo o un nombre de usuario para que pueda iniciar sesión.",
      });
    }
    if (!email) email = placeholderEmail(finalUsername);

    const duplicate = await prisma.users.findFirst({
      where: { email, NOT: { idUser: targetId } },
      select: { idUser: true },
    });
    if (duplicate) {
      return res.status(409).json({
        ok: false,
        message: "Ya existe otro usuario con ese correo.",
      });
    }
    if (finalUsername) {
      const dupUser = await prisma.users.findFirst({
        where: { username: finalUsername, NOT: { idUser: targetId } },
        select: { idUser: true },
      });
      if (dupUser) {
        return res.status(409).json({
          ok: false,
          message: "Ya existe otro usuario con ese nombre de usuario.",
        });
      }
    }

    const updated = await prisma.users.update({
      where: { idUser: targetId },
      data: { name, lastname, email, username: finalUsername || null, phone: phone || null },
      select: {
        idUser: true,
        name: true,
        lastname: true,
        email: true,
        username: true,
        phone: true,
        role: true,
        active: true,
      },
    });
    return res.json({
      ok: true,
      message: "Cajero actualizado.",
      user: bigIntToNumber(updated),
    });
  } catch (error) {
    console.error("[updateCashierUser]", error);
    return res.status(500).json({
      ok: false,
      message: "No fue posible actualizar al cajero.",
    });
  }
};
