"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getAllSalesInvitados = exports.getAllSales = void 0;
const prismaClient_1 = require("./../db/prismaClient");
const prisma_1 = require("../../generated/prisma");
const pagination_util_1 = require("../utils/pagination.util");
const techsmart_constants_1 = require("../constants/techsmart.constants");
const branches_constants_1 = require("../constants/branches.constants");
const shipmentCosts_1 = require("../utils/shipmentCosts");
const HOME_DELIVERY_SHIPPING_METHODS = new Set([
    "envioleon",
    "estafeta",
    "paqueteexpress",
]);
function isHomeDeliveryShippingMethod(method) {
    return HOME_DELIVERY_SHIPPING_METHODS.has(String(method ?? "").toLowerCase());
}
function isDigitalLicenseType(licenseType) {
    const value = String(licenseType ?? "").toLowerCase();
    return value === "windows" || value === "antivirus" || value === "office";
}
function isDigitalLicenseProduct(params) {
    return (String(params.shippingMethod ?? "").toLowerCase() === "digital" ||
        isDigitalLicenseType(params.licenseType));
}
function resolveProductShipStatus(params) {
    if (isDigitalLicenseProduct({
        licenseType: params.licenseType,
        shippingMethod: params.shippingMethod,
    }) &&
        params.licenseDeliveredAt) {
        return "entregado";
    }
    const lineStatus = String(params.saleShipStatus ?? "").trim();
    if (lineStatus) {
        return lineStatus;
    }
    return params.shipmentStatus || null;
}
function uniquePhones(...values) {
    const seen = new Set();
    const result = [];
    for (const value of values) {
        const phone = String(value ?? "").trim();
        if (!phone)
            continue;
        const key = phone.replace(/\s+/g, "");
        if (seen.has(key))
            continue;
        seen.add(key);
        result.push(phone);
    }
    return result;
}
async function loadTechsmartOrdersByOrderId(orderIds) {
    if (!orderIds.length)
        return new Map();
    try {
        const rows = await prismaClient_1.prisma.techsmart_orders.findMany({
            where: { idOrder: { in: orderIds } },
            select: {
                idTechsmartOrder: true,
                idOrder: true,
                folioPedido: true,
                guiaPedido: true,
                nombrePaqueteria: true,
                folioFactura: true,
                fechaFactura: true,
                plazoFactura: true,
                status: true,
                wsError: true,
                createdAt: true,
                updatedAt: true,
            },
        });
        return new Map(rows.map((row) => [Number(row.idOrder), row]));
    }
    catch (error) {
        console.warn("[getAllSales] techsmart_orders no disponible:", error?.message || error);
        return new Map();
    }
}
// export const getAllSales = async (req: Request, res: Response) => {
//   try {
//     const { page } = req.query;
//     const sales = await prisma.order.findMany({
//       where: { active: 1 },
//       take: 25,
//       skip: Number(page || 1 * 25),
//       orderBy: { idOrder: "desc" },
//       include: {
//         users: {
//           select: {
//             idUser: true,
//             name: true,
//             lastname: true,
//             email: true,
//             addresses: { select: { phone1: true, phone2: true } },
//           },
//           include: {
//             billing: {
//               select: {
//                 companyName: true,
//                 rfc: true,
//                 cfdi: true,
//                 taxRegimen: true,
//                 methodPay: true,
//                 codePostal: true,
//                 state: true,
//                 city: true,
//               },
//             },
//           },
//         },
//         sales: {
//           select: {
//             quantity: true,
//             products: {
//               select: { name: true, description: true, upc: true, sku: true },
//             },
//             status: true,
//           },
//         },
//         shipments: {
//           select: {
//             status: true,
//             addresses: {
//               select: {
//                 street: true,
//                 noExt: true,
//                 noInt: true,
//                 cologne: true,
//                 city: true,
//                 state: true,
//                 country: true,
//               },
//             },
//           },
//         },
//       },
//     });
//     const totalSales = await prisma?.order?.count();
//     return res.status(200).json({
//       ok: true,
//       message: "OK!",
//       data: {
//         totalSales: totalSales,
//         data: sales.map((item: any) => ({
//           ...item,
//           idUser: Number(item.idUser),
//           idOrder: Number(item.idOrder),
//           idShipment: Number(item.idShipment),
//         })),
//       },
//     });
//   } catch (error: any) {
//     return res.status(500).json({
//       ok: false,
//       message: "Error interno del servidor",
//       error: error.message,
//     });
//   }
// };
function buildSalesWhere(query) {
    const where = { active: 1 };
    const orderStatus = String(query.status || "").trim();
    if (orderStatus) {
        where.status = orderStatus;
    }
    const techsmartStatus = String(query.techsmartStatus || "").trim();
    if (techsmartStatus) {
        where.techsmart_orders = {
            is: {
                status: techsmartStatus,
            },
        };
    }
    const searchStr = String(query.search ?? "").trim();
    if (searchStr) {
        const searchNum = Number(searchStr);
        const orConditions = [
            { users: { email: { contains: searchStr } } },
            { users: { name: { contains: searchStr } } },
            { users: { lastname: { contains: searchStr } } },
        ];
        if (!Number.isNaN(searchNum)) {
            orConditions.unshift({ idOrder: searchNum });
        }
        where.OR = orConditions;
    }
    const statusPay = String(query.statusPay ?? "").trim();
    if (statusPay) {
        where.sales = { some: { status: statusPay } };
    }
    const methodPay = String(query.methodPay ?? "").trim();
    if (methodPay) {
        where.pay_method = methodPay;
    }
    const dateFrom = String(query.dateFrom ?? "").trim();
    const dateTo = String(query.dateTo ?? "").trim();
    if (dateFrom || dateTo) {
        where.createdAt = {
            ...(dateFrom ? { gte: new Date(`${dateFrom}T00:00:00.000Z`) } : {}),
            ...(dateTo ? { lte: new Date(`${dateTo}T23:59:59.999Z`) } : {}),
        };
    }
    if (String(query.techsmartPending || "").toLowerCase() === "true") {
        where.sales = {
            some: {
                products: {
                    providerId: techsmart_constants_1.TECHSMART_PROVIDER_ID,
                },
            },
        };
        where.OR = [
            { techsmart_orders: { is: null } },
            {
                techsmart_orders: {
                    is: {
                        status: {
                            in: ["pending", "sent", "guide_linked", "failed"],
                        },
                    },
                },
            },
        ];
    }
    if (String(query.dicotechPending || "").toLowerCase() === "true") {
        where.sales = {
            some: {
                status: "paid",
                products: {
                    providerId: branches_constants_1.DICOTECH_PROVIDER_ID,
                },
                OR: [{ purchaseId: null }, { purchaseId: "" }],
            },
        };
    }
    return where;
}
const getAllSales = async (req, res) => {
    try {
        const { page, pageSize, skip, take } = (0, pagination_util_1.parsePaginationQuery)(req.query);
        const where = buildSalesWhere(req.query);
        const [totalSales, sales, branches] = await Promise.all([
            prismaClient_1.prisma.order.count({ where }),
            prismaClient_1.prisma.order.findMany({
                where,
                take,
                skip,
                orderBy: { idOrder: "desc" },
                include: {
                    users: {
                        // singular, según convención
                        select: {
                            idUser: true,
                            name: true,
                            lastname: true,
                            email: true,
                            phone: true,
                            billing: {
                                select: {
                                    companyName: true,
                                    rfc: true,
                                    cfdi: true,
                                    taxRegimen: true,
                                    methodPay: true,
                                    codePostal: true,
                                    state: true,
                                    city: true,
                                },
                            },
                        },
                    },
                    sales: {
                        select: {
                            orderId: true,
                            createdAt: true,
                            idSale: true,
                            quantity: true,
                            status: true,
                            licenseDeliveredAt: true,
                            shipStatus: true,
                            purchaseId: true,
                            products: {
                                select: {
                                    idProduct: true,
                                    name: true,
                                    description: true,
                                    upc: true,
                                    sku: true,
                                    providerId: true,
                                    image_url: true,
                                    licenseType: true,
                                },
                            },
                            shipmentId: true,
                        },
                    },
                    shipments: {
                        select: {
                            idShipment: true,
                            orderId: true,
                            status: true,
                            storeId: true,
                            requireInsurance: true,
                            shipping_method: true,
                            trackingNumber: true,
                            shippingCost: true,
                            insuranceCost: true,
                            addressId: true,
                            addresses: {
                                // singular
                                select: {
                                    street: true,
                                    noExt: true,
                                    noInt: true,
                                    cologne: true,
                                    city: true,
                                    state: true,
                                    country: true,
                                    postalCode: true,
                                    phone1: true,
                                    phone2: true,
                                },
                            },
                        },
                    },
                },
            }),
            prismaClient_1.prisma.branches.findMany(),
        ]);
        const techsmartByOrderId = await loadTechsmartOrdersByOrderId(sales.map((order) => order.idOrder));
        const pagination = (0, pagination_util_1.buildPaginationMeta)(page, pageSize, totalSales);
        // Transformación para evitar duplicados y construir arrays JSON
        const formattedSales = sales.map((o) => {
            const products = [];
            const { shippingTotal, insuranceTotal } = (0, shipmentCosts_1.sumShipmentCostTotals)(o.shipments);
            const shipmentById = new Map(o.shipments.map((shipment) => [
                Number(shipment.idShipment),
                shipment,
            ]));
            o.sales.forEach((s) => {
                if (!s.products)
                    return;
                // Preferir el shipment ligado a la sale; no forzar "sucursal".
                const shipment = (s.shipmentId
                    ? shipmentById.get(Number(s.shipmentId))
                    : null) ||
                    o.shipments[0] ||
                    null;
                const nameBranche = branches.find((br) => Number(br.idBranche) === Number(shipment?.storeId));
                const shippingMethod = shipment?.shipping_method ?? null;
                const licenseType = s.products.licenseType ?? null;
                const isPickup = String(shippingMethod ?? "").toLowerCase() === "sucursal" ||
                    String(shippingMethod ?? "").toLowerCase() === "sucursalext";
                const originBranche = nameBranche?.name || null;
                const deliveryBranche = isPickup ? "PCinBOX-León" : originBranche;
                products.push({
                    idSale: Number(s.idSale),
                    productName: s.products.name,
                    description: s.products.description,
                    quantity: s.quantity,
                    upc: s.products.upc,
                    sku: s.products.sku,
                    providerId: Number(s.products.providerId),
                    purchaseId: s.purchaseId ?? null,
                    licenseType,
                    shipping_method: shippingMethod,
                    statusShip: resolveProductShipStatus({
                        licenseType,
                        shippingMethod,
                        licenseDeliveredAt: s.licenseDeliveredAt,
                        saleShipStatus: s.shipStatus,
                        shipmentStatus: shipment?.status || null,
                    }),
                    licenseDeliveredAt: s.licenseDeliveredAt,
                    idShipment: shipment ? Number(shipment.idShipment) : null,
                    image_url: s.products.image_url,
                    // Siempre incluir shipping_method aunque no haya dirección
                    // (caso típico: entrega digital de licencias).
                    address: shipment
                        ? {
                            street: shipment.addresses?.street || null,
                            noExt: shipment.addresses?.noExt || null,
                            noInt: shipment.addresses?.noInt || null,
                            cologne: shipment.addresses?.cologne || null,
                            cp: shipment.addresses?.postalCode || null,
                            city: shipment.addresses?.city || null,
                            state: shipment.addresses?.state || null,
                            country: shipment.addresses?.country || null,
                            storeId: shipment.storeId,
                            shipping_method: shippingMethod,
                            requireInsurance: shipment.requireInsurance,
                            shippingCost: (0, shipmentCosts_1.toMoneyNumber)(shipment.shippingCost),
                            insuranceCost: (0, shipmentCosts_1.toMoneyNumber)(shipment.insuranceCost),
                            trackingNumber: shipment.trackingNumber,
                            phone1: shipment.addresses?.phone1 || null,
                            phone2: shipment.addresses?.phone2 || null,
                            branche: deliveryBranche,
                            originBranche: originBranche,
                        }
                        : null,
                });
            });
            const homeDeliveryPhones = uniquePhones(...o.shipments.flatMap((shipment) => isHomeDeliveryShippingMethod(shipment.shipping_method)
                ? [shipment.addresses?.phone1, shipment.addresses?.phone2]
                : []));
            return {
                idOrder: Number(o.idOrder),
                idUser: Number(o.userId),
                dataUser: {
                    name: o.users.name,
                    lastName: o.users.lastname,
                    email: o.users.email,
                    phone: o.users.phone || null,
                    phone1: homeDeliveryPhones[0] || null,
                    phone2: homeDeliveryPhones[1] || null,
                    addressPhones: homeDeliveryPhones,
                },
                method_pay: o.pay_method,
                products,
                totalAmount: o.totalAmount,
                shippingTotal,
                insuranceTotal,
                statusPay: o.sales[0]?.status || null,
                statusShip: o.shipments[0]?.status || null,
                billing: o.requiredFactura ? o.users.billing : [],
                requiredFactura: o.requiredFactura,
                createdAt: o.createdAt,
                updatedAt: o.updatedAt,
                techsmartOrder: (() => {
                    const techsmart = techsmartByOrderId.get(Number(o.idOrder));
                    if (!techsmart)
                        return null;
                    return {
                        idTechsmartOrder: Number(techsmart.idTechsmartOrder),
                        idOrder: Number(techsmart.idOrder),
                        folioPedido: techsmart.folioPedido,
                        guiaPedido: techsmart.guiaPedido,
                        nombrePaqueteria: techsmart.nombrePaqueteria,
                        folioFactura: techsmart.folioFactura,
                        fechaFactura: techsmart.fechaFactura,
                        plazoFactura: techsmart.plazoFactura,
                        status: techsmart.status,
                        wsError: techsmart.wsError,
                        createdAt: techsmart.createdAt,
                        updatedAt: techsmart.updatedAt,
                    };
                })(),
                hasTechsmartProducts: products.some((product) => Number(product.providerId) === techsmart_constants_1.TECHSMART_PROVIDER_ID),
                hasDicotechPendingProducts: o.sales.some((sale) => Number(sale.products?.providerId) === branches_constants_1.DICOTECH_PROVIDER_ID &&
                    String(sale.status) === "paid" &&
                    (!sale.purchaseId || String(sale.purchaseId).trim() === "")),
            };
        });
        return res.status(200).json({
            ok: true,
            message: "OK!",
            data: {
                totalSales,
                totalRows: totalSales,
                pagination,
                data: formattedSales,
            },
        });
    }
    catch (error) {
        console.error("getAllSales:", error);
        const isDev = !process.env.NODE_ENV ||
            process.env.NODE_ENV === "local" ||
            process.env.NODE_ENV === "development";
        return res.status(500).json({
            message: "Error fetching sales",
            ...(isDev && error?.message ? { error: error.message } : {}),
        });
    }
};
exports.getAllSales = getAllSales;
const getAllSalesInvitados = async (req, res) => {
    try {
        const { page, pageSize, skip, take } = (0, pagination_util_1.parsePaginationQuery)(req.query);
        const search = String(req.query.search ?? "").trim();
        const statusRaw = String(req.query.status ?? "").trim();
        const status = statusRaw && statusRaw !== "all" ? statusRaw : "";
        const where = {};
        if (status) {
            where.status = status;
        }
        if (search) {
            where.OR = [
                { referencia: { contains: search } },
                { email: { contains: search } },
                { name: { contains: search } },
                { lastname: { contains: search } },
            ];
        }
        const [totalRows, rows] = await Promise.all([
            prismaClient_1.prisma.link_pagos.count({ where }),
            prismaClient_1.prisma.link_pagos.findMany({
                where,
                skip,
                take,
                orderBy: { idLinkPago: "desc" },
            }),
        ]);
        const pagination = (0, pagination_util_1.buildPaginationMeta)(page, pageSize, totalRows);
        const data = rows.map((item) => {
            const normalized = bigIntToNumber(item);
            return {
                ...normalized,
                id: item.idLinkPago,
                statusPay: item.status,
                dataUser: [
                    {
                        name: item.name,
                        lastName: item.lastname,
                        email: item.email,
                        phone1: item.phone,
                    },
                ],
            };
        });
        return res.status(200).json({
            ok: true,
            message: "OK!",
            data: {
                totalRows,
                pagination,
                data,
            },
        });
    }
    catch (error) {
        return res.status(500).json({
            ok: false,
            message: "Error interno del servidor",
            error: error.message,
        });
    }
};
exports.getAllSalesInvitados = getAllSalesInvitados;
// Convierte recursivamente BigInt a Number
function bigIntToNumber(value) {
    if (typeof value === "bigint") {
        return Number(value);
    }
    // 👇 CLAVE #1: Date
    if (value instanceof Date) {
        return value;
    }
    // 👇 CLAVE #2: Prisma Decimal
    if (value instanceof prisma_1.Prisma.Decimal) {
        return value.toNumber(); // o toString()
    }
    if (Array.isArray(value)) {
        return value.map(bigIntToNumber);
    }
    if (value !== null && typeof value === "object") {
        return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, bigIntToNumber(v)]));
    }
    return value;
}
//# sourceMappingURL=sales.controller.js.map