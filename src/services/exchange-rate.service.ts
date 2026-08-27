import axios from "axios";
import { cacheGetJson, cacheSetJson } from "../infra/redis/cache.util";

/** Página embebida en https://www.bbva.mx/personas/informacion-financiera-al-dia.html */
const BBVA_DIVISAS_URL =
  "https://divisas.terraempresas.com.mx/divisasbbva/default.aspx";

/** Margen adicional sobre la Venta BBVA del dólar (USD→MXN). */
const BBVA_RATE_SURCHARGE = 0.2;

const CACHE_TTL_MS = 60 * 60 * 1000;
const REDIS_KEY = "fx:usd-mxn";
const REDIS_TTL_SEC = 3600;

let cachedRate: { value: number; fetchedAt: number } | null = null;

function parseBbvaUsdVenta(html: string): number {
  const normalized = String(html)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

  const start = normalized.search(/Dolar\s*\(USA\)/i);
  if (start < 0) {
    throw new Error("No se encontró Dólar (USA) en BBVA");
  }

  const euro = normalized.indexOf("Euro", start);
  const block = normalized.slice(start, euro > start ? euro : start + 1000);

  const ventaMatch = block.match(/Venta[\s\S]*?([0-9]+(?:\.[0-9]+)?)/i);
  if (!ventaMatch) {
    throw new Error("No se encontró Venta del dólar en BBVA");
  }

  const venta = Number(ventaMatch[1]);
  if (!Number.isFinite(venta) || venta <= 0) {
    throw new Error(`Venta BBVA inválida: ${ventaMatch[1]}`);
  }

  return venta;
}

async function fetchBbvaUsdVentaRate(): Promise<number> {
  const resp = await axios.get<string>(BBVA_DIVISAS_URL, {
    headers: {
      "User-Agent": "Mozilla/5.0",
      Accept: "text/html",
    },
    timeout: 15000,
    responseType: "text",
    transformResponse: [(data) => data],
  });

  const venta = parseBbvaUsdVenta(String(resp.data ?? ""));
  return Math.round((venta + BBVA_RATE_SURCHARGE) * 100) / 100;
}

function resolveFallbackRate(): number {
  const bbvaFallback = Number(process.env.BBVA_USD_MXN_FALLBACK || 0);
  if (bbvaFallback > 0) return bbvaFallback;

  // Compatibilidad con env previo.
  const banxicoFallback = Number(process.env.BANXICO_USD_MXN_FALLBACK || 0);
  if (banxicoFallback > 0) return banxicoFallback;

  return 0;
}

/**
 * Tipo de cambio USD→MXN: Venta BBVA + 0.20.
 * Fuente: iframe de información financiera BBVA.
 * Cache en memoria 1 h. Si falla, usa BBVA_USD_MXN_FALLBACK (o BANXICO_USD_MXN_FALLBACK).
 */
export async function getUsdToMxnRate(): Promise<number> {
  const redisCached = await cacheGetJson<{ value: number; fetchedAt: number }>(
    REDIS_KEY,
  );
  if (redisCached && Date.now() - redisCached.fetchedAt < CACHE_TTL_MS) {
    cachedRate = redisCached;
    return redisCached.value;
  }

  if (cachedRate && Date.now() - cachedRate.fetchedAt < CACHE_TTL_MS) {
    return cachedRate.value;
  }

  try {
    const rate = await fetchBbvaUsdVentaRate();
    cachedRate = { value: rate, fetchedAt: Date.now() };
    void cacheSetJson(REDIS_KEY, cachedRate, REDIS_TTL_SEC);
    console.log(`[exchange-rate] BBVA Venta + ${BBVA_RATE_SURCHARGE} = ${rate}`);
    return rate;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.warn(`[exchange-rate] BBVA no disponible: ${message}`);

    const fallback = resolveFallbackRate();
    if (fallback > 0) {
      console.warn(`[exchange-rate] Usando fallback USD/MXN=${fallback}`);
      return fallback;
    }

    return 0;
  }
}
