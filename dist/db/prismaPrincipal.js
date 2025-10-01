"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.prismaPrincipal = void 0;
const prisma_principal_1 = require("./../../generated/prisma-principal");
const globalForPrincipal = globalThis;
exports.prismaPrincipal = globalForPrincipal.prismaPrincipal ?? new prisma_principal_1.PrismaClient();
if (process.env.NODE_ENV !== "production") {
    globalForPrincipal.prismaPrincipal = exports.prismaPrincipal;
}
//# sourceMappingURL=prismaPrincipal.js.map