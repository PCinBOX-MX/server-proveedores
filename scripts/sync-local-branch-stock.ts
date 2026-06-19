import dotenv from "dotenv";
import path from "path";
import { prismaPrincipal } from "../src/db/prismaPrincipal";
import { reconcileAllProviderProductsLocally } from "../src/services/branch-stock.service";

dotenv.config({ path: path.resolve(__dirname, "../.env.local") });

async function main() {
  console.log("Sincronizando stock por sucursal (NODE_ENV=%s)...", process.env.NODE_ENV);

  const result = await reconcileAllProviderProductsLocally();

  const sample = await prismaPrincipal.products.findFirst({
    where: { upc: "889523050101" },
    select: {
      idProduct: true,
      upc: true,
      providerId: true,
      stock: true,
      product_stock: {
        include: { branches: true },
      },
    },
  });

  if (sample) {
    console.log("\nMuestra UPC 889523050101:");
    console.log(
      JSON.stringify(
        {
          idProduct: Number(sample.idProduct),
          providerId: Number(sample.providerId),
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
  }

  console.log(
    "\nListo. Productos TechSmart: %s | Productos Dicotech: %s",
    result.techsmart,
    result.dicotech,
  );
}

main()
  .catch((error) => {
    console.error("Error al sincronizar stock local:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prismaPrincipal.$disconnect();
  });
