import imageKit from "../services/imagekit.service";

export const MAX_PRODUCT_IMAGES = 5;

export function parseMaybeJson<T>(value: unknown, fallback: T): T {
  if (value == null || value === "") return fallback;
  if (typeof value === "string") {
    try {
      return JSON.parse(value) as T;
    } catch {
      return fallback;
    }
  }
  return value as T;
}

export function productImagesFolder(
  providerId: number | string | bigint,
  productId: number | string | bigint,
) {
  const envFolder = process.env.NODE_ENV === "local" ? "local" : "prod";
  return `/${envFolder}/proveedores/${providerId}/productos/${productId}`;
}

export function normalizeKeptImageUrls(imageUrl: unknown): string[] {
  return parseMaybeJson<unknown[]>(imageUrl, [])
    .filter(
      (url): url is string =>
        typeof url === "string" &&
        url.length > 0 &&
        !url.startsWith("blob:"),
    )
    .slice(0, MAX_PRODUCT_IMAGES);
}

export function shouldUpdateProductImages(
  imageUrl: unknown,
  filesLength: number,
): boolean {
  return imageUrl !== undefined || filesLength > 0;
}

export async function uploadProductImageFiles(
  files: Express.Multer.File[],
  providerId: number | string | bigint,
  productId: number | string | bigint,
): Promise<string[]> {
  if (!files.length) return [];

  const folder = productImagesFolder(providerId, productId);
  const results = await Promise.all(
    files.map((file) =>
      imageKit.upload({
        file: file.buffer,
        fileName: file.originalname,
        folder,
      }),
    ),
  );
  return results.map((img) => img.url);
}

/**
 * Resuelve el nuevo image_url al editar.
 * Devuelve `undefined` si no hubo cambios de imágenes (no sobreescribir).
 */
export async function resolveEditedProductImages(params: {
  imageUrl: unknown;
  files: Express.Multer.File[];
  providerId: number | string | bigint;
  productId: number | string | bigint;
}): Promise<string[] | undefined> {
  const { imageUrl, files, providerId, productId } = params;
  if (!shouldUpdateProductImages(imageUrl, files.length)) {
    return undefined;
  }

  const keptUrls = normalizeKeptImageUrls(imageUrl);
  const remainingSlots = Math.max(0, MAX_PRODUCT_IMAGES - keptUrls.length);
  const uploadedUrls = await uploadProductImageFiles(
    files.slice(0, remainingSlots),
    providerId,
    productId,
  );

  return [...keptUrls, ...uploadedUrls].slice(0, MAX_PRODUCT_IMAGES);
}
