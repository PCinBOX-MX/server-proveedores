import { Request, Response } from "express";
import { prismaInventario } from "../db/prismaInventario";
import { prismaPrincipal } from "../db/prismaPrincipal";
import { processFrontEndData } from "./../services/webhook";

export const newMarca = async (req: Request, res: Response) => {
  try {
    const { name, description } = req.body;

    const isMarcaExist = await prismaInventario.marca.findFirst({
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

    const createMarca = await prismaInventario.marca.create({
      data: {
        name: name,
        description: description,
      },
    });

    const allMarca = await prismaInventario.marca.findMany();

    return res.status(200).json({
      ok: true,
      message: "Categoría registrada correctamente",
      data: {
        newMarca: {
          name: name,
          description: description,
          idMarca: Number(createMarca.idMarca),
        },
        data: allMarca.map((ma: any) => ({
          ...ma,
          idCategori: Number(ma.idMarca),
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

export const getAllMarcaPrincipal = async (req: Request, res: Response) => {
  try {
    const recordMarca = await prismaPrincipal.marca.findMany();

    return res.status(200).json({
      ok: true,
      message: "OK!",
      data: {
        data: recordMarca.map((item) => ({
          ...item,

          idMarca: Number(item.idMarca),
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
