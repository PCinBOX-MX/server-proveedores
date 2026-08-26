import { DICOTECH_PROVIDER_ID } from "@pcinbox/core";
export { DICOTECH_PROVIDER_ID };
/** Sucursales TechSmart visibles y comprables. */
export declare const TECHSMART_BRANCH_NAMES: readonly ["GDL", "CDMX"];
/** Sucursales TechSmart no disponibles para compra. */
export declare const TECHSMART_DISABLED_BRANCH_NAMES: readonly [];
/** Ninguna sucursal TechSmart usa el webservice (stock y pedido son locales). */
export declare const TECHSMART_WEB_SERVICE_BRANCH_NAMES: readonly [];
export declare function normalizeBranchName(name?: string | null): string;
export declare function isTechSmartBranchDisabled(branchName?: string | null): boolean;
export declare function usesTechSmartWebService(branchName?: string | null): boolean;
export declare const DICOTECH_BRANCH_NAMES_BY_ENV: Record<"local" | "prod", string[]>;
export declare const DICOTECH_EXTERNAL_STORE_BY_NAME: Record<string, number>;
export declare const DICOTECH_BRANCH_DISPLAY: Record<string, string>;
export declare function getBranchEnvKey(): "local" | "prod";
export declare function getAllowedBranchNames(providerId: number): string[];
/** Sucursales que el cliente puede elegir en checkout. */
export declare function getPurchasableBranchNames(providerId: number): string[];
//# sourceMappingURL=branches.constants.d.ts.map