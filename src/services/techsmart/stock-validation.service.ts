import { TECHSMART_PROVIDER_ID } from "../../constants/techsmart.constants";
import {
  isTechSmartBranchDisabled,
} from "../../constants/branches.constants";
import { prismaPrincipal } from "../../db/prismaPrincipal";
import { consultarExistenciaProducto } from "./techsmart.service";
import { TechSmartValidationError } from "./techsmart.service";
import { logTechSmartService } from "../../utils/techsmart-logger.util";

export type TechSmartCheckoutItem = {
  idProduct: number;
  idProductExt?: string | null;
  quantity: number;
  providerId?: number | null;
  storeId?: number | string | bigint | null;
};

export async function validateTechSmartStockForCheckoutItems(
  items: TechSmartCheckoutItem[],
): Promise<void> {
  logTechSmartService("validateTechSmartStockForCheckoutItems", "in", {
    itemCount: items.length,
    items,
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

  if (storeIds.length > 0) {
    const branches = await prismaPrincipal.branches.findMany({
      where: { idBranche: { in: storeIds } },
      select: { idBranche: true, name: true },
    });

    const branchNameById = new Map(
      branches.map((branch) => [Number(branch.idBranche), branch.name]),
    );

    for (const item of techSmartItems) {
      if (item.storeId == null || item.storeId === "") {
        continue;
      }

      const branchName = branchNameById.get(Number(item.storeId));
      if (isTechSmartBranchDisabled(branchName)) {
        throw new TechSmartValidationError(
          "La sucursal CDMX no está disponible para compras de productos TechSmart.",
        );
      }
    }
  }

  const errors: string[] = [];

  for (const item of techSmartItems) {
    const quantity = Number(item.quantity);

    try {
      const data = await consultarExistenciaProducto({
        ...(item.idProductExt
          ? { idProductExt: String(item.idProductExt) }
          : { idProduct: Number(item.idProduct) }),
        storeId: item.storeId ?? null,
      });

      const stock = Number(data.stock);

      if (!Number.isFinite(stock) || stock < quantity) {
        errors.push(
          `${data.name || data.idProductExt}: existencia ${stock}, solicitado ${quantity}`,
        );
      }
    } catch (error) {
      const message =
        error instanceof TechSmartValidationError
          ? error.message
          : error instanceof Error
            ? error.message
            : "Error al consultar existencia";

      errors.push(
        `${item.idProductExt || item.idProduct}: ${message}`,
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
  );

  logTechSmartService("validateTechSmartStockForOrderSales", "out", { ok: true });
}
