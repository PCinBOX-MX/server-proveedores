import { Prisma } from "../../generated/prisma";
export declare function isPrismaNapiStringError(error: unknown): boolean;
export declare function findCatalogProductsForClient(where: Prisma.productsWhereInput): Promise<any[]>;
export declare function loadProfitMarginByExtId(extIds: Array<string | null | undefined>): Promise<Map<string, number>>;
//# sourceMappingURL=catalog-product-query.d.ts.map