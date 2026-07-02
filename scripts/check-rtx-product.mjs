import dotenv from "dotenv";
import { PrismaClient } from "../generated/prisma/index.js";

dotenv.config({ path: ".env.local" });
const prisma = new PrismaClient();

const product = await prisma.products.findFirst({
  where: { idProductExt: "TVPCEASUDR505O8G", providerId: 2 },
  select: {
    idProduct: true,
    idProductExt: true,
    sku: true,
    stock: true,
    name: true,
  },
});

console.log("product:", product);

if (product) {
  const stocks = await prisma.product_stock.findMany({
    where: { productId: product.idProduct },
    include: { branches: { select: { name: true } } },
  });
  console.log("branch stocks:", stocks);
}

const order = await prisma.order.findFirst({
  where: {
    active: 1,
    sales: {
      some: {
        products: { idProductExt: "TVPCEASUDR505O8G" },
      },
    },
  },
  select: { idOrder: true },
  orderBy: { idOrder: "desc" },
});

console.log("latest order with RTX:", order);

await prisma.$disconnect();
