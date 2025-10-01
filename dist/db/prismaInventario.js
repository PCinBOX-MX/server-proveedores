"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.prismaInventario = void 0;
const prisma_inventario_1 = require("./../../generated/prisma-inventario");
// 👇 Mejor usar tipado explícito para global
const globalForInventario = globalThis;
// 👇 Declara el tipo al exportar
exports.prismaInventario = globalForInventario.prismaInventario ?? new prisma_inventario_1.PrismaClient();
if (process.env.NODE_ENV !== "production") {
    globalForInventario.prismaInventario = exports.prismaInventario;
}
//# sourceMappingURL=prismaInventario.js.map