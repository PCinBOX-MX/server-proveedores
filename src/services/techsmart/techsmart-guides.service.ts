import { TECHSMART_PROVIDER_ID } from "../../constants/techsmart.constants";
import { prisma } from "../../db/prismaClient";
import { generateNumberFromUUID } from "../../utils/shipping.utils";
import { generateShippingGuidePdfBase64 } from "./guide-pdf.service";
import {
  mapShippingMethodToPaqueteria,
  requiresCarrierGuideForShipment,
} from "./order-pedido.mapper";
import {
  TechSmartValidationError,
  vincularGuiaPedido,
} from "./techsmart.service";
import { isTechSmartGabineteProduct } from "./techsmart-gabinete.util";
import { notifyDeliveryStatusEmailFireAndForget, notifyDeliveryStatusForShipments } from "../../utils/delivery-status-email.util";

type ProductLike = {
  name: string;
  sku?: string | null;
  description?: string | null;
  providerId?: bigint | number;
  categories?: { name?: string | null } | null;
};

type SaleLike = {
  idSale: bigint;
  orderId: bigint;
  shipmentId?: bigint | null;
  quantity: number | null;
  products: ProductLike & { idProduct: bigint; providerId: bigint };
  shipments?: {
    shipping_method: string | null;
  } | null;
};

export { isTechSmartGabineteProduct as isGabineteProduct } from "./techsmart-gabinete.util";

async function generateUniqueCarrierGuideNumber(): Promise<string> {
  for (let attempt = 0; attempt < 50; attempt++) {
    const candidate = generateNumberFromUUID(12);
    const [shipmentHit, guideHit] = await Promise.all([
      prisma.shipments.findFirst({ where: { trackingNumber: candidate } }),
      prisma.techsmart_guides.findFirst({ where: { guiaPedido: candidate } }),
    ]);
    if (!shipmentHit && !guideHit) {
      return candidate;
    }
  }

  throw new Error("No se pudo generar un número de guía carrier único");
}

async function generateUniqueInternalGuideNumber(): Promise<string> {
  for (let attempt = 0; attempt < 50; attempt++) {
    const candidate = generateNumberFromUUID(10);
    const existing = await prisma.techsmart_guides.findFirst({
      where: { internalGuideNumber: candidate },
    });
    if (!existing) {
      return candidate;
    }
  }

  throw new Error("No se pudo generar un número de guía interno único");
}

