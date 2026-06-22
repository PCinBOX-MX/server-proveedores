import {
  TECHSMART_PROVIDER_ID,
} from "../../constants/techsmart.constants";
import { prismaPrincipal } from "../../db/prismaPrincipal";
import { TechSmartWsError } from "../../providers/techsmart/techsmart.client";
import { generateUniqueTrackingNumber } from "../../utils/shipping.utils";
import { buildPedidoTMMXml } from "./pedido-xml.builder";
import { generateShippingGuidePdfBase64 } from "./guide-pdf.service";
import {
  buildPedidoFromPcinboxOrder,
  BuildPedidoOptions,
  mapShippingMethodToPaqueteria,
  PcinboxOrderForTechSmart,
  requiresCarrierGuideForShipment,
} from "./order-pedido.mapper";
import {
  consultarFacturaPedido,
  crearPedido,
  TechSmartValidationError,
  vincularGuiaPedido,
} from "./techsmart.service";
import { validateTechSmartStockForOrderSales } from "./stock-validation.service";
import { logTechSmartService } from "../../utils/techsmart-logger.util";

const TERMINAL_PEDIDO_STATUSES = new Set(["sent", "guide_linked", "invoiced"]);

type TechsmartOrderStatus =
  | "pending"
  | "sent"
  | "guide_linked"
  | "invoiced"
  | "failed";

async function loadOrderForTechSmart(idOrder: number) {
  const order = await prismaPrincipal.order.findFirst({
    where: {
      idOrder: Number(idOrder),
      active: 1,
    },
    include: {
      users: {
        include: {
          addresses: true,
          billing: true,
        },
      },
      sales: {
        include: {
          products: true,
        },
      },
      shipments: {
        include: {
          addresses: true,
        },
      },
      techsmart_orders: true,
    },
  });

  if (!order) {
    throw new TechSmartValidationError(`Orden ${idOrder} no encontrada`);
  }

  return order;
}

async function upsertTechsmartOrderRecord(params: {
  idOrder: number;
  folioPedido?: string | null;
  xmlPedido?: string | null;
  guiaPedido?: string | null;
  nombrePaqueteria?: string | null;
  folioFactura?: string | null;
  fechaFactura?: string | null;
  plazoFactura?: string | null;
  status?: TechsmartOrderStatus;
  wsError?: string | null;
}) {
  return prismaPrincipal.techsmart_orders.upsert({
    where: { idOrder: BigInt(params.idOrder) },
    create: {
      idOrder: BigInt(params.idOrder),
      folioPedido: params.folioPedido ?? null,
      xmlPedido: params.xmlPedido ?? null,
      guiaPedido: params.guiaPedido ?? null,
      nombrePaqueteria: params.nombrePaqueteria ?? null,
      folioFactura: params.folioFactura ?? null,
      fechaFactura: params.fechaFactura ?? null,
      plazoFactura: params.plazoFactura ?? null,
      status: params.status ?? "pending",
      wsError: params.wsError ?? null,
    },
    update: {
      ...(params.folioPedido !== undefined ? { folioPedido: params.folioPedido } : {}),
      ...(params.xmlPedido !== undefined ? { xmlPedido: params.xmlPedido } : {}),
      ...(params.guiaPedido !== undefined ? { guiaPedido: params.guiaPedido } : {}),
      ...(params.nombrePaqueteria !== undefined
        ? { nombrePaqueteria: params.nombrePaqueteria }
        : {}),
      ...(params.folioFactura !== undefined ? { folioFactura: params.folioFactura } : {}),
      ...(params.fechaFactura !== undefined ? { fechaFactura: params.fechaFactura } : {}),
      ...(params.plazoFactura !== undefined ? { plazoFactura: params.plazoFactura } : {}),
      ...(params.status !== undefined ? { status: params.status } : {}),
      ...(params.wsError !== undefined ? { wsError: params.wsError } : {}),
    },
  });
}

