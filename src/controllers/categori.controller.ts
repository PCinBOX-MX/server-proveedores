import { Request, Response } from "express";
import { prisma } from "../db/prismaClient";
import {
  CACHE_KEYS,
  getSharedCatalogJson,
  invalidateCatalogCache,
} from "../services/catalog-cache.service";

export const newCategori = async (req: Request, res: Response) => {
  try {
    const { name } = req.body;

    const isCategoriExist = await prisma.categories.findFirst({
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

    const createCategori = await prisma.categories.create({
      data: {
        name,
      },
    });

    void invalidateCatalogCache();

    const allCategori = await prisma.categories.findMany();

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
  } catch (error: any) {
    return res.status(500).json({
      ok: false,
      message: "Error interno del servidor",
      error: error.message,
    });
  }
};

export const getAllCategori = async (req: Request, res: Response) => {
  try {
    const payload = await getSharedCatalogJson(CACHE_KEYS.categories, async () => {
      const recordCategori = await prisma.categories.findMany();
      return {
        ok: true as const,
        message: "OK!",
        data: {
          data: recordCategori.map((categori) => ({
            ...categori,
            idCategorie: Number(categori.idCategorie),
          })),
        },
      };
    });

    return res.status(200).json(payload);
  } catch (error: any) {
    return res.status(500).json({
      ok: false,
      message: "Error interno del servidor",
      error: error.message,
    });
  }
};
