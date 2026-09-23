/**
 * Garantía de catálogo (registro / edición proveedores).
 * Modes: months | none | service_center
 */

const PROVIDER_PCINBOX = 1;
const PROVIDER_TECHSMART = 2;

export type ResolvedCatalogWarranty = {
  warrantyMode: string | null;
  warrantyMonths: number | null;
};

export function resolveCatalogWarrantyFromBody(params: {
  providerId: number;
  isPC: boolean;
  warrantyMode?: unknown;
  warrantyMonths?: unknown;
  warrantyUnit?: unknown;
}): ResolvedCatalogWarranty {
  const { providerId, isPC } = params;

  if (providerId === PROVIDER_TECHSMART) {
    return { warrantyMode: "months", warrantyMonths: 12 };
  }
  if (providerId === PROVIDER_PCINBOX && isPC) {
    return { warrantyMode: "months", warrantyMonths: 12 };
  }

  const modeRaw = String(params.warrantyMode || "")
    .trim()
    .toLowerCase();
  if (modeRaw === "none" || modeRaw === "no_aplica") {
    return { warrantyMode: "none", warrantyMonths: null };
  }
  if (
    modeRaw === "service_center" ||
    modeRaw === "centro" ||
    modeRaw === "centro_servicio"
  ) {
    return { warrantyMode: "service_center", warrantyMonths: null };
  }

  const unit = String(params.warrantyUnit || modeRaw || "months")
    .trim()
    .toLowerCase();
  let n = Number(params.warrantyMonths);
  if (!Number.isFinite(n) || n <= 0) {
    // DicoTech / componentes PCinBOX: permitir null si aún no eligieron
    // (la UI valida; aquí no bloqueamos reactivaciones legacy).
    return { warrantyMode: null, warrantyMonths: null };
  }
  n = Math.round(n);
  if (unit === "years" || unit === "year" || unit === "años" || unit === "anos") {
    n = n * 12;
  }
  if (n > 1200) n = 1200;
  return { warrantyMode: "months", warrantyMonths: n };
}
