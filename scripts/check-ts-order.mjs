import dotenv from "dotenv";
import { PrismaClient } from "../generated/prisma/index.js";
dotenv.config({ path: ".env.local" });
const p = new PrismaClient();
const r = await p.techsmart_orders.findFirst({
  where: { idOrder: 401n },
  select: { xmlPedido: true, wsError: true, status: true },
});
console.log("status:", r?.status);
console.log("wsError:", r?.wsError);
await p.$disconnect();
