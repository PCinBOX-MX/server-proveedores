"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.newMarca = void 0;
const prismaInventario_1 = require("../db/prismaInventario");
const newMarca = async (req, res) => {
    try {
        const { name, description } = req.body;
        const isMarcaExist = await prismaInventario_1.prismaInventario.marca.findFirst({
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
        const createMarca = await prismaInventario_1.prismaInventario.marca.create({
            data: {
                name: name,
                description: description,
            },
        });
        const allMarca = await prismaInventario_1.prismaInventario.marca.findMany();
        return res.status(200).json({
            ok: true,
            message: "Categoría registrada correctamente",
            data: {
                newMarca: {
                    name: name,
                    description: description,
                    idMarca: Number(createMarca.idMarca),
                },
                data: allMarca.map((ma) => ({
                    ...ma,
                    idCategori: Number(ma.idMarca),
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
//# sourceMappingURL=marca.controller.js.map