import { Request, Response } from "express";
import { prismaInventario } from "../db/prismaInventario";
import { prismaPrincipal } from "../db/prismaPrincipal";

import { processFrontEndData } from "./../services/webhook";

export const newCategori = async (req: Request, res: Response) => {
  try {
    const { name, description } = req.body;

    const isCategoriExist = await prismaInventario.categori.findFirst({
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

    const createCategori = await prismaInventario.categori.create({
      data: {
        name: name,
        description: description,
      },
    });

    const allCategori = await prismaInventario.categori.findMany();

    return res.status(200).json({
      ok: true,
      message: "Categoría registrada correctamente",
      data: {
        newCategori: {
          name: name,
          description: description,
          idCategori: Number(createCategori.idCategori),
        },
        data: allCategori.map((ca: any) => ({
          ...ca,
          idCategori: Number(ca.idCategori),
        })),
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

export const getAllCategoriPrincipal = async (req: Request, res: Response) => {
  try {
    const recordCategori = await prismaPrincipal.categories.findMany();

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
  } catch (error: any) {
    return res.status(500).json({
      ok: false,
      message: "Error interno del servidor",
      error: error.message,
    });
  }
};
