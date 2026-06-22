import { Request, Response } from "express";
import { prismaPrincipal } from "./../db/prismaPrincipal";
import { querySales } from "./../db/querys/sales.query";
import { Prisma } from "@prisma/client";
import {
  buildPaginationMeta,
  parsePaginationQuery,
} from "../utils/pagination.util";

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

export const getAllSales = async (req: Request, res: Response) => {
  try {
    const { page, pageSize, skip, take } = parsePaginationQuery(req.query);
    const where = { active: 1 };

    const [totalSales, sales, branches] = await Promise.all([
      prismaPrincipal.order.count({ where }),
      prismaPrincipal.order.findMany({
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
            products: {
              select: {
                idProduct: true,
                name: true,
                description: true,
                upc: true,
                sku: true,
                providerId: true,
              },
            },
            shipmentId: true,
          },
        },

        techsmart_orders: {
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
    }),
      prismaPrincipal.branches.findMany(),
    ]);

    const pagination = buildPaginationMeta(page, pageSize, totalSales);

    // Transformación para evitar duplicados y construir arrays JSON
    const formattedSales = sales.map((o, indexO) => {
      const products: any[] = [];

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

        const nameBranche = branches.find(
          (br) =>
            Number(br.idBranche) === Number(o.shipments[indexSale]?.storeId),
        );

        products.push({
          productName: s.products.name,
          description: s.products.description,
          quantity: s.quantity,
          upc: s.products.upc,
          sku: s.products.sku,
          providerId: Number(s.products.providerId),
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
        techsmartOrder: o.techsmart_orders
          ? {
              idTechsmartOrder: Number(o.techsmart_orders.idTechsmartOrder),
              idOrder: Number(o.techsmart_orders.idOrder),
              folioPedido: o.techsmart_orders.folioPedido,
              guiaPedido: o.techsmart_orders.guiaPedido,
              nombrePaqueteria: o.techsmart_orders.nombrePaqueteria,
              folioFactura: o.techsmart_orders.folioFactura,
              fechaFactura: o.techsmart_orders.fechaFactura,
              plazoFactura: o.techsmart_orders.plazoFactura,
              status: o.techsmart_orders.status,
              wsError: o.techsmart_orders.wsError,
              createdAt: o.techsmart_orders.createdAt,
              updatedAt: o.techsmart_orders.updatedAt,
            }
          : null,
        hasTechsmartProducts: products.some(
          (product) => Number(product.providerId) === 2,
        ),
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
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "Error fetching sales" });
  }
};

export const getAllSalesInvitados = async (req: Request, res: Response) => {
  try {
    const { page, pageSize, skip, take } = parsePaginationQuery(req.query);

    const [totalRows, rows] = await Promise.all([
      prismaPrincipal.link_pagos.count(),
      prismaPrincipal.link_pagos.findMany({
        skip,
        take,
        orderBy: { idLinkPago: "desc" },
      }),
    ]);

    const pagination = buildPaginationMeta(page, pageSize, totalRows);

    const data = rows.map((item) => {
      const normalized = bigIntToNumber(item);
      return {
        ...normalized,
        id: item.idLinkPago,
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
  } catch (error: any) {
    return res.status(500).json({
      ok: false,
      message: "Error interno del servidor",
      error: error.message,
    });
  }
};

// Convierte recursivamente BigInt a Number
function bigIntToNumber(value: any): any {
  if (typeof value === "bigint") {
    return Number(value);
  }

  // 👇 CLAVE #1: Date
  if (value instanceof Date) {
    return value;
  }

  // 👇 CLAVE #2: Prisma Decimal
  if (value instanceof Prisma.Decimal) {
    return value.toNumber(); // o toString()
  }

  if (Array.isArray(value)) {
    return value.map(bigIntToNumber);
  }

  if (value !== null && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [k, bigIntToNumber(v)]),
    );
  }

  return value;
}
