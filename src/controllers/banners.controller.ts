import { Request, Response } from "express";
import dotenv from "dotenv";
import { processFrontEndData } from "./../services/webhook";
import imageKit from "../services/imagekit.service";

dotenv.config({ path: ".env.prod" });
export const updateBanners = async (req: Request, res: Response) => {
  try {
    const files = req.files as Express.Multer.File[];
    const { slots } = req.body;

    if (!files || files.length === 0) {
      return res.status(400).json({
        ok: false,
        message: "No se recibieron imágenes",
      });
    }

    const folder = `/${process.env.NODE_ENV === "local" ? "local" : "prod"}/carrusel-principal`;

    // 1. UNA sola consulta
    const existingFiles = await imageKit.listFiles({ path: folder });

    const existingMap = new Map(
      (existingFiles as any[]).map((f) => [f.name, f]),
    );

    const updatedUrls: { id: string; url: string; slot: any }[] = [];

    const slotArray: number[] = Array.isArray(slots)
      ? slots.map(Number)
      : [Number(slots)];

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const slot = slotArray[i];

      const bannerId = `banner_prin_0${slot}`;
      const fileName = `${bannerId}.png`;

      // 2. delete si existe
      const existing = existingMap.get(fileName);

      if (existing) {
        await imageKit.deleteFile(existing.fileId);
      }

      // 3. upload nuevo
      const uploadedImage = await imageKit.upload({
        file: file!.buffer,
        fileName,
        folder,
        useUniqueFileName: false,
      });

      updatedUrls.push({
        id: bannerId + ".png",
        slot: slot,
        url: `${uploadedImage.url}?v=${uploadedImage.fileId}`,
      });
    }

    processFrontEndData(updatedUrls, "updateBanners");

    return res.status(200).json({
      ok: true,
      message: "Banners actualizados",
      data: updatedUrls,
    });
  } catch (error: any) {
    return res.status(500).json({
      ok: false,
      message: "Error interno",
      error: error.message,
    });
  }
};
