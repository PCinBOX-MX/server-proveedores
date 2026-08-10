import { Prisma } from "../../generated/prisma";
export declare const SOFTWARE_CATEGORY_NAME = "SOFTWARE";
export declare const LICENSE_TYPES: readonly ["windows", "antivirus", "office"];
export type LicenseType = (typeof LICENSE_TYPES)[number];
export type LicensePriceOrder = "default" | "price-desc" | "price-asc";
export type SoftwareLicenseFilters = {
    search?: string;
    marcaId?: number;
    order: LicensePriceOrder;
};
type SoftwareLicenseWhereInput = {
    categoryId: bigint;
    providerId: bigint;
    type?: LicenseType;
    filters?: Pick<SoftwareLicenseFilters, "search" | "marcaId">;
};
export declare function isLicenseType(value: unknown): value is LicenseType;
export declare function parseSoftwareLicenseFilters(query: Record<string, unknown>): SoftwareLicenseFilters;
export declare function buildSoftwareLicenseWhere({ categoryId, providerId, type, filters, }: SoftwareLicenseWhereInput): Prisma.productsWhereInput;
export declare function buildSoftwareLicenseOrder(order: LicensePriceOrder): Prisma.productsOrderByWithRelationInput[];
export declare class SoftwareCategoryMissingError extends Error {
    constructor();
}
/** Solo lectura. La categoría se inserta por migración / SQL manual. */
export declare function getSoftwareCategory(): Promise<{
    name: string;
    idCategorie: bigint;
}>;
export {};
//# sourceMappingURL=software-category.service.d.ts.map