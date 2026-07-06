import { TechSmartExistenciaProducto } from "../../interfaces/providers/techsmart.interface";
/** Valor constante del nodo GSKU en ExistenciasXML.xml (no identifica producto). */
export declare const TECHSMART_XML_PLACEHOLDER_GSKU = "X8EyxF6SOXlBRWJ3h/IdVg==";
export type TechSmartProductCodeSource = {
    idProduct?: number | bigint;
    idProductExt: string | null;
    sku?: string | null;
    name?: string | null;
};
export type TechSmartResolvedExistencia = {
    existencia: TechSmartExistenciaProducto;
    wsQueryCode: string;
    /** Código que debe ir en CodProducto del XML PedidoTMM. */
    orderCodProducto: string;
};
export type TechSmartNormalizedCodes = {
    /** Clave TechSmart del FTP/XML (campo clave). */
    clave: string | null;
    /** Código de fabricante del FTP/XML (campo codigo_fabricante). */
    codigoFabricante: string | null;
    needsDbRepair: boolean;
    repaired?: {
        idProductExt: string;
        sku: string | null;
    };
};
export declare function isTechSmartPlaceholderGsku(value: string | null | undefined): boolean;
export declare function normalizeTechSmartProductCodes(idProductExt: string | null | undefined, sku: string | null | undefined): TechSmartNormalizedCodes;
export declare function repairTechSmartProductCodesIfNeeded(product: TechSmartProductCodeSource): Promise<TechSmartNormalizedCodes>;
export declare function resolveTechSmartExistenciaForProduct(product: TechSmartProductCodeSource, sessionId?: string): Promise<TechSmartResolvedExistencia>;
export declare function buildTechSmartCatalogHint(product: TechSmartProductCodeSource): string;
//# sourceMappingURL=techsmart-product-code.service.d.ts.map