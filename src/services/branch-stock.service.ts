import { prisma } from "../db/prismaClient";
import {
  DICOTECH_PROVIDER_ID,
  getAllowedBranchNames,
  getPurchasableBranchNames,
  getBranchEnvKey,
  TECHSMART_BRANCH_NAMES,
} from "../constants/branches.constants";
import { TECHSMART_PROVIDER_ID } from "../constants/techsmart.constants";

type BranchStockRow = {
  idProductStock: bigint | number;
  productId: bigint | number;
  branchId: bigint | number;
  stock: number | null;
  branches: {
    idBranche: bigint | number;
    name: string | null;
    providerId: bigint | number;
    city?: string | null;
  };
};

function distributeStock(total: number, branchCount: number): number[] {
  if (branchCount <= 0) return [];
  const safeTotal = Math.max(0, Math.floor(Number(total) || 0));
  const base = Math.floor(safeTotal / branchCount);
  const remainder = safeTotal % branchCount;
  return Array.from({ length: branchCount }, (_, index) =>
    index < remainder ? base + 1 : base,
  );
}

export async function ensureProviderBranches(providerId: number): Promise<void> {
  const names = getAllowedBranchNames(providerId);
  if (!names.length) return;

  for (const name of names) {
    const existing = await prisma.branches.findFirst({
      where: { providerId, name },
    });
    if (existing) continue;

    await prisma.branches.create({
      data: {
        name,
        providerId,
        city: name,
      },
    });
  }
}

async function upsertProductStockRow(
  productId: number,
  branchId: number,
  stock: number,
): Promise<void> {
  const existing = await prisma.product_stock.findFirst({
    where: { productId, branchId },
  });

  if (existing) {
    await prisma.product_stock.update({
      where: { idProductStock: existing.idProductStock },
      data: { stock },
    });
    return;
  }

  await prisma.product_stock.create({
    data: {
      productId,
      branchId,
      stock,
    },
  });
}

/**
 * Alinea product_stock con products.stock cuando las sucursales locales están en 0
 * pero el agregado del producto sí tiene existencia (caso típico en local).
 */
export async function reconcileProductBranchStock(
  productId: number,
  providerId: number,
  aggregateStock: number,
  branchStockHint?: Record<string, number>,
  options?: { forceBranchHint?: boolean },
): Promise<BranchStockRow[]> {
  const allowedNames = getAllowedBranchNames(providerId);
  if (!allowedNames.length) return [];

  await ensureProviderBranches(providerId);

  const branches = await prisma.branches.findMany({
    where: {
      providerId,
      name: { in: allowedNames },
    },
    orderBy: { name: "asc" },
  });

  if (!branches.length) return [];

  const existingRows = await prisma.product_stock.findMany({
    where: { productId },
    include: { branches: true },
  });

  const allowedBranchIds = new Set(
    branches.map((b) => Number(b.idBranche)),
  );

  const relevantRows = existingRows.filter(
    (row) =>
      allowedBranchIds.has(Number(row.branchId)) &&
      allowedNames.includes(row.branches?.name || ""),
  );

  const sumRelevant = relevantRows.reduce(
    (acc, row) => acc + Number(row.stock ?? 0),
    0,
  );

  const aggregate = Math.max(0, Math.floor(Number(aggregateStock) || 0));
  const maxAnyBranchStock = existingRows.reduce(
    (max, row) => Math.max(max, Number(row.stock ?? 0)),
    0,
  );
  const sourceStock = Math.max(aggregate, maxAnyBranchStock);
  const hintEntries = branchStockHint
    ? Object.entries(branchStockHint).filter(([name]) =>
        allowedNames.includes(name),
      )
    : [];

  const shouldApplyHint = options?.forceBranchHint
    ? !!branchStockHint && Object.keys(branchStockHint).length > 0
    : hintEntries.some(([, qty]) => Number(qty) > 0);
  const isLocalEnv = getBranchEnvKey() === "local";
  const shouldDistributeAggregate =
    !shouldApplyHint &&
    sourceStock > 0 &&
    (sumRelevant <= 0 || (isLocalEnv && sumRelevant !== sourceStock));

  if (shouldApplyHint) {
    for (const branch of branches) {
      const branchName = branch.name || "";
      const stock = Math.max(0, Number(branchStockHint?.[branchName] ?? 0));
      await upsertProductStockRow(
        productId,
        Number(branch.idBranche),
        stock,
      );
    }
  } else if (shouldDistributeAggregate) {
    const distribution = distributeStock(sourceStock, branches.length);
    await Promise.all(
      branches.map((branch, index) =>
        upsertProductStockRow(
          productId,
          Number(branch.idBranche),
          distribution[index] ?? 0,
        ),
      ),
    );
  } else if (sumRelevant > 0 && aggregate !== sumRelevant && !isLocalEnv) {
    await prisma.products.update({
      where: { idProduct: productId },
      data: { stock: sumRelevant },
    });
  }

  const refreshed = await prisma.product_stock.findMany({
    where: {
      productId,
      branchId: { in: branches.map((b) => b.idBranche) },
    },
    include: { branches: true },
    orderBy: { branchId: "asc" },
  });

  const branchTotal = refreshed.reduce(
    (acc, row) => acc + Number(row.stock ?? 0),
    0,
  );

  if (branchTotal > 0) {
    await prisma.products.update({
      where: { idProduct: productId },
      data: { stock: branchTotal },
    });
  }

  return refreshed as BranchStockRow[];
}

export function mapProductStockForResponse(
  rows: BranchStockRow[],
  providerId: number,
) {
  const allowedNames = new Set(getPurchasableBranchNames(providerId));

  return rows
    .filter((row) => allowedNames.has(row.branches?.name || ""))
    .map((productStock) => ({
      ...productStock,
      idProductStock: Number(productStock.idProductStock),
      branchId: Number(productStock.branchId),
      productId: Number(productStock.productId),
      stock: Number(productStock.stock ?? 0),
      branches: {
        ...productStock.branches,
        idBranche: Number(productStock.branches.idBranche),
        name: productStock.branches.name,
        providerId: Number(productStock.branches.providerId),
        city: productStock.branches.city,
      },
    }));
}

export async function reconcileAllProviderProductsLocally(): Promise<{
  techsmart: number;
  dicotech: number;
}> {
  if (getBranchEnvKey() !== "local") {
    throw new Error("Este script solo debe ejecutarse con NODE_ENV=local");
  }

  await ensureProviderBranches(TECHSMART_PROVIDER_ID);
  await ensureProviderBranches(DICOTECH_PROVIDER_ID);

  const products = await prisma.products.findMany({
    where: {
      providerId: { in: [TECHSMART_PROVIDER_ID, DICOTECH_PROVIDER_ID] },
      active: 1,
    },
    select: {
      idProduct: true,
      providerId: true,
      stock: true,
    },
  });

  let techsmart = 0;
  let dicotech = 0;

  for (const product of products) {
    const providerId = Number(product.providerId);
    await reconcileProductBranchStock(
      Number(product.idProduct),
      providerId,
      Number(product.stock ?? 0),
    );
    if (providerId === TECHSMART_PROVIDER_ID) techsmart += 1;
    if (providerId === DICOTECH_PROVIDER_ID) dicotech += 1;
  }

  return { techsmart, dicotech };
}
