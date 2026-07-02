import dotenv from "dotenv";
import { PrismaClient } from "../generated/prisma/index.js";

dotenv.config({ path: ".env.local" });
const prisma = new PrismaClient();

await prisma.product_stock.updateMany({
  where: { productId: 59n, branchId: 1n },
  data: { stock: 282 },
});

await prisma.product_stock.updateMany({
  where: { productId: 59n, branchId: 2n },
  data: { stock: 258 },
});

await prisma.products.update({
  where: { idProduct: 59n },
  data: { stock: 540 },
});

await prisma.techsmart_orders.updateMany({
  where: { idOrder: 401n, status: "failed" },
  data: { wsError: null, status: "pending" },
});

console.log("RTX5050 stock synced from FTP and order 401 reset to pending");
await prisma.$disconnect();
