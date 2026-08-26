"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getAllMarca = exports.newMarca = void 0;
const prismaClient_1 = require("../db/prismaClient");
const catalog_cache_service_1 = require("../services/catalog-cache.service");
const newMarca = async (req, res) => {
    try {
        const { name, description } = req.body;
        const isMarcaExist = await prismaClient_1.prisma.marca.findFirst({
            where: {
                name: {
                    contains: name,
                },
            },
        });
        if (isMarcaExist) {
            return res.status(400).json({
                ok: false,
                message: `Ya existe una marca con el nombre de ${name}`,
            });
        }
        const createMarca = await prismaClient_1.prisma.marca.create({
            data: {
                name,
                description,
            },
        });
        void (0, catalog_cache_service_1.invalidateCatalogCache)();
        const allMarca = await prismaClient_1.prisma.marca.findMany();
        return res.status(200).json({
            ok: true,
            message: "Marca registrada correctamente",
            data: {
                newMarca: {
                    name,
                    description,
                    idMarca: Number(createMarca.idMarca),
                },
                data: allMarca.map((ma) => ({
                    ...ma,
                    idMarca: Number(ma.idMarca),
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
exports.newMarca = newMarca;
const getAllMarca = async (req, res) => {
    try {
        const payload = await (0, catalog_cache_service_1.getCachedJson)(catalog_cache_service_1.CACHE_KEYS.marcas, async () => {
            const recordMarca = await prismaClient_1.prisma.marca.findMany();
            return {
                ok: true,
                message: "OK!",
                data: {
                    data: recordMarca.map((item) => ({
                        ...item,
                        idMarca: Number(item.idMarca),
                    })),
                },
            };
        });
        return res.status(200).json(payload);
    }
    catch (error) {
        return res.status(500).json({
            ok: false,
            message: "Error interno del servidor",
            error: error.message,
        });
    }
};
exports.getAllMarca = getAllMarca;
//# sourceMappingURL=marca.controller.js.map