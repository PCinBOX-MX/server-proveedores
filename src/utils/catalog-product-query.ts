import { Prisma } from "../../generated/prisma";
import { prisma } from "../db/prismaClient";
import { parseMaybeJson } from "./product-images.util";

export function isPrismaNapiStringError(error: unknown): boolean {
  const message = String((error as { message?: string })?.message ?? error ?? "");
  return (
    message.includes("Failed to convert rust") ||
    message.includes("into napi `string`")
  );
}

type CatalogProductInclude = {
  reviews: { select: { rating: true } };
  providers: true;
  product_stock: { include: { branches: true } };
};

const catalogProductInclude: CatalogProductInclude = {
  reviews: { select: { rating: true } },
  providers: true,
  product_stock: {
    include: {
      branches: true,
    },
  },
};

function sanitizeDbText(value: string | null | undefined): string | null {
  if (value == null || value === "") return null;
  return value.replace(/\u0000/g, "");
}

async function loadSanitizedTextFields(ids: bigint[]) {
  const extras = new Map<
    number,
    {
      description: string | null;
      caracteristicas: unknown;
      image_url: unknown;
    }
  >();

  if (!ids.length) return extras;

  const chunkSize = 150;
  for (let index = 0; index < ids.length; index += chunkSize) {
    const chunk = ids.slice(index, index + chunkSize);
    const rows = await prisma.$queryRaw<
      Array<{
        idProduct: bigint;
        description: string | null;
        caracteristicas: string | null;
        image_url: string | null;
      }>
    >`
      SELECT
        idProduct,
        CONVERT(CAST(IFNULL(description, '') AS BINARY) USING utf8mb4) AS description,
        CONVERT(CAST(IFNULL(caracteristicas, '') AS BINARY) USING utf8mb4) AS caracteristicas,
        CONVERT(CAST(IFNULL(image_url, '') AS BINARY) USING utf8mb4) AS image_url
      FROM products
      WHERE idProduct IN (${Prisma.join(chunk)})
    `;

    for (const row of rows) {
      extras.set(Number(row.idProduct), {
        description: sanitizeDbText(row.description),
        caracteristicas: parseMaybeJson(sanitizeDbText(row.caracteristicas), null),
        image_url: parseMaybeJson(sanitizeDbText(row.image_url), []),
      });
    }
  }

  return extras;
}

async function findCatalogProductsSlim(where: Prisma.productsWhereInput) {
  const rows = await prisma.products.findMany({
    where,
    select: {
      idProduct: true,
      idProductExt: true,
      name: true,
      price: true,
      stock: true,
      sku: true,
      upc: true,
      width: true,
      height: true,
      largo: true,
      peso: true,
      rating: true,
      categoryId: true,
      marcaId: true,
      providerId: true,
      isPC: true,
      licenseType: true,
      createdAt: true,
      active: true,
      reviews: { select: { rating: true } },
      providers: true,
      product_stock: {
        include: {
          branches: true,
        },
      },
    },
  });

  const extras = await loadSanitizedTextFields(rows.map((row) => row.idProduct));

  return rows.map((row) => {
    const extra = extras.get(Number(row.idProduct));
    return {
      ...row,
      description: extra?.description ?? null,
      caracteristicas: extra?.caracteristicas ?? null,
      image_url: extra?.image_url ?? [],
    };
  });
}

async function findCatalogProductsById(where: Prisma.productsWhereInput) {
  const idRows = await prisma.products.findMany({
    where,
    select: { idProduct: true },
  });

  const products: any[] = [];
  for (const { idProduct } of idRows) {
    try {
      const product = await prisma.products.findUnique({
        where: { idProduct },
        include: catalogProductInclude,
      });
      if (product) products.push(product);
    } catch (error) {
      console.warn(
        `[catalog] skipping product ${idProduct.toString()}:`,
        (error as Error)?.message ?? error,
      );
      try {
        const slim = await findCatalogProductsSlim({ idProduct });
        if (slim[0]) products.push(slim[0]);
      } catch {
        // skip unreadable row
      }
    }
  }

  return products;
}

export async function findCatalogProductsForClient(
  where: Prisma.productsWhereInput,
) {
  try {
    return await prisma.products.findMany({
      where,
      include: catalogProductInclude,
    });
  } catch (error) {
    if (!isPrismaNapiStringError(error)) throw error;
    console.warn(
      "[catalog] Prisma napi string error on products.findMany, retrying without JSON/text columns",
    );
  }

  try {
    return await findCatalogProductsSlim(where);
  } catch (error) {
    if (!isPrismaNapiStringError(error)) throw error;
    console.warn(
      "[catalog] slim findMany also failed, loading products one by one",
    );
  }

  return findCatalogProductsById(where);
}

export async function loadProfitMarginByExtId(
  extIds: Array<string | null | undefined>,
) {
  const ids = [
    ...new Set(
      extIds
        .map((id) => String(id ?? "").trim())
        .filter(Boolean),
    ),
  ];
  const margins = new Map<string, number>();
  if (!ids.length) return margins;

  const rows = await prisma.products_providers.findMany({
    where: { idProductExt: { in: ids } },
    select: {
      idProductExt: true,
      profitMargin: true,
    },
  });

  for (const row of rows) {
    margins.set(row.idProductExt, Number(row.profitMargin ?? 0));
  }

  return margins;
}
