"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getAllSalesInvitados = exports.getAllSales = void 0;
const prismaPrincipal_1 = require("./../db/prismaPrincipal");
const sales_query_1 = require("./../db/querys/sales.query");
const getAllSales = async (req, res) => {
    try {
        const { page } = req.query;
        const sales = await prismaPrincipal_1.prismaPrincipal.$queryRawUnsafe((0, sales_query_1.querySales)(Number(page)));
        const totalSales = await prismaPrincipal_1.prismaPrincipal?.order?.count();
        return res.status(200).json({
            ok: true,
            message: "OK!",
            data: {
                totalSales: totalSales,
                data: sales.map((item) => ({
                    ...item,
                    idUser: Number(item.idUser),
                    idOrder: Number(item.idOrder),
                    idShipment: Number(item.idShipment),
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
//# sourceMappingURL=sales.controller.js.map