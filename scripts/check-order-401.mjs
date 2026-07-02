import dotenv from "dotenv";
import { PrismaClient } from "../generated/prisma/index.js";

dotenv.config({ path: ".env.local" });
const prisma = new PrismaClient();

const order = await prisma.order.findFirst({
  where: { idOrder: 401 },
  include: {
    sales: { include: { products: true, shipments: true } },
    shipments: true,
    techsmart_orders: true,
  },
});

console.log(JSON.stringify(order, (_, v) => (typeof v === "bigint" ? v.toString() : v), 2));

await prisma.$disconnect();
