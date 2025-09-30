import { PrismaClient as PrismaInventarioClient } from "./../../generated/prisma-inventario";

// 👇 Mejor usar tipado explícito para global
const globalForInventario = globalThis as {
  prismaInventario?: PrismaInventarioClient;
};

// 👇 Declara el tipo al exportar
export const prismaInventario: PrismaInventarioClient =
  globalForInventario.prismaInventario ?? new PrismaInventarioClient();

if (process.env.NODE_ENV !== "production") {
  globalForInventario.prismaInventario = prismaInventario;
}
