"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getAllSales = void 0;
const prismaPrincipal_1 = require("./../db/prismaPrincipal");
const sales_query_1 = require("./../db/querys/sales.query");
const getAllSales = async (req, res) => {
    try {
        const sales = await prismaPrincipal_1.prismaPrincipal.$queryRawUnsafe((0, sales_query_1.querySales)());
        return res.status(200).json({
            ok: true,
            message: "OK!",
            data: {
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
//# sourceMappingURL=sales.controller.js.map