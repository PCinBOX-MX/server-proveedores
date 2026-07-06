"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getAllCategori = exports.newCategori = void 0;
const prismaClient_1 = require("../db/prismaClient");
const newCategori = async (req, res) => {
    try {
        const { name } = req.body;
        const isCategoriExist = await prismaClient_1.prisma.categories.findFirst({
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
        const createCategori = await prismaClient_1.prisma.categories.create({
            data: {
                name,
            },
        });
        const allCategori = await prismaClient_1.prisma.categories.findMany();
        return res.status(200).json({
            ok: true,
            message: "Categoría registrada correctamente",
            data: {
                newCategori: {
                    name,
                    idCategorie: Number(createCategori.idCategorie),
                },
                data: allCategori.map((ca) => ({
                    ...ca,
                    idCategorie: Number(ca.idCategorie),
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
const getAllCategori = async (req, res) => {
    try {
        const recordCategori = await prismaClient_1.prisma.categories.findMany();
        return res.status(200).json({
            ok: true,
            message: "OK!",
            data: {
                data: recordCategori.map((categori) => ({
                    ...categori,
                    idCategorie: Number(categori.idCategorie),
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
exports.getAllCategori = getAllCategori;
//# sourceMappingURL=categori.controller.js.map