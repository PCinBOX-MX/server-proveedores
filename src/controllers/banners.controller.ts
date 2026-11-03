import { Request, Response } from "express";
import imageKit from "../services/imagekit.service";
import {
  ARMA_TU_PC_FORMATS,
  ARMA_TU_PC_NAME,
  armaTuPcFolder,
  bannerKey,
  categoryFolder,
  getBannerVersions,
  isPcLevel,
  pcLevelFolder,
  principalFolder,
  purgeBannerCache,
  setBannerVersion,
} from "../services/banners.service";

export const getBannersVersions = async (_req: Request, res: Response) => {
  try {
    const data = await getBannerVersions();
    res.setHeader("Cache-Control", "no-store");
    return res.status(200).json({ ok: true, data });
  } catch (error: any) {
    return res.status(500).json({
      ok: false,
      message: "Error interno",
      error: error.message,
    });
  }
};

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

    const folder = principalFolder();

    // 1. UNA sola consulta
    const existingFiles = await imageKit.listFiles({ path: folder });

    const existingMap = new Map(
      (existingFiles as any[]).map((f) => [f.name, f]),
    );

    const updatedUrls: { id: string; url: string; slot: any }[] = [];

    const slotArray: number[] = Array.isArray(slots)
      ? slots.map(Number)
      : [Number(slots)];

    if (
      slotArray.length !== files.length ||
      slotArray.some((slot) => !Number.isInteger(slot) || slot < 1 || slot > 5)
    ) {
      return res.status(400).json({
        ok: false,
        message: "Posiciones de banner inválidas",
      });
    }

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const slot = slotArray[i]!;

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

      await setBannerVersion(bannerKey.principal(slot), uploadedImage.fileId);
      purgeBannerCache(uploadedImage.url);

      updatedUrls.push({
        id: bannerId + ".png",
        slot: slot,
        url: `${uploadedImage.url}?v=${uploadedImage.fileId}`,
      });
    }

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

export const updateCategoryBanner = async (req: Request, res: Response) => {
  try {
    const file = req.file as Express.Multer.File;
    const { categoryId } = req.body;

    if (!file) {
      return res.status(400).json({
        ok: false,
        message: "No se recibio la imagen",
      });
    }

    if (!categoryId) {
      return res.status(400).json({
        ok: false,
        message: "No se recibiio la categoria",
      });
    }

    const safeCategoryId = categoryId.trim().replace(/\s+/g, "_");

    const folder = categoryFolder(safeCategoryId);

    const existingFiles = await imageKit.listFiles({
      searchQuery: `path="${folder}/"`,
    });

    const existingFile = existingFiles[0];

    if (!existingFile) {
      return res.status(400).json({
        ok: false,
        message: `Ruta no existe de la categoria ${categoryId}`,
      });
    }

    const nameBanner = existingFile.name;

    await imageKit.deleteFile((existingFile as any).fileId);

    const uploadBanner = await imageKit.upload({
      file: file.buffer,
      fileName: nameBanner,
      folder,
      useUniqueFileName: false,
    });

    await setBannerVersion(bannerKey.categoria(safeCategoryId), uploadBanner.fileId);
    purgeBannerCache(uploadBanner.url);

    return res.status(200).json({
      ok: true,
      message: "Banner de categoría actualizado",
      data: {
        categoryId,
        url: `${uploadBanner.url}?v=${uploadBanner.fileId}`,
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

export const updatePcLevelBanner = async (req: Request, res: Response) => {
  try {
    const file = req.file as Express.Multer.File;
    const { nivel } = req.body;

    if (!file) {
      return res.status(400).json({
        ok: false,
        message: "No se recibió la imagen",
      });
    }

    if (file.mimetype !== "image/png") {
      return res.status(400).json({
        ok: false,
        message: "La imagen debe ser PNG",
      });
    }

    if (!isPcLevel(nivel)) {
      return res.status(400).json({
        ok: false,
        message: "Nivel inválido: usa entrada, intermedia o profesional",
      });
    }

    const folder = pcLevelFolder();
    const fileName = `${nivel}.png`;

    const existingFiles = (await imageKit.listFiles({ path: folder })) as any[];
    const existing = existingFiles.find((f) => f.name === fileName);
    if (existing) {
      await imageKit.deleteFile(existing.fileId);
    }

    const uploaded = await imageKit.upload({
      file: file.buffer,
      fileName,
      folder,
      useUniqueFileName: false,
    });

    await setBannerVersion(bannerKey.nivel(nivel), uploaded.fileId);
    purgeBannerCache(uploaded.url);

    return res.status(200).json({
      ok: true,
      message: "Banner del nivel actualizado",
      data: {
        nivel,
        url: `${uploaded.url}?v=${uploaded.fileId}`,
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

export const updateArmaTuPcBanner = async (req: Request, res: Response) => {
  try {
    const file = req.file as Express.Multer.File;

    if (!file) {
      return res.status(400).json({
        ok: false,
        message: "No se recibió la imagen",
      });
    }

    const ext = ARMA_TU_PC_FORMATS[file.mimetype as keyof typeof ARMA_TU_PC_FORMATS];
    if (!ext) {
      return res.status(400).json({
        ok: false,
        message: "La imagen debe ser GIF o PNG",
      });
    }

    const folder = armaTuPcFolder();
    const fileName = `${ARMA_TU_PC_NAME}.${ext}`;

    const existingFiles = (await imageKit.listFiles({ path: folder })) as any[];
    const previous = existingFiles.filter((f) =>
      Object.values(ARMA_TU_PC_FORMATS).some((format) => f.name === `${ARMA_TU_PC_NAME}.${format}`),
    );
    await Promise.all(previous.map((f) => imageKit.deleteFile(f.fileId)));

    const uploaded = await imageKit.upload({
      file: file.buffer,
      fileName,
      folder,
      useUniqueFileName: false,
    });

    await setBannerVersion(bannerKey.armaTuPcExt, ext);
    await setBannerVersion(bannerKey.armaTuPc, uploaded.fileId);
    purgeBannerCache(uploaded.url);

    return res.status(200).json({
      ok: true,
      message: "Banner de Arma tu PC Gamer actualizado",
      data: {
        ext,
        url: `${uploaded.url}?v=${uploaded.fileId}`,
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
