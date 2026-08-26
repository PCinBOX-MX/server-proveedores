import { prisma } from "../db/prismaClient";
import { TECHSMART_PROVIDER_ID } from "../constants/techsmart.constants";
import { DICOTECH_PROVIDER_ID, getAllowedBranchNames } from "../constants/branches.constants";
import { getUsdToMxnRate } from "./exchange-rate.service";
import {
  calculateRetailPrice,
  isUsdMoneda,
  resolveOriginPriceMxn,
  roundMoney,
} from "./techsmart/techsmart-pricing.util";
import {
  fetchDicotechFtpCatalog,
  fetchTechSmartFtpCatalog,
} from "./ftp-catalog.service";
import {
  ensureProviderBranches,
  reconcileProductBranchStock,
} from "./branch-stock.service";
import { invalidateCatalogCache } from "./catalog-cache.service";
import { ProductsDicoTechI, ProductsTechSmartI } from "../interfaces/providers/products.interface";

export type CatalogSyncStats = {
  providerId: number;
  tipoCambio: number | null;
  catalogRows: number;
  providersUpdated: number;
  providersSkipped: number;
  productsUpdated: number;
  productsSkipped: number;
  branchStockUpdated: number;
  errors: string[];
};

function buildTechSmartBranchHint(
  stock: ProductsTechSmartI["stock"],
): Record<string, number> {
  if (!stock || typeof stock !== "object") {
    return {};
  }

  return Object.fromEntries(
    Object.entries(stock).map(([name, value]) => [name, Number(value) || 0]),
  );
}

function buildDicotechBranchHint(
  disponibilidad: ProductsDicoTechI["Disponibilidad"],
): Record<string, number> {
  const allowed = getAllowedBranchNames(DICOTECH_PROVIDER_ID);
  const hint: Record<string, number> = {};

  if (!disponibilidad || typeof disponibilidad !== "object") {
    return hint;
  }

  for (const [nombre, data] of Object.entries(disponibilidad)) {
    if (!allowed.includes(nombre)) {
      continue;
    }
    const qty = Number((data as { _?: string })?._ ?? 0);
    hint[nombre] = Number.isFinite(qty) ? qty : 0;
  }

  return hint;
}

function sumBranchHint(hint: Record<string, number>): number {
  return Object.values(hint).reduce(
    (acc, qty) => acc + Math.max(0, Number(qty) || 0),
    0,
  );
}

async function updatePublishedProduct(params: {
  idProductExt: string;
  providerId: number;
  basePriceMxn: number;
  profitMargin: number;
  aggregateStock: number;
  branchStockHint: Record<string, number>;
  stats: CatalogSyncStats;
}): Promise<void> {
  const product = await prisma.products.findFirst({
    where: {
      providerId: params.providerId,
      active: 1,
      OR: [
        { idProductExt: params.idProductExt },
        { sku: params.idProductExt },
      ],
    },
    select: { idProduct: true },
  });

  if (!product) {
    params.stats.productsSkipped += 1;
    return;
  }

  const retailPrice = calculateRetailPrice(
    params.basePriceMxn,
    params.profitMargin,
  );

  await prisma.products.update({
    where: { idProduct: product.idProduct },
    data: {
      price: retailPrice,
      stock: Math.max(0, Math.floor(params.aggregateStock)),
    },
  });

  await reconcileProductBranchStock(
    Number(product.idProduct),
    params.providerId,
    params.aggregateStock,
    params.branchStockHint,
    { forceBranchHint: true },
  );

  params.stats.productsUpdated += 1;
  params.stats.branchStockUpdated += 1;
}

