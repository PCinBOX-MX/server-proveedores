/**
 * Repara productos TechSmart cuyo idProductExt quedó con el GSKU placeholder del XML.
 * Uso: DATABASE_URL=... node scripts/repair-techsmart-product-codes.mjs
 */
import { PrismaClient } from "../generated/prisma/index.js";

const PLACEHOLDER_GSKU = "X8EyxF6SOXlBRWJ3h/IdVg==";

const prisma = new PrismaClient();

function isPlaceholderGsku(value) {
  const trimmed = String(value || "").trim();
  if (!trimmed) return false;
  if (trimmed === PLACEHOLDER_GSKU) return true;
  return (
    trimmed.length >= 16 &&
    /^[A-Za-z0-9+/]+=*$/.test(trimmed) &&
    (trimmed.includes("=") || trimmed.includes("+") || trimmed.includes("/"))
  );
}

async function main() {
  const broken = await prisma.products.findMany({
    where: {
      providerId: 2,
      OR: [
        { idProductExt: PLACEHOLDER_GSKU },
        { sku: PLACEHOLDER_GSKU },
      ],
    },
    select: {
      idProduct: true,
      idProductExt: true,
      sku: true,
      name: true,
    },
  });

  console.log(`Encontrados ${broken.length} productos con GSKU placeholder`);

  let fixed = 0;
  for (const product of broken) {
    const ext = String(product.idProductExt || "").trim();
    const sku = String(product.sku || "").trim();

    if (isPlaceholderGsku(ext) && sku && !isPlaceholderGsku(sku)) {
      await prisma.products.update({
        where: { idProduct: product.idProduct },
        data: { idProductExt: sku, sku: null },
      });
      console.log(`  Fixed swap: ${product.idProduct} -> clave=${sku}`);
      fixed++;
      continue;
    }

    if (!isPlaceholderGsku(ext) && isPlaceholderGsku(sku)) {
      await prisma.products.update({
        where: { idProduct: product.idProduct },
        data: { sku: null },
      });
      console.log(`  Cleared bad sku: ${product.idProduct} clave=${ext}`);
      fixed++;
    }
  }

  const rtx = await prisma.products.findFirst({
    where: {
      providerId: 2,
      OR: [
        { idProductExt: "TVPCEASUDR505O8G" },
        { sku: "TVPCEASUDR505O8G" },
        { name: { contains: "RTX5050-O8G" } },
      ],
    },
    select: { idProduct: true, idProductExt: true, sku: true, name: true },
  });

  if (rtx) {
    const needsFix =
      rtx.idProductExt !== "TVPCEASUDR505O8G" ||
      isPlaceholderGsku(rtx.sku) ||
      rtx.sku === "TVPCEASUDR505O8G";

    if (needsFix) {
      await prisma.products.update({
        where: { idProduct: rtx.idProduct },
        data: {
          idProductExt: "TVPCEASUDR505O8G",
          sku: "DUAL-RTX5050-O8G",
        },
      });
      console.log(`  Fixed RTX5050 product ${rtx.idProduct}`);
      fixed++;
    } else if (!rtx.sku) {
      await prisma.products.update({
        where: { idProduct: rtx.idProduct },
        data: { sku: "DUAL-RTX5050-O8G" },
      });
      console.log(`  Set RTX5050 sku for product ${rtx.idProduct}`);
      fixed++;
    } else {
      console.log(`  RTX5050 OK: idProductExt=${rtx.idProductExt} sku=${rtx.sku}`);
    }
  }

  console.log(`Reparados: ${fixed}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
