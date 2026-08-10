"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.MAX_PRODUCT_IMAGES = void 0;
exports.parseMaybeJson = parseMaybeJson;
exports.productImagesFolder = productImagesFolder;
exports.normalizeKeptImageUrls = normalizeKeptImageUrls;
exports.shouldUpdateProductImages = shouldUpdateProductImages;
exports.uploadProductImageFiles = uploadProductImageFiles;
exports.resolveEditedProductImages = resolveEditedProductImages;
const imagekit_service_1 = __importDefault(require("../services/imagekit.service"));
exports.MAX_PRODUCT_IMAGES = 5;
function parseMaybeJson(value, fallback) {
    if (value == null || value === "")
        return fallback;
    if (typeof value === "string") {
        try {
            return JSON.parse(value);
        }
        catch {
            return fallback;
        }
    }
    return value;
}
function productImagesFolder(providerId, productId) {
    const envFolder = process.env.NODE_ENV === "local" ? "local" : "prod";
    return `/${envFolder}/proveedores/${providerId}/productos/${productId}`;
}
function normalizeKeptImageUrls(imageUrl) {
    return parseMaybeJson(imageUrl, [])
        .filter((url) => typeof url === "string" &&
        url.length > 0 &&
        !url.startsWith("blob:"))
        .slice(0, exports.MAX_PRODUCT_IMAGES);
}
function shouldUpdateProductImages(imageUrl, filesLength) {
    return imageUrl !== undefined || filesLength > 0;
}
async function uploadProductImageFiles(files, providerId, productId) {
    if (!files.length)
        return [];
    const folder = productImagesFolder(providerId, productId);
    const results = await Promise.all(files.map((file) => imagekit_service_1.default.upload({
        file: file.buffer,
        fileName: file.originalname,
        folder,
    })));
    return results.map((img) => img.url);
}
/**
 * Resuelve el nuevo image_url al editar.
 * Devuelve `undefined` si no hubo cambios de imágenes (no sobreescribir).
 */
async function resolveEditedProductImages(params) {
    const { imageUrl, files, providerId, productId } = params;
    if (!shouldUpdateProductImages(imageUrl, files.length)) {
        return undefined;
    }
    const keptUrls = normalizeKeptImageUrls(imageUrl);
    const remainingSlots = Math.max(0, exports.MAX_PRODUCT_IMAGES - keptUrls.length);
    const uploadedUrls = await uploadProductImageFiles(files.slice(0, remainingSlots), providerId, productId);
    return [...keptUrls, ...uploadedUrls].slice(0, exports.MAX_PRODUCT_IMAGES);
}
//# sourceMappingURL=product-images.util.js.map