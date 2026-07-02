import { TechSmartPedidoTMMInput } from "../../interfaces/providers/techsmart-pedido.interface";
import { TECHSMART_PROVIDER_ID } from "../../constants/techsmart.constants";
import { prisma } from "../../db/prismaClient";
import {
  resolveTechSmartExistenciaForProduct,
  isTechSmartPlaceholderGsku,
} from "./techsmart-product-code.service";
import { shouldUseTechSmartDbStockFallback } from "./techsmart-stock.util";
import { TechSmartValidationError } from "./techsmart.service";

const IVA_RATE = 0.16;

function roundMoney(value: number): string {
  return value.toFixed(2);
}

function normalizeWsCurrency(moneda?: string | null): "USD" | "MXN" {
  const raw = String(moneda || "MXN").toUpperCase();
  if (raw.includes("USD") || raw.includes("DOLAR") || raw === "1") {
    return "USD";
  }
  return "MXN";
}

function mapCurrencyToPedidoCode(currency: "USD" | "MXN"): string {
  return currency === "USD" ? "1" : "0";
}

async function findTechSmartProductForPedido(codigo: string) {
  return prisma.products.findFirst({
    where: {
      providerId: TECHSMART_PROVIDER_ID,
      OR: [{ idProductExt: codigo }, { sku: codigo }],
    },
    select: {
      idProduct: true,
      idProductExt: true,
      sku: true,
      name: true,
      price: true,
    },
  });
}

/** Alinea Moneda y Precio del XML con el catálogo TechSmart (fnExistenciaProducto). */
export async function applyTechSmartWsPricingToPedido(
  pedido: TechSmartPedidoTMMInput,
  sessionId?: string,
  allowDbFallback = false,
): Promise<TechSmartPedidoTMMInput> {
  const currencies = new Set<"USD" | "MXN">();
  const productos = [];

  for (const producto of pedido.Productos) {
    const codigo = String(producto.CodProducto);
    const dbProduct = await findTechSmartProductForPedido(codigo);

    try {
      const resolved = await resolveTechSmartExistenciaForProduct(
        {
          ...(dbProduct?.idProduct != null
            ? { idProduct: dbProduct.idProduct }
            : {}),
          idProductExt: dbProduct?.idProductExt ?? codigo,
          sku: dbProduct?.sku ?? null,
          name: dbProduct?.name ?? null,
        },
        sessionId,
      );
      const existencia = resolved.existencia;
      const currency = normalizeWsCurrency(existencia.Moneda);
      currencies.add(currency);

      productos.push({
        ...producto,
        CodProducto: resolved.orderCodProducto,
        Precio: roundMoney(Number(existencia.Precio)),
      });
    } catch (error) {
      if (!allowDbFallback || !shouldUseTechSmartDbStockFallback(error) || !dbProduct) {
        throw error;
      }

      const codProducto =
        dbProduct?.idProductExt && !isTechSmartPlaceholderGsku(dbProduct.idProductExt)
          ? dbProduct.idProductExt
          : codigo;
      productos.push({
        ...producto,
        CodProducto: codProducto,
        Precio: roundMoney(Number(dbProduct.price ?? producto.Precio)),
      });
    }
  }

  if (currencies.size > 1) {
    throw new TechSmartValidationError(
      "No se pueden mezclar productos USD y MXN en un mismo pedido TechSmart.",
    );
  }

  const currency = [...currencies][0] ?? "MXN";
  const subTotal = productos.reduce(
    (sum, item) => sum + Number(item.Precio) * Number(item.Cantidad),
    0,
  );
  const impuesto = subTotal * IVA_RATE;

  return {
    ...pedido,
    Moneda: mapCurrencyToPedidoCode(currency),
    Productos: productos,
    SubTotalPedido: roundMoney(subTotal),
    Impuesto: roundMoney(impuesto),
    TotalPedido: roundMoney(subTotal + impuesto),
  };
}
