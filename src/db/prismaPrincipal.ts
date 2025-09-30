import { PrismaClient as PrismaPrincipalClient } from "./../../generated/prisma-principal";

const globalForPrincipal = globalThis as {
  prismaPrincipal?: PrismaPrincipalClient;
};

export const prismaPrincipal: PrismaPrincipalClient =
  globalForPrincipal.prismaPrincipal ?? new PrismaPrincipalClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrincipal.prismaPrincipal = prismaPrincipal;
}