export function serializeTechsmartGuide(record: {
  idTechsmartGuide: bigint;
  idTechsmartOrder: bigint;
  idOrder: bigint;
  idSale: bigint;
  idProduct: bigint;
  unitIndex: number;
  productName: string;
  requiresOwnGuide: number;
  techsmartReference: string | null;
  internalGuideNumber: string;
  guiaPedido: string | null;
  nombrePaqueteria: string | null;
  status: string;
  wsError: string | null;
  linkedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}) {
  return {
    idTechsmartGuide: Number(record.idTechsmartGuide),
    idTechsmartOrder: Number(record.idTechsmartOrder),
    idOrder: Number(record.idOrder),
    idSale: Number(record.idSale),
    idProduct: Number(record.idProduct),
    unitIndex: record.unitIndex,
    productName: record.productName,
    requiresOwnGuide: record.requiresOwnGuide === 1,
    techsmartReference: record.techsmartReference,
    internalGuideNumber: record.internalGuideNumber,
    guiaPedido: record.guiaPedido,
    nombrePaqueteria: record.nombrePaqueteria,
    status: record.status,
    wsError: record.wsError,
    linkedAt: record.linkedAt,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

function buildGuideUnitsForSale(sale: SaleLike) {
  const quantity = Math.max(1, Number(sale.quantity || 1));
  const requiresOwnGuide = isTechSmartGabineteProduct(sale.products);
  const unitCount = requiresOwnGuide ? quantity : 1;

  return Array.from({ length: unitCount }, (_, index) => ({
    idSale: sale.idSale,
    idProduct: sale.products.idProduct,
    unitIndex: index + 1,
    productName: sale.products.name,
    requiresOwnGuide: requiresOwnGuide ? 1 : 0,
  }));
}

export async function listTechsmartGuidesByOrder(idOrder: number) {
  const guides = await prisma.techsmart_guides.findMany({
    where: { idOrder: BigInt(idOrder) },
    include: {
      sales: {
        include: {
          shipments: {
            select: {
              trackingNumber: true,
              shipping_method: true,
            },
          },
        },
      },
    },
    orderBy: [{ idSale: "asc" }, { unitIndex: "asc" }],
  });

  return guides.map((guide) => {
    const shipmentTracking = guide.sales.shipments?.trackingNumber ?? null;
    const carrierTracking = guide.guiaPedido?.trim() || shipmentTracking;

    return {
      ...serializeTechsmartGuide(guide),
      trackingNumber: carrierTracking,
      shippingMethod: guide.sales.shipments?.shipping_method ?? null,
      carrierName:
        guide.nombrePaqueteria ||
        mapShippingMethodToPaqueteria(guide.sales.shipments?.shipping_method) ||
        null,
    };
  });
}

export async function syncCarrierTrackingForTechsmartGuides(idOrder: number) {
  const guides = await prisma.techsmart_guides.findMany({
    where: {
      idOrder: BigInt(idOrder),
      status: { not: "linked" },
    },
    include: {
      sales: {
        include: {
          shipments: true,
        },
      },
    },
    orderBy: [{ idSale: "asc" }, { unitIndex: "asc" }],
  });

  if (guides.length === 0) {
    return [];
  }

  const updated = [];

  for (const guide of guides) {
    if (guide.guiaPedido?.trim()) {
      continue;
    }

    const shipmentTracking = String(
      guide.sales.shipments?.trackingNumber || "",
    ).trim();

    const nextTracking =
      guide.requiresOwnGuide === 1
        ? await generateUniqueCarrierGuideNumber()
        : shipmentTracking || (await generateUniqueCarrierGuideNumber());

    const record = await prisma.techsmart_guides.update({
      where: { idTechsmartGuide: guide.idTechsmartGuide },
      data: { guiaPedido: nextTracking },
    });

    updated.push(serializeTechsmartGuide(record));
  }

  return updated;
}

export async function ensureTechsmartGuidesForOrder(idOrder: number) {
  const order = await prisma.order.findFirst({
    where: { idOrder: BigInt(idOrder) },
    include: {
      techsmart_orders: true,
      sales: {
        include: {
          products: {
            include: {
              categories: { select: { name: true } },
            },
          },
          shipments: true,
        },
      },
    },
  });

  if (!order?.techsmart_orders) {
    throw new TechSmartValidationError(
      `La orden ${idOrder} no tiene registro TechSmart para generar guías`,
    );
  }

  const techsmartSales = order.sales.filter(
    (sale) => Number(sale.products.providerId) === TECHSMART_PROVIDER_ID,
  );

  if (techsmartSales.length === 0) {
    return [];
  }

  const existing = await prisma.techsmart_guides.findMany({
    where: { idOrder: BigInt(idOrder) },
  });
  const existingKeys = new Set(
    existing.map((guide) => `${guide.idSale}-${guide.unitIndex}`),
  );

  const created = [];

  for (const sale of techsmartSales) {
    const units = buildGuideUnitsForSale(sale as SaleLike);

    for (const unit of units) {
      const key = `${unit.idSale}-${unit.unitIndex}`;
      if (existingKeys.has(key)) {
        continue;
      }

      const record = await prisma.techsmart_guides.create({
        data: {
          idTechsmartOrder: order.techsmart_orders.idTechsmartOrder,
          idOrder: BigInt(idOrder),
          idSale: unit.idSale,
          idProduct: unit.idProduct,
          unitIndex: unit.unitIndex,
          productName: unit.productName,
          requiresOwnGuide: unit.requiresOwnGuide,
          internalGuideNumber: await generateUniqueInternalGuideNumber(),
          status: "pending",
        },
      });

      created.push(serializeTechsmartGuide(record));
      existingKeys.add(key);
    }
  }

  const allGuides = [...existing.map(serializeTechsmartGuide), ...created];
  if (allGuides.length > 0) {
    await syncCarrierTrackingForTechsmartGuides(idOrder);
    return listTechsmartGuidesByOrder(idOrder);
  }
  return allGuides;
}

async function syncOrderGuideStatus(idOrder: number) {
  const [orderRecord, guides] = await Promise.all([
    prisma.techsmart_orders.findUnique({
      where: { idOrder: BigInt(idOrder) },
    }),
    prisma.techsmart_guides.findMany({
      where: { idOrder: BigInt(idOrder) },
    }),
  ]);

  if (!orderRecord || guides.length === 0) {
    return;
  }

  const linkedGuides = guides.filter((guide) => guide.status === "linked");
  const firstLinked = linkedGuides[0];

  if (linkedGuides.length === guides.length) {
    await prisma.techsmart_orders.update({
      where: { idTechsmartOrder: orderRecord.idTechsmartOrder },
      data: {
        status: "guide_linked",
        guiaPedido: firstLinked?.guiaPedido ?? orderRecord.guiaPedido,
        nombrePaqueteria:
          firstLinked?.nombrePaqueteria ?? orderRecord.nombrePaqueteria,
        wsError: null,
      },
    });
  } else if (firstLinked) {
    await prisma.techsmart_orders.update({
      where: { idTechsmartOrder: orderRecord.idTechsmartOrder },
      data: {
        guiaPedido: firstLinked.guiaPedido,
        nombrePaqueteria: firstLinked.nombrePaqueteria,
      },
    });
  }
}

async function syncSaleShipmentAfterGuides(idSale: bigint) {
  const [sale, guides] = await Promise.all([
    prisma.sales.findUnique({
      where: { idSale },
      select: { shipmentId: true, orderId: true },
    }),
    prisma.techsmart_guides.findMany({
      where: { idSale },
    }),
  ]);

  if (!sale?.shipmentId || guides.length === 0) {
    return;
  }

  const allLinked = guides.every((guide) => guide.status === "linked");
  if (!allLinked) {
    return;
  }

  const lastLinkedGuide = guides
    .filter((guide) => guide.guiaPedido)
    .sort((a, b) => Number(b.unitIndex) - Number(a.unitIndex))[0];

  if (!lastLinkedGuide?.guiaPedido) {
    return;
  }

  await prisma.shipments.update({
    where: { idShipment: sale.shipmentId },
    data: {
      trackingNumber: lastLinkedGuide.guiaPedido,
      status: "enviado",
    },
  });

  notifyDeliveryStatusEmailFireAndForget({
    orderId: Number(sale.orderId),
    status: "enviado",
    idShipment: Number(sale.shipmentId),
  });
}

export async function assertAllTechsmartGuidesLinked(idOrder: number) {
  const guides = await listTechsmartGuidesByOrder(idOrder);
  if (guides.length === 0) {
    return;
  }

  const pending = guides.filter((guide) => guide.status !== "linked");
  if (pending.length > 0) {
    throw new TechSmartValidationError(
      `Faltan ${pending.length} guía(s) TechSmart por vincular antes de facturar`,
    );
  }
}

export async function orderRequiresTechsmartGuides(idOrder: number) {
  const order = await prisma.order.findFirst({
    where: { idOrder: BigInt(idOrder) },
    include: {
      shipments: true,
      sales: {
        include: {
          products: { select: { providerId: true } },
        },
      },
    },
  });

  if (!order) {
    return false;
  }

  const hasTechsmart = order.sales.some(
    (sale) => Number(sale.products.providerId) === TECHSMART_PROVIDER_ID,
  );

  if (!hasTechsmart) {
    return false;
  }

  return order.shipments.some((shipment) =>
    requiresCarrierGuideForShipment(shipment.shipping_method),
  );
}

export async function relacionarGuiaUnidad(params: {
  idTechsmartGuide: number;
  guiaPedido?: string;
  nombrePaqueteria?: string;
  techsmartReference?: string;
  archivoPdfGuiaBase64?: string;
  sessionId?: string;
  recipientName?: string;
}) {
  const guide = await prisma.techsmart_guides.findUnique({
    where: { idTechsmartGuide: BigInt(params.idTechsmartGuide) },
    include: {
      techsmart_orders: true,
      sales: {
        include: {
          shipments: true,
        },
      },
    },
  });

  if (!guide) {
    throw new TechSmartValidationError("Guía TechSmart no encontrada");
  }

  if (guide.status === "linked") {
    throw new TechSmartValidationError("Esta guía ya fue vinculada");
  }

  const techsmartOrder = guide.techsmart_orders;
  if (!techsmartOrder?.folioPedido) {
    throw new TechSmartValidationError(
      "La orden no tiene folio TechSmart. Genera el pedido primero.",
    );
  }

  const numOrdenCompra = String(techsmartOrder.numOrdenCompra || "").trim();
  if (!numOrdenCompra) {
    throw new TechSmartValidationError(
      "La referencia TechSmart (NumOrdenCompra) es obligatoria antes de vincular la guía.",
    );
  }

  const shipment = guide.sales.shipments;
  const guiaPedido = String(
    params.guiaPedido ||
      guide.guiaPedido ||
      (guide.requiresOwnGuide === 1 ? "" : shipment?.trackingNumber) ||
      "",
  ).trim();
  const nombrePaqueteria =
    String(params.nombrePaqueteria || "").trim() ||
    mapShippingMethodToPaqueteria(shipment?.shipping_method);

  if (!guiaPedido) {
    throw new TechSmartValidationError(
      "La guía del carrier no está disponible en el envío. Verifica que el shipment tenga trackingNumber.",
    );
  }

  if (!nombrePaqueteria) {
    throw new TechSmartValidationError("Debes capturar la paquetería");
  }

  const techsmartReference =
    String(params.techsmartReference || numOrdenCompra).trim() || numOrdenCompra;

  let pdfBase64 = String(params.archivoPdfGuiaBase64 || "").replace(/^data:([A-Za-z-+/]+);base64,/, "").trim();
  if (!pdfBase64) {
    const pdfParams: Parameters<typeof generateShippingGuidePdfBase64>[0] = {
      trackingNumber: guiaPedido,
      orderId: Number(guide.idOrder),
      carrier: nombrePaqueteria,
      internalGuideNumber: guide.internalGuideNumber,
      productName: guide.productName,
      techsmartReference,
    };

    if (params.recipientName) {
      pdfParams.recipientName = params.recipientName;
    }
    if (guide.requiresOwnGuide === 1) {
      pdfParams.unitLabel = `Unidad ${guide.unitIndex}`;
    }

    pdfBase64 = generateShippingGuidePdfBase64(pdfParams);
  }

  try {
    await vincularGuiaPedido({
      folioPedido: techsmartOrder.folioPedido,
      guiaPedido,
      archivoPdfGuiaBase64: pdfBase64,
      nombrePaqueteria,
      ...(params.sessionId ? { sessionId: params.sessionId } : {}),
    });

    const updatedGuide = await prisma.techsmart_guides.update({
      where: { idTechsmartGuide: guide.idTechsmartGuide },
      data: {
        guiaPedido,
        nombrePaqueteria,
        techsmartReference,
        status: "linked",
        wsError: null,
        linkedAt: new Date(),
      },
    });

    if (techsmartReference && guide.requiresOwnGuide !== 1) {
      await prisma.sales.update({
        where: { idSale: guide.idSale },
        data: { techsmartReference },
      });
    }

    await syncOrderGuideStatus(Number(guide.idOrder));
    await syncSaleShipmentAfterGuides(guide.idSale);

    return serializeTechsmartGuide(updatedGuide);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Error al vincular guía TechSmart";

    await prisma.techsmart_guides.update({
      where: { idTechsmartGuide: guide.idTechsmartGuide },
      data: {
        status: "failed",
        wsError: message,
      },
    });

    throw error;
  }
}
