import { prismaPrincipal } from "../../db/prismaPrincipal";
import { TECHSMART_PROVIDER_ID } from "../../constants/techsmart.constants";
import { TechSmartPedidoTMMInput } from "../../interfaces/providers/techsmart-pedido.interface";
import {
  generarPedidoTMM,
  facturarPedido,
  relacionarPedidoGuia,
  getExistenciaProducto,
  getMisDomiciliosEntrega,
  loginTechSmart,
  TechSmartWsError,
} from "../../providers/techsmart/techsmart.client";
import {
  resolveTechSmartDbStock,
  shouldUseTechSmartDbStockFallback,
} from "./techsmart-stock.util";
import { buildPedidoTMMXml } from "./pedido-xml.builder";
import axios from "axios";
import { TechSmartExistenciaProducto } from "../../interfaces/providers/techsmart.interface";
export { TechSmartWsError };

export class TechSmartValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "TechSmartValidationError";
  }
}

type TechSmartProductRecord = {
  idProduct: bigint | number;
  idProductExt: string | null;
  name: string;
  providerId: bigint | number;
};

export async function validateTechSmartProducts(
  idProducts: number[],
): Promise<TechSmartProductRecord[]> {
  if (!Array.isArray(idProducts) || idProducts.length === 0) {
    throw new TechSmartValidationError(
      "Debes enviar al menos un idProduct de TechSmart",
    );
  }

  const products = await prismaPrincipal.products.findMany({
    where: {
      idProduct: { in: idProducts.map(Number) },
      providerId: TECHSMART_PROVIDER_ID,
      active: 1,
    },
    select: {
      idProduct: true,
      idProductExt: true,
      name: true,
      providerId: true,
    },
  });

  const foundIds = new Set(
    products.map((p: TechSmartProductRecord) => Number(p.idProduct)),
  );
  const missingIds = idProducts.filter((id) => !foundIds.has(Number(id)));

  if (missingIds.length > 0) {
    throw new TechSmartValidationError(
      `Los siguientes productos no pertenecen a TechSmart (providerId 2) o no existen: ${missingIds.join(", ")}`,
    );
  }

  const withoutExt = products.filter((p: TechSmartProductRecord) => !p.idProductExt);
  if (withoutExt.length > 0) {
    throw new TechSmartValidationError(
      `Los productos ${withoutExt.map((p: TechSmartProductRecord) => Number(p.idProduct)).join(", ")} no tienen idProductExt`,
    );
  }

  return products;
}

export async function crearPedido(params: {
  xmlPedido?: string;
  pedido?: TechSmartPedidoTMMInput;
  idProducts?: number[];
  sessionId?: string;
}) {
  if (params.idProducts?.length) {
    const products = await validateTechSmartProducts(params.idProducts);
    const allowedCodes = new Set(
      products.map((p) => String(p.idProductExt)),
    );

    const pedidoProductos =
      params.pedido?.Productos ||
      extractProductosFromXml(params.xmlPedido || "");

    for (const item of pedidoProductos) {
      if (!allowedCodes.has(String(item.CodProducto))) {
        throw new TechSmartValidationError(
          `El CodProducto "${item.CodProducto}" no pertenece a los idProducts TechSmart enviados`,
        );
      }
    }
  }

  const xmlPedido = params.xmlPedido || buildPedidoFromInput(params.pedido);
  const folioPedido = await generarPedidoTMM(xmlPedido, params.sessionId);

  return { folioPedido, xmlPedido };
}

function buildPedidoFromInput(pedido?: TechSmartPedidoTMMInput): string {
  if (!pedido) {
    throw new TechSmartValidationError(
      "Debes enviar xmlPedido o el objeto pedido en el body",
    );
  }

  if (!pedido.Productos?.length) {
    throw new TechSmartValidationError(
      "El pedido debe incluir al menos un producto TechSmart",
    );
  }

  const defaultCliente = process.env.CLIENT_WS_TECHSMART || "";
  const pedidoNormalizado: TechSmartPedidoTMMInput = {
    ...pedido,
    Emisor: {
      ...pedido.Emisor,
      CveCliente: pedido.Emisor.CveCliente || defaultCliente,
    },
  };

  return buildPedidoTMMXml(pedidoNormalizado);
}

function extractProductosFromXml(xmlPedido: string) {
  const matches = [...xmlPedido.matchAll(/CodProducto="([^"]+)"/g)];
  return matches.map((match) => ({ CodProducto: match[1] || "" }));
}

export async function vincularGuiaPedido(params: {
  folioPedido: string;
  guiaPedido: string;
  archivoPdfGuiaBase64: string;
  nombrePaqueteria: string;
  sessionId?: string;
}) {
  const result = await relacionarPedidoGuia(
    {
      folioPedido: params.folioPedido,
      guiaPedido: params.guiaPedido,
      archivoPdfGuiaBase64: params.archivoPdfGuiaBase64,
      nombrePaqueteria: params.nombrePaqueteria,
    },
    params.sessionId,
  );

  return { result };
}

export async function consultarFacturaPedido(
  folioPedido: string,
  sessionId?: string,
) {
  const factura = await facturarPedido(folioPedido, sessionId);
  return { factura };
}

export async function testLogin() {
  const sessionId = await loginTechSmart();
  return { sessionId, wsUrl: process.env.WS_TECHSMART_URL };
}

