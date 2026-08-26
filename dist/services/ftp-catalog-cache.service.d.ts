import { ProductsDicoTechI, ProductsTechSmartI } from "../interfaces/providers/products.interface";
/** Catálogo TechSmart con caché en proceso (evita re-descargar FTP en cada página). */
export declare function getTechSmartFtpCatalogCached(): Promise<ProductsTechSmartI[]>;
/** Catálogo Dicotech con caché en proceso. */
export declare function getDicotechFtpCatalogCached(): Promise<ProductsDicoTechI[]>;
export declare function invalidateFtpCatalogCache(providerId?: number): void;
//# sourceMappingURL=ftp-catalog-cache.service.d.ts.map