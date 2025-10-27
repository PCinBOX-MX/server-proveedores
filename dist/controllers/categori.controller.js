"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getAllCategoriPrincipal = exports.newCategori = void 0;
const prismaInventario_1 = require("../db/prismaInventario");
const prismaPrincipal_1 = require("../db/prismaPrincipal");
const newCategori = async (req, res) => {
    try {
        const { name, description } = req.body;
        const isCategoriExist = await prismaInventario_1.prismaInventario.categori.findFirst({
            where: {
                name: {
                    contains: name,
                },
            },
        });
        if (isCategoriExist) {
            return res.status(400).json({
                ok: false,
                message: `Ya existe una categoría con el nombre de ${name}`,
            });
        }
        const createCategori = await prismaInventario_1.prismaInventario.categori.create({
            data: {
                name: name,
                description: description,
            },
        });
        const allCategori = await prismaInventario_1.prismaInventario.categori.findMany();
        return res.status(200).json({
            ok: true,
            message: "Categoría registrada correctamente",
            data: {
                newCategori: {
                    name: name,
                    description: description,
                    idCategori: Number(createCategori.idCategori),
                },
                data: allCategori.map((ca) => ({
                    ...ca,
                    idCategori: Number(ca.idCategori),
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
exports.newCategori = newCategori;
const getAllCategoriPrincipal = async (req, res) => {
    try {
        const recordCategori = await prismaPrincipal_1.prismaPrincipal.categories.findMany();
        return res.status(200).json({
            ok: true,
            message: "OK!",
            data: {
                data: recordCategori.map((categori) => ({
                    ...categori,
                    idCategorie: Number(categori.idCategorie),
                    providerId: Number(categori.providerId),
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
exports.getAllCategoriPrincipal = getAllCategoriPrincipal;
//# sourceMappingURL=categori.controller.js.map