export async function obtenerDomiciliosEntrega(sessionId?: string) {
  return getMisDomiciliosEntrega(sessionId);
}

export async function getUsdToMxnRate(): Promise<number> {
  try {
    const resp = await axios.get(
      "https://api.frankfurter.dev/v1/latest?from=USD&to=MXN",
    );
    if (resp.status === 200) {
      return resp.data.rates.MXN;
    }
  } catch {
    // fallback al precio del WS
  }
  return 0;
}

export function mapTechSmartPrice(
  existencia: TechSmartExistenciaProducto,
  usdToMxn: number,
): number {
  const precio = Number(existencia.Precio);
  const moneda = String(existencia.Moneda || "").toLowerCase();
  if (moneda.includes("dolar") && usdToMxn > 0) {
    return precio * usdToMxn;
  }
  return precio;
}

async function resolveTechSmartProduct(params: {
  idProduct?: number;
  idProductExt?: string;
}): Promise<TechSmartProductRecord> {
  if (params.idProduct) {
    const product = await prismaPrincipal.products.findFirst({
      where: {
        idProduct: Number(params.idProduct),
        providerId: TECHSMART_PROVIDER_ID,
        active: 1,
      },
      select: {
        idProduct: true,
        idProductExt: true,
        name: true,
        providerId: true,
      },
    });

    if (!product?.idProductExt) {
      throw new TechSmartValidationError("Producto TechSmart no encontrado");
    }

    return product;
  }

  if (params.idProductExt) {
    const product = await prismaPrincipal.products.findFirst({
      where: {
        idProductExt: String(params.idProductExt),
        providerId: TECHSMART_PROVIDER_ID,
        active: 1,
      },
      select: {
        idProduct: true,
        idProductExt: true,
        name: true,
        providerId: true,
      },
    });

    if (!product) {
      throw new TechSmartValidationError("Producto TechSmart no encontrado");
    }

    return product;
  }

  throw new TechSmartValidationError("Debes enviar idProduct o idProductExt");
}

export async function consultarExistenciaProducto(params: {
  idProduct?: number;
  idProductExt?: string;
  sessionId?: string;
  storeId?: number | string | bigint | null;
}) {
  const product = await resolveTechSmartProduct(params);
  const idProduct = Number(product.idProduct);

  try {
    const existencia = await getExistenciaProducto(
      String(product.idProductExt),
      params.sessionId,
    );
    const usdToMxn = await getUsdToMxnRate();

    return {
      idProduct,
      idProductExt: String(product.idProductExt),
      name: product.name,
      existencia,
      price: mapTechSmartPrice(existencia, usdToMxn),
      stock: Number(existencia.Existencia),
      source: "techsmart_ws" as const,
    };
  } catch (error) {
    if (!shouldUseTechSmartDbStockFallback(error)) {
      throw error;
    }

    const dbStock = await resolveTechSmartDbStock(idProduct, params.storeId);

    if (dbStock == null) {
      throw error;
    }

    console.warn(
      `[techsmart] WS falló para ${product.idProductExt}, usando stock BD (${dbStock}).`,
      error instanceof Error ? error.message : error,
    );

    return {
      idProduct,
      idProductExt: String(product.idProductExt),
      name: product.name,
      existencia: null,
      price: null,
      stock: dbStock,
      source: "db_fallback" as const,
      wsError:
        error instanceof TechSmartWsError
          ? error.message
          : "Error al consultar existencia TechSmart",
    };
  }
}

export async function consultarExistenciaMultiple(
  idProducts: number[],
  sessionId?: string,
) {
  const products = await validateTechSmartProducts(idProducts);
  const usdToMxn = await getUsdToMxnRate();

  return Promise.all(
    products.map(async (product) => {
      try {
        const existencia = await getExistenciaProducto(
          String(product.idProductExt),
          sessionId,
        );

        return {
          idProduct: Number(product.idProduct),
          idProductExt: String(product.idProductExt),
          name: product.name,
          existencia,
          price: mapTechSmartPrice(existencia, usdToMxn),
          stock: Number(existencia.Existencia),
          error: null as string | null,
        };
      } catch (error) {
        return {
          idProduct: Number(product.idProduct),
          idProductExt: product.idProductExt,
          name: product.name,
          existencia: null,
          price: null,
          stock: null,
          error:
            error instanceof TechSmartWsError
              ? error.message
              : "Error al consultar existencia",
        };
      }
    }),
  );
}

export async function enrichProductWithTechSmartWs(product: {
  idProductExt: string | null;
  providerId: number | bigint;
}) {
  if (
    Number(product.providerId) !== TECHSMART_PROVIDER_ID ||
    !product.idProductExt
  ) {
    return {
      existencia: null,
      price: null,
      stock: null,
      error: null as string | null,
    };
  }

  try {
    const data = await consultarExistenciaProducto({
      idProductExt: String(product.idProductExt),
    });

    return {
      existencia: data.existencia,
      price: data.price,
      stock: data.stock,
      error: null,
    };
  } catch (error) {
    return {
      existencia: null,
      price: null,
      stock: null,
      error:
        error instanceof TechSmartWsError
          ? error.message
          : "Error al consultar existencia TechSmart",
    };
  }
}
