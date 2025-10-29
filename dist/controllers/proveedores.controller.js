"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.registerProveedor = exports.getProductsByProveedor = exports.getAllProveedores = void 0;
const prismaPrincipal_1 = require("./../db/prismaPrincipal");
const getAllProveedores = async (req, res) => {
    try {
        const recordProveedores = await prismaPrincipal_1.prismaPrincipal.providers.findMany();
        return res.status(200).json({
            ok: true,
            message: "OK!",
            data: {
                data: recordProveedores.length > 0
                    ? recordProveedores.map((pr) => ({
                        ...pr,
                        idProvider: Number(pr.idProvider),
                    }))
                    : [],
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
exports.getAllProveedores = getAllProveedores;
const getProductsByProveedor = async (req, res) => {
    try {
        const { idProveedor } = req.body;
        if (!idProveedor) {
            return res.status(400).json({
                ok: false,
                message: "Faltan el campo idProveedor en el body",
            });
        }
        //Consultar API del proveedor correspondiente en vez de la base de datos de PCInbox
        const recordProductsProveedor = await prismaPrincipal_1.prismaPrincipal.products.findMany({
            where: {
                providerId: Number(idProveedor),
                active: 1,
            },
        });
        return res.status(200).json({
            ok: true,
            message: "OK!",
            data: {
                data: recordProductsProveedor.map((product) => ({
                    ...product,
                    categoryId: Number(product.categoryId),
                    idProduct: Number(product.idProduct),
                    providerId: Number(product.providerId),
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
exports.getProductsByProveedor = getProductsByProveedor;
const registerProveedor = async (req, res) => {
    try {
        const { companyName, contactEmail, phone, address } = req.body;
        if (!companyName) {
            return res.status(400).json({
                ok: false,
                message: "Falta el campo companyName en el body",
            });
        }
        const slcProveedor = await prismaPrincipal_1.prismaPrincipal.providers.findFirst({
            where: {
                companyName: {
                    contains: companyName,
                },
            },
        });
        if (slcProveedor) {
            return res.status(400).json({
                ok: false,
                message: `Ya existe un nombre similar de ${slcProveedor.companyName} en el sistema`,
            });
        }
        await prismaPrincipal_1.prismaPrincipal.providers.create({
            data: {
                companyName,
                address,
                contactEmail,
                phone,
            },
        });
        const getProveedores = await prismaPrincipal_1.prismaPrincipal.providers.findMany();
        return res.status(200).json({
            ok: true,
            message: "Proveedor " + companyName + " registrado correctamente",
            data: {
                data: getProveedores.map((p) => ({
                    ...p,
                    idProvider: Number(p.idProvider),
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
exports.registerProveedor = registerProveedor;
//# sourceMappingURL=proveedores.controller.js.map