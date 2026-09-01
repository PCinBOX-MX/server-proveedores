import {
  TECHSMART_PROVIDER_ID,
} from "../../constants/techsmart.constants";
import { TECHSMART_WEB_SERVICE_BRANCH_NAMES } from "../../constants/branches.constants";
import { prisma } from "../../db/prismaClient";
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
  resolveNumOrdenCompraForPedido,
} from "./order-pedido.mapper";
import {
  consultarFacturaPedido,
  crearPedido,
  TechSmartValidationError,
  vincularGuiaPedido,
} from "./techsmart.service";
import { validateTechSmartStockForOrderSales } from "./stock-validation.service";
import { repairTechSmartProductCodesIfNeeded } from "./techsmart-product-code.service";
import { notifyDeliveryStatusEmailFireAndForget, notifyDeliveryStatusForShipments } from "../../utils/delivery-status-email.util";
import {
  mapBranchNameToCveSucursal,
  resolveTechSmartCveSucursalFromStoreId,
  isTechSmartInsufficientStockMessage,
  shouldUseStrictTechSmartWsStock,
} from "./techsmart-stock.util";
import { logTechSmartService } from "../../utils/techsmart-logger.util";
import { humanizeTechSmartWsMessage } from "../../utils/techsmart-ws-message.util";
import {
  assertAllTechsmartGuidesLinked,
  ensureTechsmartGuidesForOrder,
  listTechsmartGuidesByOrder,
  orderRequiresTechsmartGuides,
  syncCarrierTrackingForTechsmartGuides,
} from "./techsmart-guides.service";

const TERMINAL_PEDIDO_STATUSES = new Set(["sent", "guide_linked", "invoiced"]);

type TechsmartOrderStatus =
  | "pending"
  | "sent"
  | "guide_linked"
  | "invoiced"
  | "failed";