async function syncTechSmartCatalog(
  tipoCambio: number,
  stats: CatalogSyncStats,
): Promise<void> {
  const ftpItems = await fetchTechSmartFtpCatalog();
  const ftpByClave = new Map(
    ftpItems.map((item) => [String(item.clave), item]),
  );

  stats.catalogRows = ftpItems.length;

  const providerRows = await prisma.products_providers.findMany({
    where: { providerId: TECHSMART_PROVIDER_ID },
  });

  await ensureProviderBranches(TECHSMART_PROVIDER_ID);

  for (const row of providerRows) {
    const clave = String(row.idProductExt || "").trim();
    const ftpItem = ftpByClave.get(clave);

    if (!ftpItem) {
      stats.providersSkipped += 1;
      stats.errors.push(
        `TechSmart ${clave}: no encontrado en FTP (products_providers sin actualizar)`,
      );
      continue;
    }

    const inUsd = isUsdMoneda(ftpItem.moneda);
    const basePriceMxn = resolveOriginPriceMxn({
      precio: Number(ftpItem.precio),
      moneda: ftpItem.moneda,
      usdToMxn: tipoCambio,
    });
    const profitMargin = Number(row.profitMargin ?? 0);
    const branchStockHint = buildTechSmartBranchHint(ftpItem.stock);
    const aggregateStock = Math.max(
      Number(ftpItem.disponible) || 0,
      sumBranchHint(branchStockHint),
    );

    await prisma.products_providers.update({
      where: { idProductProvider: row.idProductProvider },
      data: {
        price: basePriceMxn,
        dolares: inUsd ? 1 : 0,
        stock: aggregateStock,
        sku: ftpItem.codigo_fabricante
          ? String(ftpItem.codigo_fabricante)
          : row.sku,
        name: row.name || ftpItem.descripcion,
        peso: ftpItem.peso != null ? Number(ftpItem.peso) : row.peso,
        width: ftpItem.ancho != null ? Number(ftpItem.ancho) : row.width,
        height: ftpItem.alto != null ? Number(ftpItem.alto) : row.height,
        largo: ftpItem.largo != null ? Number(ftpItem.largo) : row.largo,
        upc: ftpItem.codigoUPC ? String(ftpItem.codigoUPC) : row.upc,
      },
    });

    stats.providersUpdated += 1;

    try {
      await updatePublishedProduct({
        idProductExt: clave,
        providerId: TECHSMART_PROVIDER_ID,
        basePriceMxn,
        profitMargin,
        aggregateStock,
        branchStockHint,
        stats,
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : String(error);
      stats.errors.push(`TechSmart producto publicado ${clave}: ${message}`);
    }
  }
}

async function syncDicotechCatalog(tipoCambio: number, stats: CatalogSyncStats): Promise<void> {
  const ftpItems = await fetchDicotechFtpCatalog();
  const ftpByClave = new Map(
    ftpItems.map((item) => [String(item.Clave), item]),
  );

  stats.catalogRows = ftpItems.length;

  const providerRows = await prisma.products_providers.findMany({
    where: { providerId: DICOTECH_PROVIDER_ID },
  });

  await ensureProviderBranches(DICOTECH_PROVIDER_ID);

  for (const row of providerRows) {
    const clave = String(row.idProductExt || "").trim();
    const ftpItem = ftpByClave.get(clave);

    if (!ftpItem) {
      stats.providersSkipped += 1;
      stats.errors.push(
        `Dicotech ${clave}: no encontrado en FTP (products_providers sin actualizar)`,
      );
      continue;
    }

    const inUsd = isUsdMoneda(ftpItem.Moneda);
    const basePriceMxn = resolveOriginPriceMxn({
      precio: Number(ftpItem.Precio),
      moneda: ftpItem.Moneda,
      usdToMxn: tipoCambio,
    });
    const branchStockHint = buildDicotechBranchHint(ftpItem.Disponibilidad);
    const aggregateStock = sumBranchHint(branchStockHint);
    const profitMargin = Number(row.profitMargin ?? 0);

    await prisma.products_providers.update({
      where: { idProductProvider: row.idProductProvider },
      data: {
        price: basePriceMxn,
        dolares: inUsd ? 1 : 0,
        stock: aggregateStock,
        sku: ftpItem.UPC ? String(ftpItem.UPC) : row.sku,
        name: row.name || ftpItem.Descripcion,
        upc: ftpItem.UPC ? String(ftpItem.UPC) : row.upc,
      },
    });

    stats.providersUpdated += 1;

    try {
      await updatePublishedProduct({
        idProductExt: clave,
        providerId: DICOTECH_PROVIDER_ID,
        basePriceMxn,
        profitMargin,
        aggregateStock,
        branchStockHint,
        stats,
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : String(error);
      stats.errors.push(`Dicotech producto publicado ${clave}: ${message}`);
    }
  }
}

export async function recalculateProviderCatalog(
  providerId: number,
  tipoCambio?: number,
): Promise<CatalogSyncStats> {
  const stats: CatalogSyncStats = {
    providerId,
    tipoCambio: null,
    catalogRows: 0,
    providersUpdated: 0,
    providersSkipped: 0,
    productsUpdated: 0,
    productsSkipped: 0,
    branchStockUpdated: 0,
    errors: [],
  };

  const rate = tipoCambio ?? (await getUsdToMxnRate());
  if (rate <= 0) {
    throw new Error(
      "No se pudo obtener el tipo de cambio BBVA (Venta + 0.20). Configura BBVA_USD_MXN_FALLBACK.",
    );
  }

  if (providerId === TECHSMART_PROVIDER_ID) {
    stats.tipoCambio = rate;
    await syncTechSmartCatalog(rate, stats);
    return stats;
  }

  if (providerId === DICOTECH_PROVIDER_ID) {
    stats.tipoCambio = rate;
    await syncDicotechCatalog(rate, stats);
    return stats;
  }

  throw new Error(`Proveedor ${providerId} no soportado para recálculo masivo`);
}

export async function recalculateAllProviderCatalogs(): Promise<
  CatalogSyncStats[]
> {
  const tipoCambio = await getUsdToMxnRate();
  if (tipoCambio <= 0) {
    throw new Error(
      "No se pudo obtener el tipo de cambio BBVA (Venta + 0.20). Configura BBVA_USD_MXN_FALLBACK.",
    );
  }

  const techsmart = await recalculateProviderCatalog(
    TECHSMART_PROVIDER_ID,
    tipoCambio,
  );
  const dicotech = await recalculateProviderCatalog(
    DICOTECH_PROVIDER_ID,
    tipoCambio,
  );

  await invalidateCatalogCache();

  return [techsmart, dicotech];
}
