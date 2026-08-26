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

function isImageKitUrl(url: string): boolean {
  const endpoint = process.env.IMAGEKIT_URLENDPOINT?.trim();
  return url.includes("ik.imagekit.io") || Boolean(endpoint && url.includes(endpoint));
}

function fileNameFromUrl(url: string, index: number): string {
  const base = url.split("/").pop()?.split("?")[0]?.trim();
  if (base && base.includes(".")) return base;
  return `import-${Date.now()}-${index}.jpg`;
}

export async function uploadProductImageFromUrls(
  urls: string[],
  providerId: number | string | bigint,
  productId: number | string | bigint,
): Promise<string[]> {
  if (!urls.length) return [];

  const folder = productImagesFolder(providerId, productId);
  const imported: string[] = [];

  for (let i = 0; i < urls.length && imported.length < MAX_PRODUCT_IMAGES; i++) {
    const url = String(urls[i] ?? "").trim();
    if (!url) continue;

    if (isImageKitUrl(url)) {
      imported.push(url);
      continue;
    }

    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(20_000) });
      if (!res.ok) continue;
      const buffer = Buffer.from(await res.arrayBuffer());
      const contentType = res.headers.get("content-type") || "";
      if (!contentType.startsWith("image/") && !contentType.startsWith("video/")) {
        continue;
      }
      const uploaded = await imageKit.upload({
        file: buffer,
        fileName: fileNameFromUrl(url, i),
        folder,
      });
      imported.push(uploaded.url);
    } catch {
      // omitir URL inválida; el alta fallará si no queda ninguna imagen
    }
  }

  return imported.slice(0, MAX_PRODUCT_IMAGES);
}

export async function resolveProductImagesForAlta(params: {
  files?: Express.Multer.File[];
  imageUrlsBody: unknown;
  providerId: number | string | bigint;
  productId: number | string | bigint;
}): Promise<string[]> {
  const { files, imageUrlsBody, providerId, productId } = params;
  const remoteUrls = normalizeKeptImageUrls(parseMaybeJson(imageUrlsBody, []));
  const fileList = files ?? [];

  if (!fileList.length && !remoteUrls.length) {
    throw new Error("NO_IMAGES");
  }

  const fromFiles = fileList.length
    ? await uploadProductImageFiles(fileList, providerId, productId)
    : [];
  const slotsLeft = Math.max(0, MAX_PRODUCT_IMAGES - fromFiles.length);
  const fromRemote =
    slotsLeft > 0 && remoteUrls.length
      ? await uploadProductImageFromUrls(
          remoteUrls.slice(0, slotsLeft),
          providerId,
          productId,
        )
      : [];

  const combined = [...fromFiles, ...fromRemote].slice(0, MAX_PRODUCT_IMAGES);
  if (!combined.length) {
    throw new Error("NO_IMAGES_IMPORTED");
  }
  return combined;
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
