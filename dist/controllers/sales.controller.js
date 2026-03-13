"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getAllSalesInvitados = exports.getAllSales = void 0;
const prismaPrincipal_1 = require("./../db/prismaPrincipal");
const client_1 = require("@prisma/client");
// export const getAllSales = async (req: Request, res: Response) => {
//   try {
//     const { page } = req.query;
//     const sales = await prismaPrincipal.order.findMany({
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
//     const totalSales = await prismaPrincipal?.order?.count();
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
const getAllSales = async (req, res) => {
    try {
        const { page } = req.query;
        const PAGE_SIZE = 25;
        // Calculamos cuántos registros saltar
        const pageNumber = Math.max(1, Number(page) || 1);
        const pageSize = Number(PAGE_SIZE) || 25;
        const skip = (pageNumber - 1) * pageSize;
        const branches = await prismaPrincipal_1.prismaPrincipal?.branches?.findMany();
        const totalSales = await prismaPrincipal_1.prismaPrincipal?.order?.count({
            where: {
                active: 1,
            },
        });
        const sales = await prismaPrincipal_1.prismaPrincipal.order.findMany({
            where: { active: 1 },
            take: PAGE_SIZE,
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
                        addresses: { select: { phone1: true, phone2: true } },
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
                        products: true,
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
                            },
                        },
                    },
                },
            },
        });
        // Transformación para evitar duplicados y construir arrays JSON
        const formattedSales = sales.map((o, indexO) => {
            const products = [];
            o.sales.forEach((s, indexSale) => {
                // let shipment = null;
                // if (s.shipmentId) {
                //   shipment =
                //     o.shipments.find(
                //       (sh) => Number(sh.idShipment) === Number(s.shipmentId),
                //     ) || null;
                // } else {
                //   shipment =
                //     o.shipments.find((sh) => sh.shipping_method === "sucursal") ||
                //     o.shipments[0] ||
                //     null;
                // }
                const nameBranche = branches.find((br) => Number(br.idBranche) === Number(o.shipments[indexSale]?.storeId));
                products.push({
                    productName: s.products.name,
                    description: s.products.description,
                    quantity: s.quantity,
                    upc: s.products.upc,
                    sku: s.products.sku,
                    statusShip: o.shipments[indexSale]?.status || null,
                    idShipment: Number(o.shipments[indexSale]?.idShipment),
                    address: o.shipments[indexSale]?.addresses
                        ? {
                            street: o.shipments[indexSale].addresses?.street || null,
                            noExt: o.shipments[indexSale].addresses?.noExt || null,
                            noInt: o.shipments[indexSale].addresses?.noInt || null,
                            cologne: o.shipments[indexSale].addresses?.cologne || null,
                            cp: o.shipments[indexSale].addresses?.postalCode || null,
                            city: o.shipments[indexSale].addresses?.city || null,
                            state: o.shipments[indexSale].addresses?.state || null,
                            country: o.shipments[indexSale].addresses?.country || null,
                            storeId: o.shipments[indexSale].storeId,
                            shipping_method: o.shipments[indexSale].shipping_method,
                            requireInsurance: o.shipments[indexSale].requireInsurance,
                            trackingNumber: o.shipments[indexSale].trackingNumber,
                            branche: nameBranche?.name || null,
                        }
                        : null,
                });
            });
            return {
                idOrder: Number(o.idOrder),
                idUser: Number(o.userId),
                dataUser: {
                    name: o.users.name,
                    lastName: o.users.lastname,
                    email: o.users.email,
                    phone1: o.users.addresses?.[0]?.phone1 || null,
                    phone2: o.users.addresses?.[0]?.phone2 || null,
                },
                method_pay: o.pay_method,
                products,
                totalAmount: o.totalAmount,
                statusPay: o.sales[0]?.status || null,
                statusShip: o.shipments[0]?.status || null,
                billing: o.requiredFactura ? o.users.billing : [],
                requiredFactura: o.requiredFactura,
                createdAt: o.createdAt,
                updatedAt: o.updatedAt,
            };
        });
        return res.status(200).json({
            ok: true,
            message: "OK!",
            data: {
                totalSales: totalSales,
                data: formattedSales,
            },
        });
    }
    catch (error) {
        console.error(error);
        return res.status(500).json({ message: "Error fetching sales" });
    }
};
exports.getAllSales = getAllSales;
const getAllSalesInvitados = async (req, res) => {
    try {
        const listSalesInvitados = await prismaPrincipal_1.prismaPrincipal.$queryRawUnsafe(`
   SELECT lp.*, u.dataUser
FROM link_pagos lp
JOIN (
    SELECT name, lastname, email,
           JSON_ARRAYAGG(
               JSON_OBJECT('name', name, 'lastName', lastname, 'email', email, 'phone1', phone)
           ) AS dataUser
    FROM link_pagos
    GROUP BY name, lastname, email
) u ON lp.name = u.name AND lp.lastname = u.lastname AND lp.email = u.email
ORDER BY lp.idLinkPago DESC;


      `);
        return res.status(200).json({
            ok: true,
            message: "OK!",
            data: {
                data: listSalesInvitados.map((item, index) => ({
                    ...item,
                    id: item.idLinkPago, // asegura un id único
                })),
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
    if (value instanceof client_1.Prisma.Decimal) {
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