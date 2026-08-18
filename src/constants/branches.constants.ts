import { TECHSMART_PROVIDER_ID } from "./techsmart.constants";
import { DICOTECH_PROVIDER_ID } from "@pcinbox/core";

export { DICOTECH_PROVIDER_ID };

/** Sucursales TechSmart visibles y comprables. */
export const TECHSMART_BRANCH_NAMES = ["GDL", "CDMX"] as const;

/** Sucursales TechSmart no disponibles para compra. */
export const TECHSMART_DISABLED_BRANCH_NAMES = [] as const;

/** Ninguna sucursal TechSmart usa el webservice (stock y pedido son locales). */
export const TECHSMART_WEB_SERVICE_BRANCH_NAMES = [] as const;

export function normalizeBranchName(name?: string | null): string {
  return String(name || "").trim().toUpperCase();
}

export function isTechSmartBranchDisabled(
  branchName?: string | null,
): boolean {
  return (TECHSMART_DISABLED_BRANCH_NAMES as readonly string[]).includes(
    normalizeBranchName(branchName),
  );
}

export function usesTechSmartWebService(
  branchName?: string | null,
): boolean {
  return (TECHSMART_WEB_SERVICE_BRANCH_NAMES as readonly string[]).includes(
    normalizeBranchName(branchName),
  );
}

export const DICOTECH_BRANCH_NAMES_BY_ENV: Record<"local" | "prod", string[]> =
  {
    local: ["santafe", "leon2"],
    prod: ["santafe", "leon2"],
  };

export const DICOTECH_EXTERNAL_STORE_BY_NAME: Record<string, number> = {
  Arboledas: 4,
  dicotech: 1,
  Zacatecas: 3,
  gdl: 16,
  dicoags2: 26,
  leon: 7,
  leon2: 30,
  talentland: 22,
  pn: 35,
  santafe: 34,
};

export const DICOTECH_BRANCH_DISPLAY: Record<string, string> = {
  santafe: "PCinBOX-SFD",
  leon2: "PCinBOX-León",
  dicoags2: "PCinBOX-AG2D",
  Arboledas: "PCinBOX-AGD",
  gdl: "PCinBOX-GDL",
};

export function getBranchEnvKey(): "local" | "prod" {
  return process.env.NODE_ENV === "local" ? "local" : "prod";
}

export function getAllowedBranchNames(providerId: number): string[] {
  if (providerId === DICOTECH_PROVIDER_ID) {
    return DICOTECH_BRANCH_NAMES_BY_ENV[getBranchEnvKey()] ?? [];
  }
  if (providerId === TECHSMART_PROVIDER_ID) {
    return [...TECHSMART_BRANCH_NAMES];
  }
  return [];
}

/** Sucursales que el cliente puede elegir en checkout. */
export function getPurchasableBranchNames(providerId: number): string[] {
  const allowed = getAllowedBranchNames(providerId);
  if (providerId === TECHSMART_PROVIDER_ID) {
    return allowed.filter((name) => !isTechSmartBranchDisabled(name));
  }
  return allowed;
}
