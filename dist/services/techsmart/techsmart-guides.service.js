"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.isGabineteProduct = void 0;
exports.serializeTechsmartGuide = serializeTechsmartGuide;
exports.listTechsmartGuidesByOrder = listTechsmartGuidesByOrder;
exports.syncCarrierTrackingForTechsmartGuides = syncCarrierTrackingForTechsmartGuides;
exports.ensureTechsmartGuidesForOrder = ensureTechsmartGuidesForOrder;
exports.assertAllTechsmartGuidesLinked = assertAllTechsmartGuidesLinked;
exports.orderRequiresTechsmartGuides = orderRequiresTechsmartGuides;
exports.relacionarGuiaUnidad = relacionarGuiaUnidad;
const techsmart_constants_1 = require("../../constants/techsmart.constants");
const prismaClient_1 = require("../../db/prismaClient");
const shipping_utils_1 = require("../../utils/shipping.utils");
const guide_pdf_service_1 = require("./guide-pdf.service");
const order_pedido_mapper_1 = require("./order-pedido.mapper");
const techsmart_service_1 = require("./techsmart.service");
const techsmart_gabinete_util_1 = require("./techsmart-gabinete.util");
var techsmart_gabinete_util_2 = require("./techsmart-gabinete.util");
Object.defineProperty(exports, "isGabineteProduct", { enumerable: true, get: function () { return techsmart_gabinete_util_2.isTechSmartGabineteProduct; } });
async function generateUniqueCarrierGuideNumber() {
    for (let attempt = 0; attempt < 50; attempt++) {
        const candidate = (0, shipping_utils_1.generateNumberFromUUID)(12);
        const [shipmentHit, guideHit] = await Promise.all([
            prismaClient_1.prisma.shipments.findFirst({ where: { trackingNumber: candidate } }),
            prismaClient_1.prisma.techsmart_guides.findFirst({ where: { guiaPedido: candidate } }),
        ]);
        if (!shipmentHit && !guideHit) {
            return candidate;
        }
    }
    throw new Error("No se pudo generar un número de guía carrier único");
}
async function generateUniqueInternalGuideNumber() {
    for (let attempt = 0; attempt < 50; attempt++) {
        const candidate = (0, shipping_utils_1.generateNumberFromUUID)(10);
        const existing = await prismaClient_1.prisma.techsmart_guides.findFirst({
            where: { internalGuideNumber: candidate },
        });
        if (!existing) {
            return candidate;
        }
    }
    throw new Error("No se pudo generar un número de guía interno único");
}
function serializeTechsmartGuide(record) {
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
function buildGuideUnitsForSale(sale) {
    const quantity = Math.max(1, Number(sale.quantity || 1));
    const requiresOwnGuide = (0, techsmart_gabinete_util_1.isTechSmartGabineteProduct)(sale.products);
    const unitCount = requiresOwnGuide ? quantity : 1;
    return Array.from({ length: unitCount }, (_, index) => ({
        idSale: sale.idSale,
        idProduct: sale.products.idProduct,
        unitIndex: index + 1,
        productName: sale.products.name,
        requiresOwnGuide: requiresOwnGuide ? 1 : 0,
    }));
}
async function listTechsmartGuidesByOrder(idOrder) {
    const guides = await prismaClient_1.prisma.techsmart_guides.findMany({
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
            carrierName: guide.nombrePaqueteria ||
                (0, order_pedido_mapper_1.mapShippingMethodToPaqueteria)(guide.sales.shipments?.shipping_method) ||
                null,
        };
    });
}
async function syncCarrierTrackingForTechsmartGuides(idOrder) {
    const guides = await prismaClient_1.prisma.techsmart_guides.findMany({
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
        const shipmentTracking = String(guide.sales.shipments?.trackingNumber || "").trim();
        const nextTracking = guide.requiresOwnGuide === 1
            ? await generateUniqueCarrierGuideNumber()
            : shipmentTracking || (await generateUniqueCarrierGuideNumber());
        const record = await prismaClient_1.prisma.techsmart_guides.update({
            where: { idTechsmartGuide: guide.idTechsmartGuide },
            data: { guiaPedido: nextTracking },
        });
        updated.push(serializeTechsmartGuide(record));
    }
    return updated;
}
async function ensureTechsmartGuidesForOrder(idOrder) {
    const order = await prismaClient_1.prisma.order.findFirst({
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
        throw new techsmart_service_1.TechSmartValidationError(`La orden ${idOrder} no tiene registro TechSmart para generar guías`);
    }
    const techsmartSales = order.sales.filter((sale) => Number(sale.products.providerId) === techsmart_constants_1.TECHSMART_PROVIDER_ID);
    if (techsmartSales.length === 0) {
        return [];
    }
    const existing = await prismaClient_1.prisma.techsmart_guides.findMany({
        where: { idOrder: BigInt(idOrder) },
    });
    const existingKeys = new Set(existing.map((guide) => `${guide.idSale}-${guide.unitIndex}`));
    const created = [];
    for (const sale of techsmartSales) {
        const units = buildGuideUnitsForSale(sale);
        for (const unit of units) {
            const key = `${unit.idSale}-${unit.unitIndex}`;
            if (existingKeys.has(key)) {
                continue;
            }
            const record = await prismaClient_1.prisma.techsmart_guides.create({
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
async function syncOrderGuideStatus(idOrder) {
    const [orderRecord, guides] = await Promise.all([
        prismaClient_1.prisma.techsmart_orders.findUnique({
            where: { idOrder: BigInt(idOrder) },
        }),
        prismaClient_1.prisma.techsmart_guides.findMany({
            where: { idOrder: BigInt(idOrder) },
        }),
    ]);
    if (!orderRecord || guides.length === 0) {
        return;
    }
    const linkedGuides = guides.filter((guide) => guide.status === "linked");
    const firstLinked = linkedGuides[0];
    if (linkedGuides.length === guides.length) {
        await prismaClient_1.prisma.techsmart_orders.update({
            where: { idTechsmartOrder: orderRecord.idTechsmartOrder },
            data: {
                status: "guide_linked",
                guiaPedido: firstLinked?.guiaPedido ?? orderRecord.guiaPedido,
                nombrePaqueteria: firstLinked?.nombrePaqueteria ?? orderRecord.nombrePaqueteria,
                wsError: null,
            },
        });
    }
    else if (firstLinked) {
        await prismaClient_1.prisma.techsmart_orders.update({
            where: { idTechsmartOrder: orderRecord.idTechsmartOrder },
            data: {
                guiaPedido: firstLinked.guiaPedido,
                nombrePaqueteria: firstLinked.nombrePaqueteria,
            },
        });
    }
}
async function syncSaleShipmentAfterGuides(idSale) {
    const [sale, guides] = await Promise.all([
        prismaClient_1.prisma.sales.findUnique({
            where: { idSale },
            select: { shipmentId: true },
        }),
        prismaClient_1.prisma.techsmart_guides.findMany({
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
    await prismaClient_1.prisma.shipments.update({
        where: { idShipment: sale.shipmentId },
        data: {
            trackingNumber: lastLinkedGuide.guiaPedido,
            status: "enviado",
        },
    });
}
async function assertAllTechsmartGuidesLinked(idOrder) {
    const guides = await listTechsmartGuidesByOrder(idOrder);
    if (guides.length === 0) {
        return;
    }
    const pending = guides.filter((guide) => guide.status !== "linked");
    if (pending.length > 0) {
        throw new techsmart_service_1.TechSmartValidationError(`Faltan ${pending.length} guía(s) TechSmart por vincular antes de facturar`);
    }
}
async function orderRequiresTechsmartGuides(idOrder) {
    const order = await prismaClient_1.prisma.order.findFirst({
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
    const hasTechsmart = order.sales.some((sale) => Number(sale.products.providerId) === techsmart_constants_1.TECHSMART_PROVIDER_ID);
    if (!hasTechsmart) {
        return false;
    }
    return order.shipments.some((shipment) => (0, order_pedido_mapper_1.requiresCarrierGuideForShipment)(shipment.shipping_method));
}
async function relacionarGuiaUnidad(params) {
    const guide = await prismaClient_1.prisma.techsmart_guides.findUnique({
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
        throw new techsmart_service_1.TechSmartValidationError("Guía TechSmart no encontrada");
    }
    if (guide.status === "linked") {
        throw new techsmart_service_1.TechSmartValidationError("Esta guía ya fue vinculada");
    }
    const techsmartOrder = guide.techsmart_orders;
    if (!techsmartOrder?.folioPedido) {
        throw new techsmart_service_1.TechSmartValidationError("La orden no tiene folio TechSmart. Genera el pedido primero.");
    }
    const numOrdenCompra = String(techsmartOrder.numOrdenCompra || "").trim();
    if (!numOrdenCompra) {
        throw new techsmart_service_1.TechSmartValidationError("La referencia TechSmart (NumOrdenCompra) es obligatoria antes de vincular la guía.");
    }
    const shipment = guide.sales.shipments;
    const guiaPedido = String(params.guiaPedido ||
        guide.guiaPedido ||
        (guide.requiresOwnGuide === 1 ? "" : shipment?.trackingNumber) ||
        "").trim();
    const nombrePaqueteria = String(params.nombrePaqueteria || "").trim() ||
        (0, order_pedido_mapper_1.mapShippingMethodToPaqueteria)(shipment?.shipping_method);
    if (!guiaPedido) {
        throw new techsmart_service_1.TechSmartValidationError("La guía del carrier no está disponible en el envío. Verifica que el shipment tenga trackingNumber.");
    }
    if (!nombrePaqueteria) {
        throw new techsmart_service_1.TechSmartValidationError("Debes capturar la paquetería");
    }
    const techsmartReference = String(params.techsmartReference || numOrdenCompra).trim() || numOrdenCompra;
    let pdfBase64 = String(params.archivoPdfGuiaBase64 || "").replace(/^data:([A-Za-z-+/]+);base64,/, "").trim();
    if (!pdfBase64) {
        const pdfParams = {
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
        pdfBase64 = (0, guide_pdf_service_1.generateShippingGuidePdfBase64)(pdfParams);
    }
    try {
        await (0, techsmart_service_1.vincularGuiaPedido)({
            folioPedido: techsmartOrder.folioPedido,
            guiaPedido,
            archivoPdfGuiaBase64: pdfBase64,
            nombrePaqueteria,
            ...(params.sessionId ? { sessionId: params.sessionId } : {}),
        });
        const updatedGuide = await prismaClient_1.prisma.techsmart_guides.update({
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
            await prismaClient_1.prisma.sales.update({
                where: { idSale: guide.idSale },
                data: { techsmartReference },
            });
        }
        await syncOrderGuideStatus(Number(guide.idOrder));
        await syncSaleShipmentAfterGuides(guide.idSale);
        return serializeTechsmartGuide(updatedGuide);
    }
    catch (error) {
        const message = error instanceof Error ? error.message : "Error al vincular guía TechSmart";
        await prismaClient_1.prisma.techsmart_guides.update({
            where: { idTechsmartGuide: guide.idTechsmartGuide },
            data: {
                status: "failed",
                wsError: message,
            },
        });
        throw error;
    }
}
//# sourceMappingURL=techsmart-guides.service.js.map