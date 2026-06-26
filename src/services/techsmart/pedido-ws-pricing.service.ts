import { TechSmartPedidoTMMInput } from "../../interfaces/providers/techsmart-pedido.interface";
import { getExistenciaProducto } from "../../providers/techsmart/techsmart.client";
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

/** Alinea Moneda y Precio del XML con el catálogo TechSmart (fnExistenciaProducto). */
export async function applyTechSmartWsPricingToPedido(
  pedido: TechSmartPedidoTMMInput,
  sessionId?: string,
): Promise<TechSmartPedidoTMMInput> {
  const currencies = new Set<"USD" | "MXN">();
  const productos = [];

  for (const producto of pedido.Productos) {
    const existencia = await getExistenciaProducto(
      String(producto.CodProducto),
      sessionId,
    );
    const currency = normalizeWsCurrency(existencia.Moneda);
    currencies.add(currency);

    productos.push({
      ...producto,
      Precio: roundMoney(Number(existencia.Precio)),
    });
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