async function loadOrderForTechSmart(idOrder: number) {
  const order = await prisma.order.findFirst({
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

async function resolveCveSucursalForOrder(
  order: Awaited<ReturnType<typeof loadOrderForTechSmart>>,
): Promise<string> {
  const shipment =
    order.shipments.find((item) => item.storeId != null) || order.shipments[0];

  if (shipment?.storeId != null) {
    return resolveTechSmartCveSucursalFromStoreId(shipment.storeId);
  }

  return mapBranchNameToCveSucursal(null);
}

async function orderHasTechSmartWebServiceItems(
  _order: Awaited<ReturnType<typeof loadOrderForTechSmart>>,
): Promise<boolean> {
  return TECHSMART_WEB_SERVICE_BRANCH_NAMES.length > 0;
}

async function ensureTechSmartOrderProductCodes(
  order: Awaited<ReturnType<typeof loadOrderForTechSmart>>,
): Promise<void> {
  for (const sale of order.sales) {
    if (Number(sale.products.providerId) !== TECHSMART_PROVIDER_ID) {
      continue;
    }

    await repairTechSmartProductCodesIfNeeded({
      idProduct: sale.products.idProduct,
      idProductExt: sale.products.idProductExt,
      sku: sale.products.sku ?? null,
      name: sale.products.name,
    });
  }
}

async function upsertTechsmartOrderRecord(params: {
  idOrder: number;
  numOrdenCompra?: string | null;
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
  return prisma.techsmart_orders.upsert({
    where: { idOrder: BigInt(params.idOrder) },
    create: {
      idOrder: BigInt(params.idOrder),
      numOrdenCompra: params.numOrdenCompra ?? null,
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
      ...(params.numOrdenCompra !== undefined
        ? { numOrdenCompra: params.numOrdenCompra }
        : {}),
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
  numOrdenCompra: string | null;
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
    numOrdenCompra: record.numOrdenCompra,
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
      await prisma.shipments.update({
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
  numOrdenCompra?: string;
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

    await prisma.sales.updateMany({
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
      ...(params.numOrdenCompra
        ? { techsmartReference: params.numOrdenCompra }
        : {}),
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

  await prisma.shipments.updateMany({
    where: {
      orderId: BigInt(params.idOrder),
      idShipment: {
        in: params.trackingAssignments.map((item) => BigInt(item.idShipment)),
      },
    },
    data: { status: "enviado" },
  });

  await notifyDeliveryStatusForShipments({
    orderId: params.idOrder,
    status: "enviado",
    shipmentIds: params.trackingAssignments.map((item) => item.idShipment),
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

  await prisma.sales.updateMany({
    where: { orderId: BigInt(params.idOrder) },
    data: { invoiceNumber: factura.FolioFactura },
  });

  return {
    factura,
    techsmartOrder: serializeTechsmartOrder(record),
    guideLinks: params.trackingAssignments,
  };
}

export async function saveNumOrdenCompraForOrder(
  idOrder: number,
  numOrdenCompra: string,
) {
  logTechSmartService("saveNumOrdenCompraForOrder", "in", { idOrder, numOrdenCompra });
  const value = String(numOrdenCompra || "").trim();
  if (!value) {
    throw new TechSmartValidationError(
      "La referencia TechSmart (NumOrdenCompra del XML PedidoTMM) es obligatoria.",
    );
  }

  const order = await loadOrderForTechSmart(idOrder);
  const hasTechsmartProducts = order.sales.some(
    (sale) => Number(sale.products.providerId) === TECHSMART_PROVIDER_ID,
  );

  if (!hasTechsmartProducts) {
    throw new TechSmartValidationError(
      `La orden ${idOrder} no tiene productos TechSmart`,
    );
  }

  const existing = order.techsmart_orders;
  if (
    existing?.folioPedido &&
    existing.numOrdenCompra &&
    existing.numOrdenCompra !== value
  ) {
    throw new TechSmartValidationError(
      "No puedes cambiar NumOrdenCompra después de generar el pedido en TechSmart.",
    );
  }

  const record = await upsertTechsmartOrderRecord({
    idOrder,
    numOrdenCompra: value,
  });

  await prisma.sales.updateMany({
    where: {
      orderId: BigInt(idOrder),
      products: { providerId: BigInt(TECHSMART_PROVIDER_ID) },
    },
    data: { techsmartReference: value },
  });

  const result = serializeTechsmartOrder(record);
  logTechSmartService("saveNumOrdenCompraForOrder", "out", result);
  return result;
}

export async function generarPedidoFromOrder(
  idOrder: number,
  options: BuildPedidoOptions & {
    sessionId?: string;
    sendToWs?: boolean;
    /** Solo uso interno/tests: guía + factura automáticos tras crear pedido. */
    autoFulfill?: boolean;
  } = {},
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

  if (options.numOrdenCompra?.trim()) {
    await saveNumOrdenCompraForOrder(idOrder, options.numOrdenCompra.trim());
  }

  const orderWithReference = await loadOrderForTechSmart(idOrder);
  await ensureTechSmartOrderProductCodes(orderWithReference);
  const orderReady = await loadOrderForTechSmart(idOrder);
  const cveSucursal = await resolveCveSucursalForOrder(orderReady);
  const { sessionId: _sessionId, sendToWs: _sendToWs, autoFulfill: _autoFulfill, ...buildOptions } =
    options;
  const pedidoOptions: BuildPedidoOptions = {
    ...buildOptions,
    cveSucursal,
  };

  resolveNumOrdenCompraForPedido(
    orderReady as unknown as PcinboxOrderForTechSmart,
    pedidoOptions,
  );

  const preview = await previewPedidoFromOrder(idOrder, pedidoOptions);

  if (preview.idProducts.length === 0) {
    logTechSmartService("generarPedidoFromOrder", "out", {
      idOrder,
      skipped: true,
      reason: "no TechSmart products",
    });
    return null;
  }

  if (!(await orderHasTechSmartWebServiceItems(orderReady))) {
    logTechSmartService("generarPedidoFromOrder", "out", {
      idOrder,
      skipped: true,
      reason: "TechSmart without webservice",
    });
    return {
      idOrder,
      skipped: true as const,
      reason: "local-techsmart",
    };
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
      await validateTechSmartStockForOrderSales(orderReady.sales, {
        strictWsStock: shouldUseStrictTechSmartWsStock(),
      });

      await upsertTechsmartOrderRecord({
        idOrder,
        numOrdenCompra: preview.pedido.NumOrdenCompra,
        wsError: null,
        ...(existingRecord?.status === "failed" ? { status: "pending" as const } : {}),
      });

      const result = await crearPedido({
        pedido: preview.pedido,
        idProducts: preview.idProducts,
        ...(sessionId ? { sessionId } : {}),
      });

      folioPedido = String(result.folioPedido);

      await upsertTechsmartOrderRecord({
        idOrder,
        folioPedido,
        numOrdenCompra: preview.pedido.NumOrdenCompra,
        xmlPedido: result.xmlPedido,
        status: "sent",
        wsError: null,
      });

      await assignTrackingForTechSmartShipments(idOrder);
      await ensureTechsmartGuidesForOrder(idOrder);
      await syncCarrierTrackingForTechsmartGuides(idOrder);

      await prisma.shipments.updateMany({
        where: { orderId: BigInt(idOrder) },
        data: { status: "procesando" },
      });

      notifyDeliveryStatusEmailFireAndForget({
        orderId: idOrder,
        status: "procesando",
      });
    }

    const refreshedRecord = await loadOrderForTechSmart(idOrder);
    const techsmartOrder = refreshedRecord.techsmart_orders
      ? serializeTechsmartOrder(refreshedRecord.techsmart_orders)
      : null;

    if (!options.autoFulfill) {
      const result = {
        idOrder,
        folioPedido,
        xmlPedido: existingRecord?.xmlPedido || preview.xmlPedido,
        pedido: preview.pedido,
        techsmartOrder,
        pendingAdminSteps: ["linkGuide", "invoice"] as const,
      };
      logTechSmartService("generarPedidoFromOrder", "out", result);
      return result;
    }

    const trackingAssignments = await assignTrackingForTechSmartShipments(idOrder);
    const recipientName =
      `${order.users.name} ${order.users.lastname || ""}`.trim() || "CONTACTO PCINBOX";

    const fulfillment = await linkGuidesAndInvoice({
      idOrder,
      folioPedido: String(folioPedido),
      numOrdenCompra: preview.pedido.NumOrdenCompra,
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
    const message = humanizeTechSmartWsMessage(
      error instanceof TechSmartWsError
        ? error.message
        : error instanceof Error
          ? error.message
          : "Error al completar pedido TechSmart",
    );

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

    throw error instanceof TechSmartWsError
      ? isTechSmartInsufficientStockMessage(message)
        ? new TechSmartValidationError(message)
        : new TechSmartWsError(message, error.code)
      : error instanceof TechSmartValidationError
        ? new TechSmartValidationError(message)
        : error;
  }
}

export async function getTechsmartOrderStatus(idOrder: number) {
  logTechSmartService("getTechsmartOrderStatus", "in", { idOrder });
  const order = await loadOrderForTechSmart(idOrder);

  if (
    order.techsmart_orders?.folioPedido &&
    ["sent", "guide_linked"].includes(String(order.techsmart_orders.status))
  ) {
    const existingGuides = await listTechsmartGuidesByOrder(idOrder);
    if (existingGuides.length === 0) {
      await ensureTechsmartGuidesForOrder(idOrder);
    } else {
      await syncCarrierTrackingForTechsmartGuides(idOrder);
    }
  }

  const guides = await listTechsmartGuidesByOrder(idOrder);
  const requiresGuides = await orderRequiresTechsmartGuides(idOrder);
  const linkedGuides = guides.filter((guide) => guide.status === "linked").length;
  const numOrdenCompra = order.techsmart_orders?.numOrdenCompra?.trim() || null;
  const hasNumOrdenCompra = Boolean(numOrdenCompra);
  const hasTechsmartProducts = order.sales.some(
    (sale) => Number(sale.products.providerId) === TECHSMART_PROVIDER_ID,
  );

  const result = {
    idOrder,
    requiresGuides,
    hasNumOrdenCompra,
    numOrdenCompra,
    guides,
    guidesSummary: {
      total: guides.length,
      linked: linkedGuides,
      pending: guides.length - linkedGuides,
    },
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
    canGeneratePedido:
      hasTechsmartProducts &&
      hasNumOrdenCompra &&
      order.techsmart_orders?.status !== "invoiced",
    canLinkGuide:
      hasNumOrdenCompra &&
      Boolean(order.techsmart_orders?.folioPedido) &&
      order.techsmart_orders?.status !== "invoiced" &&
      guides.some((guide) => guide.status !== "linked"),
    canInvoice:
      Boolean(order.techsmart_orders?.folioPedido) &&
      order.techsmart_orders?.status !== "invoiced" &&
      (!requiresGuides || guides.every((guide) => guide.status === "linked")),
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

  const numOrdenCompra = String(techsmartOrder.numOrdenCompra || "").trim();
  if (!numOrdenCompra) {
    throw new TechSmartValidationError(
      "La referencia TechSmart (NumOrdenCompra) es obligatoria antes de vincular la guía.",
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
      techsmartReference: numOrdenCompra,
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

  const enviadoShipments = await prisma.shipments.findMany({
    where: { orderId: BigInt(params.idOrder) },
    select: { idShipment: true },
  });

  await prisma.shipments.updateMany({
    where: { orderId: BigInt(params.idOrder) },
    data: {
      trackingNumber: guiaPedido,
      status: "enviado",
    },
  });

  await notifyDeliveryStatusForShipments({
    orderId: params.idOrder,
    status: "enviado",
    shipmentIds: enviadoShipments.map((item) => item.idShipment),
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

  if (await orderRequiresTechsmartGuides(idOrder)) {
    await assertAllTechsmartGuidesLinked(idOrder);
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

  await prisma.sales.updateMany({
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
