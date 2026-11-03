import imageKit from "./imagekit.service";
import { ensureRedisConnected } from "../infra/redis/redis.client";

export const PC_LEVELS = ["entrada", "intermedia", "profesional"] as const;
export type PcLevel = (typeof PC_LEVELS)[number];

/** Por carpeta de ImageKit, para que local/qa y prod no se pisen si comparten Redis. */
const versionsKey = () => `banners:versions:${bannerEnvFolder()}`;
const HYDRATE_EVERY_MS = 5 * 60_000;

const memory = new Map<string, string>();
const uploadedAt = new Map<string, number>();
let hydratedAt = 0;
let hydrated = false;
let hydrating: Promise<void> | null = null;

/** Misma regla que pcinbox-client (`imageKitEnv`): local y qa comparten la carpeta `local` de ImageKit. */
export function bannerEnvFolder(): "local" | "prod" {
  const env = process.env.NODE_ENV?.trim();
  return env === "local" || env === "qa" ? "local" : "prod";
}

export function principalFolder() {
  return `/${bannerEnvFolder()}/carrusel-principal`;
}

export function categoryFolder(categoryId: string) {
  return `/${bannerEnvFolder()}/banners_x_categoria/${categoryId}`;
}

export function pcLevelFolder() {
  return `/${bannerEnvFolder()}/niveles-pc-gamer`;
}

export const ARMA_TU_PC_NAME = "arma-tu-pc-gamer";
export const ARMA_TU_PC_FORMATS = { "image/gif": "gif", "image/png": "png" } as const;
export type ArmaTuPcExt = (typeof ARMA_TU_PC_FORMATS)[keyof typeof ARMA_TU_PC_FORMATS];

export function armaTuPcFolder() {
  return `/${bannerEnvFolder()}/arma-tu-pc`;
}

function armaTuPcExt(fileName: string): ArmaTuPcExt | null {
  const match = new RegExp(`^${ARMA_TU_PC_NAME}\\.(gif|png)$`).exec(fileName);
  return (match?.[1] as ArmaTuPcExt | undefined) ?? null;
}

export function isPcLevel(value: unknown): value is PcLevel {
  return typeof value === "string" && (PC_LEVELS as readonly string[]).includes(value);
}

export const bannerKey = {
  principal: (slot: number) => `principal:${slot}`,
  categoria: (categoryId: string) => `categoria:${categoryId}`,
  nivel: (level: PcLevel) => `nivel:${level}`,
  armaTuPc: "promo:armaTuPc",
  /** Formato del archivo publicado (gif o png); la tienda lo necesita para armar la URL. */
  armaTuPcExt: "promo:armaTuPc:ext",
};

export async function setBannerVersion(key: string, version: string) {
  memory.set(key, version);
  uploadedAt.set(key, Date.now());
  try {
    const redis = await ensureRedisConnected();
    if (redis) await redis.hset(versionsKey(), key, version);
  } catch (error) {
    console.error(
      `[banners] No se pudo guardar la versión en Redis: ${error instanceof Error ? error.message : error}`,
    );
  }
}

export function purgeBannerCache(url: string) {
  imageKit.purgeCache(url).catch((error: unknown) => {
    console.error(
      `[banners] No se pudo purgar la caché de ${url}: ${error instanceof Error ? error.message : error}`,
    );
  });
}

type ImageKitFile = { name?: string; filePath?: string; fileId?: string; type?: string };

function onlyFiles(files: unknown): { name: string; filePath: string; fileId: string }[] {
  return (files as ImageKitFile[])
    .filter((file) => file.type !== "folder" && file.name && file.fileId)
    .map((file) => ({ name: file.name!, filePath: file.filePath ?? "", fileId: file.fileId! }));
}

async function listFolder(folder: string) {
  return onlyFiles(await imageKit.listFiles({ path: folder }));
}

/** `path` de listFiles no entra a subcarpetas; la búsqueda por ruta sí. */
async function listTree(folder: string) {
  return onlyFiles(
    await imageKit.listFiles({ searchQuery: `path: "${folder}/"`, limit: 1000 } as Parameters<
      typeof imageKit.listFiles
    >[0]),
  );
}

/**
 * ImageKit es la fuente de verdad: si un archivo se cambió fuera de este servidor
 * (código anterior, otra instancia o a mano), su fileId real reemplaza al guardado.
 */
async function hydrateFromImageKit() {
  const startedAt = Date.now();
  const categoryRoot = `/${bannerEnvFolder()}/banners_x_categoria`;
  const [principal, levels, categories, armaTuPc] = await Promise.all([
    listFolder(principalFolder()),
    listFolder(pcLevelFolder()),
    listTree(categoryRoot),
    listFolder(armaTuPcFolder()),
  ]);

  const found: [string, string][] = [];

  for (const file of principal) {
    const slot = /^banner_prin_0(\d)\.png$/.exec(file.name)?.[1];
    if (slot) found.push([bannerKey.principal(Number(slot)), file.fileId]);
  }

  for (const file of levels) {
    const level = file.name.replace(/\.png$/, "");
    if (isPcLevel(level)) found.push([bannerKey.nivel(level), file.fileId]);
  }

  for (const file of categories) {
    const category = file.filePath.slice(categoryRoot.length + 1).split("/")[0];
    if (category && file.filePath.split("/").length === categoryRoot.split("/").length + 2) {
      found.push([bannerKey.categoria(category), file.fileId]);
    }
  }

  const promo = armaTuPc.find((file) => armaTuPcExt(file.name));
  if (promo) {
    found.push([bannerKey.armaTuPc, promo.fileId], [bannerKey.armaTuPcExt, armaTuPcExt(promo.name)!]);
  }

  const changed = found.filter(
    ([key, version]) => memory.get(key) !== version && (uploadedAt.get(key) ?? 0) < startedAt,
  );
  changed.forEach(([key, version]) => memory.set(key, version));
  if (!changed.length) return;

  try {
    const redis = await ensureRedisConnected();
    if (redis) await redis.hset(versionsKey(), Object.fromEntries(changed));
  } catch (error) {
    console.error(
      `[banners] No se pudieron guardar en Redis las versiones de ImageKit: ${error instanceof Error ? error.message : error}`,
    );
  }
}

/** La primera vez espera a ImageKit; después lo vuelve a leer en segundo plano cada 5 minutos. */
async function ensureHydrated() {
  if (Date.now() - hydratedAt < HYDRATE_EVERY_MS) return;
  if (!hydrating) {
    hydratedAt = Date.now();
    hydrating = hydrateFromImageKit()
      .then(() => {
        hydrated = true;
      })
      .catch((error: unknown) => {
        console.error(
          `[banners] No se pudieron leer las versiones de ImageKit: ${error instanceof Error ? error.message : error}`,
        );
      })
      .finally(() => {
        hydrating = null;
      });
  }
  if (!hydrated) await hydrating;
}

export async function getBannerVersions(): Promise<Record<string, string>> {
  try {
    const redis = await ensureRedisConnected();
    if (redis) {
      const stored = await redis.hgetall(versionsKey());
      for (const [key, version] of Object.entries(stored)) memory.set(key, version);
    }
  } catch (error) {
    console.error(
      `[banners] No se pudieron leer las versiones de Redis: ${error instanceof Error ? error.message : error}`,
    );
  }
  await ensureHydrated();
  return Object.fromEntries(memory);
}
