import { Request, Response } from "express";
import { prisma } from "../db/prismaClient";
import {
  CACHE_KEYS,
  getSharedCatalogJson,
  invalidateCatalogCache,
} from "../services/catalog-cache.service";

export const newMarca = async (req: Request, res: Response) => {
  try {
    const { name, description } = req.body;

    const isMarcaExist = await prisma.marca.findFirst({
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

    const createMarca = await prisma.marca.create({
      data: {
        name,
        description,
      },
    });

    void invalidateCatalogCache();

    const allMarca = await prisma.marca.findMany();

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
  } catch (error: any) {
    return res.status(500).json({
      ok: false,
      message: "Error interno del servidor",
      error: error.message,
    });
  }
};

export const getAllMarca = async (req: Request, res: Response) => {
  try {
    const payload = await getSharedCatalogJson(CACHE_KEYS.marcas, async () => {
      const recordMarca = await prisma.marca.findMany();
      return {
        ok: true as const,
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
  } catch (error: any) {
    return res.status(500).json({
      ok: false,
      message: "Error interno del servidor",
      error: error.message,
    });
  }
};
