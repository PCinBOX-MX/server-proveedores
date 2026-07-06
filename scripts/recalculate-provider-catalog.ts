import "../src/config/loadEnv";
import {
  recalculateAllProviderCatalogs,
  recalculateProviderCatalog,
} from "../src/services/catalog-sync.service";
import { TECHSMART_PROVIDER_ID } from "../src/constants/techsmart.constants";
import { DICOTECH_PROVIDER_ID } from "../src/constants/branches.constants";
import { prisma } from "../src/db/prismaClient";

function printStats(label: string, stats: Awaited<ReturnType<typeof recalculateProviderCatalog>>) {
  console.log(`\n=== ${label} (proveedor ${stats.providerId}) ===`);
  if (stats.tipoCambio != null) {
    console.log("Tipo de cambio Banxico FIX: %s", stats.tipoCambio);
  }
  console.log("Filas en FTP: %s", stats.catalogRows);
  console.log("products_providers actualizados: %s", stats.providersUpdated);
  console.log("products_providers omitidos: %s", stats.providersSkipped);
  console.log("products actualizados: %s", stats.productsUpdated);
  console.log("products sin publicar: %s", stats.productsSkipped);
  console.log("stock por sucursal actualizado: %s", stats.branchStockUpdated);

  if (stats.errors.length > 0) {
    console.log("\nAvisos (%s):", stats.errors.length);
    for (const err of stats.errors.slice(0, 25)) {
      console.log(" - %s", err);
    }
    if (stats.errors.length > 25) {
      console.log(" ... y %s más", stats.errors.length - 25);
    }
  }
}

async function main() {
  const arg = process.argv[2];
  console.log(
    "Recalculando catálogo (precios base, precios finales y stock por sucursal)...",
  );
  console.log("NODE_ENV=%s", process.env.NODE_ENV || "undefined");

  let results: Awaited<ReturnType<typeof recalculateAllProviderCatalogs>>;

  if (arg === "techsmart" || arg === "2") {
    results = [await recalculateProviderCatalog(TECHSMART_PROVIDER_ID)];
  } else if (arg === "dicotech" || arg === "3") {
    results = [await recalculateProviderCatalog(DICOTECH_PROVIDER_ID)];
  } else {
    results = await recalculateAllProviderCatalogs();
  }

  for (const stats of results) {
    const label =
      stats.providerId === TECHSMART_PROVIDER_ID
        ? "TechSmart"
        : stats.providerId === DICOTECH_PROVIDER_ID
          ? "Dicotech"
          : `Proveedor ${stats.providerId}`;
    printStats(label, stats);
  }

  const sample = await prisma.products.findFirst({
    where: { idProductExt: "TVPCEASUDR505O8G", providerId: TECHSMART_PROVIDER_ID },
    select: {
      idProduct: true,
      idProductExt: true,
      price: true,
      stock: true,
      product_stock: { include: { branches: true } },
    },
  });

  if (sample) {
    console.log("\nMuestra TVPCEASUDR505O8G:");
    console.log(
      JSON.stringify(
        {
          idProduct: Number(sample.idProduct),
          price: Number(sample.price),
          stock: sample.stock,
          branches: sample.product_stock.map((row) => ({
            name: row.branches?.name,
            stock: row.stock,
          })),
        },
        null,
        2,
      ),
    );

    const providerRow = await prisma.products_providers.findFirst({
      where: { idProductExt: "TVPCEASUDR505O8G" },
      select: { price: true, dolares: true, profitMargin: true, stock: true },
    });
    if (providerRow) {
      console.log("products_providers:", {
        price: Number(providerRow.price),
        dolares: providerRow.dolares,
        profitMargin: Number(providerRow.profitMargin ?? 0),
        stock: providerRow.stock,
      });
    }
  }

  console.log("\nRecálculo terminado.");
}

main()
  .catch((error) => {
    console.error("Error en recálculo de catálogo:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
