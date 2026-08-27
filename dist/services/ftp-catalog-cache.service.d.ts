import { ProductsDicoTechI, ProductsTechSmartI } from "../interfaces/providers/products.interface";
export declare function getTechSmartFtpCatalogCached(): Promise<ProductsTechSmartI[]>;
export declare function getDicotechFtpCatalogCached(): Promise<ProductsDicoTechI[]>;
export declare function invalidateFtpCatalogCache(providerId?: number): void;
//# sourceMappingURL=ftp-catalog-cache.service.d.ts.map