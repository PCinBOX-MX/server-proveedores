import { TECHSMART_PROVIDER_ID } from "../../constants/techsmart.constants";
import { isTechSmartBranchDisabled } from "../../constants/branches.constants";
import { prisma } from "../../db/prismaClient";
import { TechSmartValidationError } from "./techsmart.service";
import { logTechSmartService } from "../../utils/techsmart-logger.util";
import { resolveTechSmartDbStock } from "./techsmart-stock.util";

export type TechSmartCheckoutItem = {
  idProduct: number;
  idProductExt?: string | null;
  quantity: number;
  providerId?: number | null;
  storeId?: number | string | bigint | null;
};

export type TechSmartStockValidationOptions = {
  /** Si true, exige stock real del WS (sin fallback a BD). Usar antes de fnGeneraPedidoTMM. */
  strictWsStock?: boolean;
  /** Si true, CDMX deshabilitada se remapea a GDL (pedidos admin). */
  remapDisabledBranches?: boolean;
};

export async function validateTechSmartStockForCheckoutItems(
  items: TechSmartCheckoutItem[],
  options: TechSmartStockValidationOptions = {},
): Promise<void> {
  logTechSmartService("validateTechSmartStockForCheckoutItems", "in", {
    itemCount: items.length,
    items,
    remapDisabledBranches: options.remapDisabledBranches === true,
  });

  const techSmartItems = items.filter(
    (item) => Number(item.providerId) === TECHSMART_PROVIDER_ID,
  );

  if (techSmartItems.length === 0) {
    return;
  }

  const storeIds = [
    ...new Set(
      techSmartItems
        .map((item) =>
          item.storeId != null && item.storeId !== ""
            ? Number(item.storeId)
            : null,
        )
        .filter((id): id is number => id != null && Number.isFinite(id)),
    ),
  ];

  const branchNameById = new Map<number, string>();

  if (storeIds.length > 0) {
    const branches = await prisma.branches.findMany({
      where: { idBranche: { in: storeIds } },
      select: { idBranche: true, name: true },
    });

    for (const branch of branches) {
      if (branch.name) {
        branchNameById.set(Number(branch.idBranche), branch.name);
      }
    }

    for (const item of techSmartItems) {
      if (item.storeId == null || item.storeId === "") {
        continue;
      }

      const branchName = branchNameById.get(Number(item.storeId));
      if (isTechSmartBranchDisabled(branchName)) {
        if (options.remapDisabledBranches) {
          continue;
        }
        throw new TechSmartValidationError(
          "Hay una sucursal no disponible para compras.",
        );
      }
    }
  }

  const errors: string[] = [];

  for (const item of techSmartItems) {
    const quantity = Number(item.quantity);
    const dbStock = await resolveTechSmartDbStock(
      Number(item.idProduct),
      item.storeId,
    );
    if (dbStock == null || dbStock < quantity) {
      errors.push(
        `${item.idProductExt || item.idProduct}: existencia local ${dbStock ?? 0}, solicitado ${quantity}`,
      );
    }
  }

  if (errors.length > 0) {
    const message = `Stock TechSmart insuficiente o no disponible: ${errors.join("; ")}`;
    logTechSmartService("validateTechSmartStockForCheckoutItems", "error", {
      message,
      errors,
    });
    throw new TechSmartValidationError(message);
  }

  logTechSmartService("validateTechSmartStockForCheckoutItems", "out", {
    ok: true,
    validated: techSmartItems.length,
  });
}

export async function validateTechSmartStockForOrderSales(
  sales: Array<{
    quantity: number | null;
    shipments?: { storeId?: bigint | number | null } | null;
    products: {
      idProduct: bigint | number;
      idProductExt: string | null;
      providerId: bigint | number;
    };
  }>,
  options: TechSmartStockValidationOptions = {},
): Promise<void> {
  logTechSmartService("validateTechSmartStockForOrderSales", "in", {
    salesCount: sales.length,
  });

  const techSmartSales = sales.filter(
    (sale) => Number(sale.products.providerId) === TECHSMART_PROVIDER_ID,
  );

  if (techSmartSales.length === 0) {
    return;
  }

  await validateTechSmartStockForCheckoutItems(
    techSmartSales.map((sale) => ({
      idProduct: Number(sale.products.idProduct),
      idProductExt: sale.products.idProductExt,
      quantity: Number(sale.quantity || 1),
      providerId: TECHSMART_PROVIDER_ID,
      storeId: sale.shipments?.storeId ?? null,
    })),
    {
      ...options,
      remapDisabledBranches: options.remapDisabledBranches ?? true,
    },
  );

  logTechSmartService("validateTechSmartStockForOrderSales", "out", { ok: true });
}