function serializeTechsmartOrder(record: {
  idTechsmartOrder: bigint;
  idOrder: bigint;
  folioPedido: string | null;
  guiaPedido: string | null;
  nombrePaqueteria: string | null;
  folioFactura: string | null;
  fechaFactura: string | null;
  plazoFactura: string | null;
  status: string;
  wsError: string | null;
  createdAt: Date;
  updatedAt: Date;
}) {
  return {
    idTechsmartOrder: Number(record.idTechsmartOrder),
    idOrder: Number(record.idOrder),
    folioPedido: record.folioPedido,
    guiaPedido: record.guiaPedido,
    nombrePaqueteria: record.nombrePaqueteria,
    folioFactura: record.folioFactura,
    fechaFactura: record.fechaFactura,
    plazoFactura: record.plazoFactura,
    status: record.status,
    wsError: record.wsError,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

export async function previewPedidoFromOrder(
  idOrder: number,
  options: BuildPedidoOptions = {},
) {
  logTechSmartService("previewPedidoFromOrder", "in", { idOrder, options });
  const order = await loadOrderForTechSmart(idOrder);
  const pedido = buildPedidoFromPcinboxOrder(
    order as unknown as PcinboxOrderForTechSmart,
    options,
  );
  const xmlPedido = buildPedidoTMMXml(pedido);

  const result = {
    idOrder,
    pedido,
    xmlPedido,
    idProducts: order.sales
      .filter((sale) => Number(sale.products.providerId) === TECHSMART_PROVIDER_ID)
      .map((sale) => Number(sale.products.idProduct)),
  };
  logTechSmartService("previewPedidoFromOrder", "out", {
    idOrder,
    idProducts: result.idProducts,
    xmlLength: xmlPedido.length,
  });
  return result;
}

function shipmentNeedsTrackingNumber(shipment: {
  shipping_method: string | null;
}) {
  return requiresCarrierGuideForShipment(shipment.shipping_method);
}

export async function assignTrackingForTechSmartShipments(idOrder: number) {
  logTechSmartService("assignTrackingForTechSmartShipments", "in", { idOrder });
  const order = await loadOrderForTechSmart(idOrder);
  const shipmentsToTrack = order.shipments.filter(shipmentNeedsTrackingNumber);

  if (shipmentsToTrack.length === 0) {
    logTechSmartService("assignTrackingForTechSmartShipments", "out", {
      idOrder,
      assigned: [],
    });
    return [];
  }

  const assigned: Array<{
    idShipment: number;
    trackingNumber: string;
    nombrePaqueteria: string;
  }> = [];

  for (const shipment of shipmentsToTrack) {
    let trackingNumber = String(shipment.trackingNumber || "").trim();
    if (!trackingNumber) {
      trackingNumber = await generateUniqueTrackingNumber();
      await prismaPrincipal.shipments.update({
        where: { idShipment: shipment.idShipment },
        data: { trackingNumber },
      });
    }

    const nombrePaqueteria = mapShippingMethodToPaqueteria(
      shipment.shipping_method,
    );

    assigned.push({
      idShipment: Number(shipment.idShipment),
      trackingNumber,
      nombrePaqueteria,
    });
  }

  if (assigned.length > 0) {
    await upsertTechsmartOrderRecord({
      idOrder,
      guiaPedido: assigned[0]!.trackingNumber,
      nombrePaqueteria: assigned[0]!.nombrePaqueteria,
    });
  }

  logTechSmartService("assignTrackingForTechSmartShipments", "out", {
    idOrder,
    assigned,
  });
  return assigned;
}

async function linkGuidesAndInvoice(params: {
  idOrder: number;
  folioPedido: string;
  sessionId?: string;
  trackingAssignments: Array<{
    idShipment: number;
    trackingNumber: string;
    nombrePaqueteria: string;
  }>;
  recipientName: string;
}) {
  if (params.trackingAssignments.length === 0) {
    const { factura } = await consultarFacturaPedido(
      params.folioPedido,
      params.sessionId,
    );

    const record = await upsertTechsmartOrderRecord({
      idOrder: params.idOrder,
      folioFactura: factura.FolioFactura,
      fechaFactura: factura.FechaFactura,
      plazoFactura: factura.PlazoFactura,
      status: "invoiced",
      wsError: null,
    });

    await prismaPrincipal.sales.updateMany({
      where: { orderId: BigInt(params.idOrder) },
      data: { invoiceNumber: factura.FolioFactura },
    });

    return {
      factura,
      techsmartOrder: serializeTechsmartOrder(record),
      guideLinks: [],
    };
  }

  for (const assignment of params.trackingAssignments) {
    const pdfBase64 = generateShippingGuidePdfBase64({
      trackingNumber: assignment.trackingNumber,
      orderId: params.idOrder,
      carrier: assignment.nombrePaqueteria,
      recipientName: params.recipientName,
    });

    await vincularGuiaPedido({
      folioPedido: params.folioPedido,
      guiaPedido: assignment.trackingNumber,
      archivoPdfGuiaBase64: pdfBase64,
      nombrePaqueteria: assignment.nombrePaqueteria,
      ...(params.sessionId ? { sessionId: params.sessionId } : {}),
    });
  }

  await upsertTechsmartOrderRecord({
    idOrder: params.idOrder,
    guiaPedido: params.trackingAssignments[0]!.trackingNumber,
    nombrePaqueteria: params.trackingAssignments[0]!.nombrePaqueteria,
    status: "guide_linked",
    wsError: null,
  });

  await prismaPrincipal.shipments.updateMany({
    where: {
      orderId: BigInt(params.idOrder),
      idShipment: {
        in: params.trackingAssignments.map((item) => BigInt(item.idShipment)),
      },
    },
    data: { status: "enviado" },
  });

  const { factura } = await consultarFacturaPedido(
    params.folioPedido,
    params.sessionId,
  );

  const record = await upsertTechsmartOrderRecord({
    idOrder: params.idOrder,
    folioFactura: factura.FolioFactura,
    fechaFactura: factura.FechaFactura,
    plazoFactura: factura.PlazoFactura,
    status: "invoiced",
    wsError: null,
  });

  await prismaPrincipal.sales.updateMany({
    where: { orderId: BigInt(params.idOrder) },
    data: { invoiceNumber: factura.FolioFactura },
  });

  return {
    factura,
    techsmartOrder: serializeTechsmartOrder(record),
    guideLinks: params.trackingAssignments,
  };
}

export async function generarPedidoFromOrder(
  idOrder: number,
  options: BuildPedidoOptions & { sessionId?: string; sendToWs?: boolean } = {},
) {
  logTechSmartService("generarPedidoFromOrder", "in", { idOrder, options });
  const order = await loadOrderForTechSmart(idOrder);
  const existingRecord = order.techsmart_orders;

  if (
    existingRecord?.status === "invoiced" &&
    existingRecord.folioPedido
  ) {
    return {
      idOrder,
      skipped: true as const,
      folioPedido: existingRecord.folioPedido,
      techsmartOrder: serializeTechsmartOrder(existingRecord),
    };
  }

  const preview = await previewPedidoFromOrder(idOrder, options);

  if (preview.idProducts.length === 0) {
    logTechSmartService("generarPedidoFromOrder", "out", {
      idOrder,
      skipped: true,
      reason: "no TechSmart products",
    });
    return null;
  }

  if (options.sendToWs === false) {
    logTechSmartService("generarPedidoFromOrder", "out", {
      idOrder,
      previewOnly: true,
    });
    return preview;
  }

  const sessionId = options.sessionId;
  let folioPedido = existingRecord?.folioPedido || null;

  try {
    if (!folioPedido || existingRecord?.status === "failed") {
      await validateTechSmartStockForOrderSales(order.sales);

      const result = await crearPedido({
        pedido: preview.pedido,
        idProducts: preview.idProducts,
        ...(sessionId ? { sessionId } : {}),
      });

      folioPedido = String(result.folioPedido);

      await upsertTechsmartOrderRecord({
        idOrder,
        folioPedido,
        xmlPedido: result.xmlPedido,
        status: "sent",
        wsError: null,
      });

      await prismaPrincipal.shipments.updateMany({
        where: { orderId: BigInt(idOrder) },
        data: { status: "procesando" },
      });
    }

    const trackingAssignments = await assignTrackingForTechSmartShipments(idOrder);
    const recipientName =
      `${order.users.name} ${order.users.lastname || ""}`.trim() || "CONTACTO PCINBOX";

    const fulfillment = await linkGuidesAndInvoice({
      idOrder,
      folioPedido: String(folioPedido),
      ...(sessionId ? { sessionId } : {}),
      trackingAssignments,
      recipientName,
    });

    const result = {
      idOrder,
      folioPedido,
      xmlPedido: existingRecord?.xmlPedido || preview.xmlPedido,
      pedido: preview.pedido,
      techsmartOrder: fulfillment.techsmartOrder,
      trackingAssignments,
      factura: fulfillment.factura,
      guideLinks: fulfillment.guideLinks,
    };
    logTechSmartService("generarPedidoFromOrder", "out", result);
    return result;
  } catch (error) {
    const message =
      error instanceof TechSmartWsError
        ? error.message
        : error instanceof Error
          ? error.message
          : "Error al completar pedido TechSmart";

    logTechSmartService("generarPedidoFromOrder", "error", {
      idOrder,
      folioPedido,
      message,
    });

    await upsertTechsmartOrderRecord({
      idOrder,
      folioPedido,
      status: folioPedido ? "sent" : "failed",
      wsError: message,
    });

    throw error;
  }
}

export async function getTechsmartOrderStatus(idOrder: number) {
  logTechSmartService("getTechsmartOrderStatus", "in", { idOrder });
  const order = await loadOrderForTechSmart(idOrder);

  const result = {
    idOrder,
    shipment: order.shipments[0]
      ? {
          idShipment: Number(order.shipments[0].idShipment),
          trackingNumber: order.shipments[0].trackingNumber,
          shipping_method: order.shipments[0].shipping_method,
          status: order.shipments[0].status,
        }
      : null,
    techsmartOrder: order.techsmart_orders
      ? serializeTechsmartOrder(order.techsmart_orders)
      : null,
    techSmartProducts: order.sales
      .filter((sale) => Number(sale.products.providerId) === TECHSMART_PROVIDER_ID)
      .map((sale) => ({
        idProduct: Number(sale.products.idProduct),
        idProductExt: sale.products.idProductExt,
        name: sale.products.name,
        quantity: sale.quantity,
      })),
  };
  logTechSmartService("getTechsmartOrderStatus", "out", result);
  return result;
}

export async function relacionarGuiaFromOrder(params: {
  idOrder: number;
  guiaPedido?: string;
  nombrePaqueteria?: string;
  archivoPdfGuiaBase64: string;
  sessionId?: string;
}) {
  logTechSmartService("relacionarGuiaFromOrder", "in", {
    idOrder: params.idOrder,
    guiaPedido: params.guiaPedido,
    nombrePaqueteria: params.nombrePaqueteria,
    pdfLength: params.archivoPdfGuiaBase64?.length ?? 0,
  });
  const order = await loadOrderForTechSmart(params.idOrder);
  const techsmartOrder = order.techsmart_orders;

  if (!techsmartOrder?.folioPedido) {
    throw new TechSmartValidationError(
      `La orden ${params.idOrder} no tiene folioPedido TechSmart`,
    );
  }

  const shipment = order.shipments[0];
  const guiaPedido =
    params.guiaPedido ||
    shipment?.trackingNumber ||
    techsmartOrder.guiaPedido;

  if (!guiaPedido) {
    throw new TechSmartValidationError("Debes enviar guiaPedido o trackingNumber");
  }

  const nombrePaqueteria =
    params.nombrePaqueteria ||
    techsmartOrder.nombrePaqueteria ||
    mapShippingMethodToPaqueteria(shipment?.shipping_method);

  let pdfBase64 = params.archivoPdfGuiaBase64;
  if (!pdfBase64) {
    pdfBase64 = generateShippingGuidePdfBase64({
      trackingNumber: guiaPedido,
      orderId: params.idOrder,
      carrier: nombrePaqueteria,
    });
  }

  await vincularGuiaPedido({
    folioPedido: techsmartOrder.folioPedido,
    guiaPedido,
    archivoPdfGuiaBase64: pdfBase64,
    nombrePaqueteria,
    ...(params.sessionId ? { sessionId: params.sessionId } : {}),
  });

  const record = await upsertTechsmartOrderRecord({
    idOrder: params.idOrder,
    guiaPedido,
    nombrePaqueteria,
    status: "guide_linked",
    wsError: null,
  });

  await prismaPrincipal.shipments.updateMany({
    where: { orderId: BigInt(params.idOrder) },
    data: {
      trackingNumber: guiaPedido,
      status: "enviado",
    },
  });

  const result = {
    idOrder: params.idOrder,
    folioPedido: techsmartOrder.folioPedido,
    guiaPedido,
    nombrePaqueteria,
    techsmartOrder: serializeTechsmartOrder(record),
  };
  logTechSmartService("relacionarGuiaFromOrder", "out", result);
  return result;
}

export async function facturarPedidoFromOrder(
  idOrder: number,
  sessionId?: string,
) {
  logTechSmartService("facturarPedidoFromOrder", "in", { idOrder, sessionId });
  const order = await loadOrderForTechSmart(idOrder);
  const techsmartOrder = order.techsmart_orders;

  if (!techsmartOrder?.folioPedido) {
    throw new TechSmartValidationError(
      `La orden ${idOrder} no tiene folioPedido TechSmart`,
    );
  }

  const { factura } = await consultarFacturaPedido(
    techsmartOrder.folioPedido,
    sessionId,
  );

  const record = await upsertTechsmartOrderRecord({
    idOrder,
    folioFactura: factura.FolioFactura,
    fechaFactura: factura.FechaFactura,
    plazoFactura: factura.PlazoFactura,
    status: "invoiced",
    wsError: null,
  });

  await prismaPrincipal.sales.updateMany({
    where: { orderId: BigInt(idOrder) },
    data: { invoiceNumber: factura.FolioFactura },
  });

  const result = {
    idOrder,
    folioPedido: techsmartOrder.folioPedido,
    factura,
    techsmartOrder: serializeTechsmartOrder(record),
  };
  logTechSmartService("facturarPedidoFromOrder", "out", result);
  return result;
}
