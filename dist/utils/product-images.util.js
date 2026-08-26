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
exports.uploadProductImageFromUrls = uploadProductImageFromUrls;
exports.resolveProductImagesForAlta = resolveProductImagesForAlta;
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
function isImageKitUrl(url) {
    const endpoint = process.env.IMAGEKIT_URLENDPOINT?.trim();
    return url.includes("ik.imagekit.io") || Boolean(endpoint && url.includes(endpoint));
}
function fileNameFromUrl(url, index) {
    const base = url.split("/").pop()?.split("?")[0]?.trim();
    if (base && base.includes("."))
        return base;
    return `import-${Date.now()}-${index}.jpg`;
}
async function uploadProductImageFromUrls(urls, providerId, productId) {
    if (!urls.length)
        return [];
    const folder = productImagesFolder(providerId, productId);
    const imported = [];
    for (let i = 0; i < urls.length && imported.length < exports.MAX_PRODUCT_IMAGES; i++) {
        const url = String(urls[i] ?? "").trim();
        if (!url)
            continue;
        if (isImageKitUrl(url)) {
            imported.push(url);
            continue;
        }
        try {
            const res = await fetch(url, { signal: AbortSignal.timeout(20_000) });
            if (!res.ok)
                continue;
            const buffer = Buffer.from(await res.arrayBuffer());
            const contentType = res.headers.get("content-type") || "";
            if (!contentType.startsWith("image/") && !contentType.startsWith("video/")) {
                continue;
            }
            const uploaded = await imagekit_service_1.default.upload({
                file: buffer,
                fileName: fileNameFromUrl(url, i),
                folder,
            });
            imported.push(uploaded.url);
        }
        catch {
            // omitir URL inválida; el alta fallará si no queda ninguna imagen
        }
    }
    return imported.slice(0, exports.MAX_PRODUCT_IMAGES);
}
async function resolveProductImagesForAlta(params) {
    const { files, imageUrlsBody, providerId, productId } = params;
    const remoteUrls = normalizeKeptImageUrls(parseMaybeJson(imageUrlsBody, []));
    const fileList = files ?? [];
    if (!fileList.length && !remoteUrls.length) {
        throw new Error("NO_IMAGES");
    }
    const fromFiles = fileList.length
        ? await uploadProductImageFiles(fileList, providerId, productId)
        : [];
    const slotsLeft = Math.max(0, exports.MAX_PRODUCT_IMAGES - fromFiles.length);
    const fromRemote = slotsLeft > 0 && remoteUrls.length
        ? await uploadProductImageFromUrls(remoteUrls.slice(0, slotsLeft), providerId, productId)
        : [];
    const combined = [...fromFiles, ...fromRemote].slice(0, exports.MAX_PRODUCT_IMAGES);
    if (!combined.length) {
        throw new Error("NO_IMAGES_IMPORTED");
    }
    return combined;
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