import { Prisma } from "../../generated/prisma";
import { prisma } from "../db/prismaClient";

export const SOFTWARE_CATEGORY_NAME = "SOFTWARE";
export const LICENSE_TYPES = ["windows", "antivirus", "office"] as const;
export type LicenseType = (typeof LICENSE_TYPES)[number];
export type LicensePriceOrder = "default" | "price-desc" | "price-asc";

export type SoftwareLicenseFilters = {
  search?: string;
  marcaId?: number;
  order: LicensePriceOrder;
};

type SoftwareLicenseWhereInput = {
  categoryId: bigint;
  providerId: bigint;
  type?: LicenseType;
  filters?: Pick<SoftwareLicenseFilters, "search" | "marcaId">;
};

export function isLicenseType(value: unknown): value is LicenseType {
  return LICENSE_TYPES.includes(String(value).toLowerCase() as LicenseType);
}

export function parseSoftwareLicenseFilters(
  query: Record<string, unknown>,
): SoftwareLicenseFilters {
  const normalizedSearch = String(query.search || "").trim().slice(0, 100);
  const rawMarcaId = String(query.marcaId || "").trim();
  const parsedMarcaId = rawMarcaId ? Number(rawMarcaId) : undefined;

  if (
    parsedMarcaId !== undefined &&
    (!Number.isSafeInteger(parsedMarcaId) || parsedMarcaId <= 0)
  ) {
    throw new Error("La marca solicitada es inválida");
  }

  const order =
    query.order === "1"
      ? "price-desc"
      : query.order === "2"
        ? "price-asc"
        : "default";

  return {
    ...(normalizedSearch.length >= 3 ? { search: normalizedSearch } : {}),
    ...(parsedMarcaId !== undefined ? { marcaId: parsedMarcaId } : {}),
    order,
  };
}

export function buildSoftwareLicenseWhere({
  categoryId,
  providerId,
  type,
  filters = {},
}: SoftwareLicenseWhereInput): Prisma.productsWhereInput {
  const searchFilter: Prisma.productsWhereInput | undefined = filters.search
    ? {
        OR: [
          { name: { contains: filters.search } },
          { description: { contains: filters.search } },
          { sku: { contains: filters.search } },
          { upc: { contains: filters.search } },
          { marca: { name: { contains: filters.search } } },
        ],
      }
    : undefined;

  return {
    categoryId,
    providerId,
    ...(type ? { licenseType: type } : { licenseType: { not: null } }),
    ...(filters.marcaId ? { marcaId: BigInt(filters.marcaId) } : {}),
    active: 1,
    stock: { gt: 0 },
    AND: [
      { OR: [{ isPC: 0 }, { isPC: null }] },
      ...(searchFilter ? [searchFilter] : []),
    ],
  };
}

export function buildSoftwareLicenseOrder(
  order: LicensePriceOrder,
): Prisma.productsOrderByWithRelationInput[] {
  if (order === "price-desc") return [{ price: "desc" }, { idProduct: "desc" }];
  if (order === "price-asc") return [{ price: "asc" }, { idProduct: "desc" }];
  return [{ idProduct: "desc" }];
}

export async function ensureSoftwareCategory() {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      return await prisma.$transaction(
        async (tx) => {
          const existing = await tx.categories.findFirst({
            where: { name: { equals: SOFTWARE_CATEGORY_NAME } },
          });
          if (existing) return existing;
          return tx.categories.create({
            data: { name: SOFTWARE_CATEGORY_NAME },
          });
        },
        {
          isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
          maxWait: 5_000,
          timeout: 10_000,
        },
      );
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2034" &&
        attempt < 2
      ) {
        continue;
      }
      throw error;
    }
  }
  throw new Error("No fue posible asegurar la categoría SOFTWARE");
}
