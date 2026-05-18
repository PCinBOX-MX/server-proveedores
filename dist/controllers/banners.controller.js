"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.updateBanners = void 0;
const dotenv_1 = __importDefault(require("dotenv"));
const webhook_1 = require("./../services/webhook");
const imagekit_service_1 = __importDefault(require("../services/imagekit.service"));
dotenv_1.default.config({ path: ".env.prod" });
const updateBanners = async (req, res) => {
    try {
        const files = req.files;
        const { slots } = req.body;
        if (!files || files.length === 0) {
            return res.status(400).json({
                ok: false,
                message: "No se recibieron imágenes",
            });
        }
        const folder = `/${process.env.NODE_ENV === "local" ? "local" : "prod"}/carrusel-principal`;
        // 1. UNA sola consulta
        const existingFiles = await imagekit_service_1.default.listFiles({ path: folder });
        const existingMap = new Map(existingFiles.map((f) => [f.name, f]));
        const updatedUrls = [];
        const slotArray = Array.isArray(slots)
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
                await imagekit_service_1.default.deleteFile(existing.fileId);
            }
            // 3. upload nuevo
            const uploadedImage = await imagekit_service_1.default.upload({
                file: file.buffer,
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
        (0, webhook_1.processFrontEndData)(updatedUrls, "updateBanners");
        return res.status(200).json({
            ok: true,
            message: "Banners actualizados",
            data: updatedUrls,
        });
    }
    catch (error) {
        return res.status(500).json({
            ok: false,
            message: "Error interno",
            error: error.message,
        });
    }
};
exports.updateBanners = updateBanners;
//# sourceMappingURL=banners.controller.js.map