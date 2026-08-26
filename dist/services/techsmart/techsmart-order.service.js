"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.previewPedidoFromOrder = previewPedidoFromOrder;
exports.assignTrackingForTechSmartShipments = assignTrackingForTechSmartShipments;
exports.saveNumOrdenCompraForOrder = saveNumOrdenCompraForOrder;
exports.generarPedidoFromOrder = generarPedidoFromOrder;
exports.getTechsmartOrderStatus = getTechsmartOrderStatus;
exports.relacionarGuiaFromOrder = relacionarGuiaFromOrder;
exports.facturarPedidoFromOrder = facturarPedidoFromOrder;
const techsmart_constants_1 = require("../../constants/techsmart.constants");
const branches_constants_1 = require("../../constants/branches.constants");
const prismaClient_1 = require("../../db/prismaClient");
const techsmart_client_1 = require("../../providers/techsmart/techsmart.client");
const shipping_utils_1 = require("../../utils/shipping.utils");
const pedido_xml_builder_1 = require("./pedido-xml.builder");
const guide_pdf_service_1 = require("./guide-pdf.service");
const order_pedido_mapper_1 = require("./order-pedido.mapper");
const techsmart_service_1 = require("./techsmart.service");
const stock_validation_service_1 = require("./stock-validation.service");
const techsmart_product_code_service_1 = require("./techsmart-product-code.service");
const techsmart_stock_util_1 = require("./techsmart-stock.util");
const techsmart_logger_util_1 = require("../../utils/techsmart-logger.util");
const techsmart_ws_message_util_1 = require("../../utils/techsmart-ws-message.util");
const techsmart_guides_service_1 = require("./techsmart-guides.service");
const TERMINAL_PEDIDO_STATUSES = new Set(["sent", "guide_linked", "invoiced"]);
async function loadOrderForTechSmart(idOrder) {
    const order = await prismaClient_1.prisma.order.findFirst({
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
        throw new techsmart_service_1.TechSmartValidationError(`Orden ${idOrder} no encontrada`);
    }
    return order;
}
async function resolveCveSucursalForOrder(order) {
    const shipment = order.shipments.find((item) => item.storeId != null) || order.shipments[0];
    if (shipment?.storeId != null) {
        return (0, techsmart_stock_util_1.resolveTechSmartCveSucursalFromStoreId)(shipment.storeId);
    }
    return (0, techsmart_stock_util_1.mapBranchNameToCveSucursal)(null);
}
async function orderHasTechSmartWebServiceItems(_order) {
    return branches_constants_1.TECHSMART_WEB_SERVICE_BRANCH_NAMES.length > 0;
}
async function ensureTechSmartOrderProductCodes(order) {
    for (const sale of order.sales) {
        if (Number(sale.products.providerId) !== techsmart_constants_1.TECHSMART_PROVIDER_ID) {
            continue;
        }
        await (0, techsmart_product_code_service_1.repairTechSmartProductCodesIfNeeded)({
            idProduct: sale.products.idProduct,
            idProductExt: sale.products.idProductExt,
            sku: sale.products.sku ?? null,
            name: sale.products.name,
        });
    }
}
async function upsertTechsmartOrderRecord(params) {
    return prismaClient_1.prisma.techsmart_orders.upsert({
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
function serializeTechsmartOrder(record) {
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
async function previewPedidoFromOrder(idOrder, options = {}) {
    (0, techsmart_logger_util_1.logTechSmartService)("previewPedidoFromOrder", "in", { idOrder, options });
    const order = await loadOrderForTechSmart(idOrder);
    const pedido = (0, order_pedido_mapper_1.buildPedidoFromPcinboxOrder)(order, options);
    const xmlPedido = (0, pedido_xml_builder_1.buildPedidoTMMXml)(pedido);
    const result = {
        idOrder,
        pedido,
        xmlPedido,
        idProducts: order.sales
            .filter((sale) => Number(sale.products.providerId) === techsmart_constants_1.TECHSMART_PROVIDER_ID)
            .map((sale) => Number(sale.products.idProduct)),
    };
    (0, techsmart_logger_util_1.logTechSmartService)("previewPedidoFromOrder", "out", {
        idOrder,
        idProducts: result.idProducts,
        xmlLength: xmlPedido.length,
    });
    return result;
}
function shipmentNeedsTrackingNumber(shipment) {
    return (0, order_pedido_mapper_1.requiresCarrierGuideForShipment)(shipment.shipping_method);
}
async function assignTrackingForTechSmartShipments(idOrder) {
    (0, techsmart_logger_util_1.logTechSmartService)("assignTrackingForTechSmartShipments", "in", { idOrder });
    const order = await loadOrderForTechSmart(idOrder);
    const shipmentsToTrack = order.shipments.filter(shipmentNeedsTrackingNumber);
    if (shipmentsToTrack.length === 0) {
        (0, techsmart_logger_util_1.logTechSmartService)("assignTrackingForTechSmartShipments", "out", {
            idOrder,
            assigned: [],
        });
        return [];
    }
    const assigned = [];
    for (const shipment of shipmentsToTrack) {
        let trackingNumber = String(shipment.trackingNumber || "").trim();
        if (!trackingNumber) {
            trackingNumber = await (0, shipping_utils_1.generateUniqueTrackingNumber)();
            await prismaClient_1.prisma.shipments.update({
                where: { idShipment: shipment.idShipment },
                data: { trackingNumber },
            });
        }
        const nombrePaqueteria = (0, order_pedido_mapper_1.mapShippingMethodToPaqueteria)(shipment.shipping_method);
        assigned.push({
            idShipment: Number(shipment.idShipment),
            trackingNumber,
            nombrePaqueteria,
        });
    }
    if (assigned.length > 0) {
        await upsertTechsmartOrderRecord({
            idOrder,
            guiaPedido: assigned[0].trackingNumber,
            nombrePaqueteria: assigned[0].nombrePaqueteria,
        });
    }
    (0, techsmart_logger_util_1.logTechSmartService)("assignTrackingForTechSmartShipments", "out", {
        idOrder,
        assigned,
    });
    return assigned;
}
async function linkGuidesAndInvoice(params) {
    if (params.trackingAssignments.length === 0) {
        const { factura } = await (0, techsmart_service_1.consultarFacturaPedido)(params.folioPedido, params.sessionId);
        const record = await upsertTechsmartOrderRecord({
            idOrder: params.idOrder,
            folioFactura: factura.FolioFactura,
            fechaFactura: factura.FechaFactura,
            plazoFactura: factura.PlazoFactura,
            status: "invoiced",
            wsError: null,
        });
        await prismaClient_1.prisma.sales.updateMany({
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
        const pdfBase64 = (0, guide_pdf_service_1.generateShippingGuidePdfBase64)({
            trackingNumber: assignment.trackingNumber,
            orderId: params.idOrder,
            carrier: assignment.nombrePaqueteria,
            recipientName: params.recipientName,
            ...(params.numOrdenCompra
                ? { techsmartReference: params.numOrdenCompra }
                : {}),
        });
        await (0, techsmart_service_1.vincularGuiaPedido)({
            folioPedido: params.folioPedido,
            guiaPedido: assignment.trackingNumber,
            archivoPdfGuiaBase64: pdfBase64,
            nombrePaqueteria: assignment.nombrePaqueteria,
            ...(params.sessionId ? { sessionId: params.sessionId } : {}),
        });
    }
    await upsertTechsmartOrderRecord({
        idOrder: params.idOrder,
        guiaPedido: params.trackingAssignments[0].trackingNumber,
        nombrePaqueteria: params.trackingAssignments[0].nombrePaqueteria,
        status: "guide_linked",
        wsError: null,
    });
    await prismaClient_1.prisma.shipments.updateMany({
        where: {
            orderId: BigInt(params.idOrder),
            idShipment: {
                in: params.trackingAssignments.map((item) => BigInt(item.idShipment)),
            },
        },
        data: { status: "enviado" },
    });
    const { factura } = await (0, techsmart_service_1.consultarFacturaPedido)(params.folioPedido, params.sessionId);
    const record = await upsertTechsmartOrderRecord({
        idOrder: params.idOrder,
        folioFactura: factura.FolioFactura,
        fechaFactura: factura.FechaFactura,
        plazoFactura: factura.PlazoFactura,
        status: "invoiced",
        wsError: null,
    });
    await prismaClient_1.prisma.sales.updateMany({
        where: { orderId: BigInt(params.idOrder) },
        data: { invoiceNumber: factura.FolioFactura },
    });
    return {
        factura,
        techsmartOrder: serializeTechsmartOrder(record),
        guideLinks: params.trackingAssignments,
    };
}
async function saveNumOrdenCompraForOrder(idOrder, numOrdenCompra) {
    (0, techsmart_logger_util_1.logTechSmartService)("saveNumOrdenCompraForOrder", "in", { idOrder, numOrdenCompra });
    const value = String(numOrdenCompra || "").trim();
    if (!value) {
        throw new techsmart_service_1.TechSmartValidationError("La referencia TechSmart (NumOrdenCompra del XML PedidoTMM) es obligatoria.");
    }
    const order = await loadOrderForTechSmart(idOrder);
    const hasTechsmartProducts = order.sales.some((sale) => Number(sale.products.providerId) === techsmart_constants_1.TECHSMART_PROVIDER_ID);
    if (!hasTechsmartProducts) {
        throw new techsmart_service_1.TechSmartValidationError(`La orden ${idOrder} no tiene productos TechSmart`);
    }
    const existing = order.techsmart_orders;
    if (existing?.folioPedido &&
        existing.numOrdenCompra &&
        existing.numOrdenCompra !== value) {
        throw new techsmart_service_1.TechSmartValidationError("No puedes cambiar NumOrdenCompra después de generar el pedido en TechSmart.");
    }
    const record = await upsertTechsmartOrderRecord({
        idOrder,
        numOrdenCompra: value,
    });
    await prismaClient_1.prisma.sales.updateMany({
        where: {
            orderId: BigInt(idOrder),
            products: { providerId: BigInt(techsmart_constants_1.TECHSMART_PROVIDER_ID) },
        },
        data: { techsmartReference: value },
    });
    const result = serializeTechsmartOrder(record);
    (0, techsmart_logger_util_1.logTechSmartService)("saveNumOrdenCompraForOrder", "out", result);
    return result;
}
async function generarPedidoFromOrder(idOrder, options = {}) {
    (0, techsmart_logger_util_1.logTechSmartService)("generarPedidoFromOrder", "in", { idOrder, options });
    const order = await loadOrderForTechSmart(idOrder);
    const existingRecord = order.techsmart_orders;
    if (existingRecord?.status === "invoiced" &&
        existingRecord.folioPedido) {
        return {
            idOrder,
            skipped: true,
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
    const { sessionId: _sessionId, sendToWs: _sendToWs, autoFulfill: _autoFulfill, ...buildOptions } = options;
    const pedidoOptions = {
        ...buildOptions,
        cveSucursal,
    };
    (0, order_pedido_mapper_1.resolveNumOrdenCompraForPedido)(orderReady, pedidoOptions);
    const preview = await previewPedidoFromOrder(idOrder, pedidoOptions);
    if (preview.idProducts.length === 0) {
        (0, techsmart_logger_util_1.logTechSmartService)("generarPedidoFromOrder", "out", {
            idOrder,
            skipped: true,
            reason: "no TechSmart products",
        });
        return null;
    }
    if (!(await orderHasTechSmartWebServiceItems(orderReady))) {
        (0, techsmart_logger_util_1.logTechSmartService)("generarPedidoFromOrder", "out", {
            idOrder,
            skipped: true,
            reason: "TechSmart without webservice",
        });
        return {
            idOrder,
            skipped: true,
            reason: "local-techsmart",
        };
    }
    if (options.sendToWs === false) {
        (0, techsmart_logger_util_1.logTechSmartService)("generarPedidoFromOrder", "out", {
            idOrder,
            previewOnly: true,
        });
        return preview;
    }
    const sessionId = options.sessionId;
    let folioPedido = existingRecord?.folioPedido || null;
    try {
        if (!folioPedido || existingRecord?.status === "failed") {
            await (0, stock_validation_service_1.validateTechSmartStockForOrderSales)(orderReady.sales, {
                strictWsStock: (0, techsmart_stock_util_1.shouldUseStrictTechSmartWsStock)(),
            });
            await upsertTechsmartOrderRecord({
                idOrder,
                numOrdenCompra: preview.pedido.NumOrdenCompra,
                wsError: null,
                ...(existingRecord?.status === "failed" ? { status: "pending" } : {}),
            });
            const result = await (0, techsmart_service_1.crearPedido)({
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
            await (0, techsmart_guides_service_1.ensureTechsmartGuidesForOrder)(idOrder);
            await (0, techsmart_guides_service_1.syncCarrierTrackingForTechsmartGuides)(idOrder);
            await prismaClient_1.prisma.shipments.updateMany({
                where: { orderId: BigInt(idOrder) },
                data: { status: "procesando" },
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
                pendingAdminSteps: ["linkGuide", "invoice"],
            };
            (0, techsmart_logger_util_1.logTechSmartService)("generarPedidoFromOrder", "out", result);
            return result;
        }
        const trackingAssignments = await assignTrackingForTechSmartShipments(idOrder);
        const recipientName = `${order.users.name} ${order.users.lastname || ""}`.trim() || "CONTACTO PCINBOX";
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
        (0, techsmart_logger_util_1.logTechSmartService)("generarPedidoFromOrder", "out", result);
        return result;
    }
    catch (error) {
        const message = (0, techsmart_ws_message_util_1.humanizeTechSmartWsMessage)(error instanceof techsmart_client_1.TechSmartWsError
            ? error.message
            : error instanceof Error
                ? error.message
                : "Error al completar pedido TechSmart");
        (0, techsmart_logger_util_1.logTechSmartService)("generarPedidoFromOrder", "error", {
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
        throw error instanceof techsmart_client_1.TechSmartWsError
            ? (0, techsmart_stock_util_1.isTechSmartInsufficientStockMessage)(message)
                ? new techsmart_service_1.TechSmartValidationError(message)
                : new techsmart_client_1.TechSmartWsError(message, error.code)
            : error instanceof techsmart_service_1.TechSmartValidationError
                ? new techsmart_service_1.TechSmartValidationError(message)
                : error;
    }
}
async function getTechsmartOrderStatus(idOrder) {
    (0, techsmart_logger_util_1.logTechSmartService)("getTechsmartOrderStatus", "in", { idOrder });
    const order = await loadOrderForTechSmart(idOrder);
    if (order.techsmart_orders?.folioPedido &&
        ["sent", "guide_linked"].includes(String(order.techsmart_orders.status))) {
        const existingGuides = await (0, techsmart_guides_service_1.listTechsmartGuidesByOrder)(idOrder);
        if (existingGuides.length === 0) {
            await (0, techsmart_guides_service_1.ensureTechsmartGuidesForOrder)(idOrder);
        }
        else {
            await (0, techsmart_guides_service_1.syncCarrierTrackingForTechsmartGuides)(idOrder);
        }
    }
    const guides = await (0, techsmart_guides_service_1.listTechsmartGuidesByOrder)(idOrder);
    const requiresGuides = await (0, techsmart_guides_service_1.orderRequiresTechsmartGuides)(idOrder);
    const linkedGuides = guides.filter((guide) => guide.status === "linked").length;
    const numOrdenCompra = order.techsmart_orders?.numOrdenCompra?.trim() || null;
    const hasNumOrdenCompra = Boolean(numOrdenCompra);
    const hasTechsmartProducts = order.sales.some((sale) => Number(sale.products.providerId) === techsmart_constants_1.TECHSMART_PROVIDER_ID);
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
            .filter((sale) => Number(sale.products.providerId) === techsmart_constants_1.TECHSMART_PROVIDER_ID)
            .map((sale) => ({
            idProduct: Number(sale.products.idProduct),
            idProductExt: sale.products.idProductExt,
            name: sale.products.name,
            quantity: sale.quantity,
        })),
        canGeneratePedido: hasTechsmartProducts &&
            hasNumOrdenCompra &&
            order.techsmart_orders?.status !== "invoiced",
        canLinkGuide: hasNumOrdenCompra &&
            Boolean(order.techsmart_orders?.folioPedido) &&
            order.techsmart_orders?.status !== "invoiced" &&
            guides.some((guide) => guide.status !== "linked"),
        canInvoice: Boolean(order.techsmart_orders?.folioPedido) &&
            order.techsmart_orders?.status !== "invoiced" &&
            (!requiresGuides || guides.every((guide) => guide.status === "linked")),
    };
    (0, techsmart_logger_util_1.logTechSmartService)("getTechsmartOrderStatus", "out", result);
    return result;
}
async function relacionarGuiaFromOrder(params) {
    (0, techsmart_logger_util_1.logTechSmartService)("relacionarGuiaFromOrder", "in", {
        idOrder: params.idOrder,
        guiaPedido: params.guiaPedido,
        nombrePaqueteria: params.nombrePaqueteria,
        pdfLength: params.archivoPdfGuiaBase64?.length ?? 0,
    });
    const order = await loadOrderForTechSmart(params.idOrder);
    const techsmartOrder = order.techsmart_orders;
    if (!techsmartOrder?.folioPedido) {
        throw new techsmart_service_1.TechSmartValidationError(`La orden ${params.idOrder} no tiene folioPedido TechSmart`);
    }
    const numOrdenCompra = String(techsmartOrder.numOrdenCompra || "").trim();
    if (!numOrdenCompra) {
        throw new techsmart_service_1.TechSmartValidationError("La referencia TechSmart (NumOrdenCompra) es obligatoria antes de vincular la guía.");
    }
    const shipment = order.shipments[0];
    const guiaPedido = params.guiaPedido ||
        shipment?.trackingNumber ||
        techsmartOrder.guiaPedido;
    if (!guiaPedido) {
        throw new techsmart_service_1.TechSmartValidationError("Debes enviar guiaPedido o trackingNumber");
    }
    const nombrePaqueteria = params.nombrePaqueteria ||
        techsmartOrder.nombrePaqueteria ||
        (0, order_pedido_mapper_1.mapShippingMethodToPaqueteria)(shipment?.shipping_method);
    let pdfBase64 = params.archivoPdfGuiaBase64;
    if (!pdfBase64) {
        pdfBase64 = (0, guide_pdf_service_1.generateShippingGuidePdfBase64)({
            trackingNumber: guiaPedido,
            orderId: params.idOrder,
            carrier: nombrePaqueteria,
            techsmartReference: numOrdenCompra,
        });
    }
    await (0, techsmart_service_1.vincularGuiaPedido)({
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
    await prismaClient_1.prisma.shipments.updateMany({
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
    (0, techsmart_logger_util_1.logTechSmartService)("relacionarGuiaFromOrder", "out", result);
    return result;
}
async function facturarPedidoFromOrder(idOrder, sessionId) {
    (0, techsmart_logger_util_1.logTechSmartService)("facturarPedidoFromOrder", "in", { idOrder, sessionId });
    const order = await loadOrderForTechSmart(idOrder);
    const techsmartOrder = order.techsmart_orders;
    if (!techsmartOrder?.folioPedido) {
        throw new techsmart_service_1.TechSmartValidationError(`La orden ${idOrder} no tiene folioPedido TechSmart`);
    }
    if (await (0, techsmart_guides_service_1.orderRequiresTechsmartGuides)(idOrder)) {
        await (0, techsmart_guides_service_1.assertAllTechsmartGuidesLinked)(idOrder);
    }
    const { factura } = await (0, techsmart_service_1.consultarFacturaPedido)(techsmartOrder.folioPedido, sessionId);
    const record = await upsertTechsmartOrderRecord({
        idOrder,
        folioFactura: factura.FolioFactura,
        fechaFactura: factura.FechaFactura,
        plazoFactura: factura.PlazoFactura,
        status: "invoiced",
        wsError: null,
    });
    await prismaClient_1.prisma.sales.updateMany({
        where: { orderId: BigInt(idOrder) },
        data: { invoiceNumber: factura.FolioFactura },
    });
    const result = {
        idOrder,
        folioPedido: techsmartOrder.folioPedido,
        factura,
        techsmartOrder: serializeTechsmartOrder(record),
    };
    (0, techsmart_logger_util_1.logTechSmartService)("facturarPedidoFromOrder", "out", result);
    return result;
}
//# sourceMappingURL=techsmart-order.service.js.map