import { TechSmartPedidoTMMInput } from "../../interfaces/providers/techsmart-pedido.interface";
import { TechSmartWsError } from "../../providers/techsmart/techsmart.client";
import { getUsdToMxnRate } from "../exchange-rate.service";
import { TechSmartExistenciaProducto } from "../../interfaces/providers/techsmart.interface";
export { TechSmartWsError };
export declare class TechSmartValidationError extends Error {
    constructor(message: string);
}
type TechSmartProductRecord = {
    idProduct: bigint | number;
    idProductExt: string | null;
    sku?: string | null;
    name: string;
    providerId: bigint | number;
};
export declare function validateTechSmartProducts(idProducts: number[]): Promise<TechSmartProductRecord[]>;
export declare function crearPedido(params: {
    xmlPedido?: string;
    pedido?: TechSmartPedidoTMMInput;
    idProducts?: number[];
    sessionId?: string;
}): Promise<{
    folioPedido: string;
    xmlPedido: string;
    localDevBypass: true;
} | {
    folioPedido: string;
    xmlPedido: string;
    localDevBypass?: never;
}>;
export declare function vincularGuiaPedido(params: {
    folioPedido: string;
    guiaPedido: string;
    archivoPdfGuiaBase64: string;
    nombrePaqueteria: string;
    sessionId?: string;
}): Promise<{
    result: string;
}>;
export declare function consultarFacturaPedido(folioPedido: string, sessionId?: string): Promise<{
    factura: import("../../interfaces/providers/techsmart.interface").TechSmartFacturaPedido;
}>;
export declare function testLogin(): Promise<{
    sessionId: string;
    wsUrl: string | undefined;
}>;
export declare function obtenerDomiciliosEntrega(sessionId?: string): Promise<import("../../interfaces/providers/techsmart.interface").TechSmartDomicilioEntrega[]>;
export { getUsdToMxnRate };
export declare function mapTechSmartPrice(existencia: TechSmartExistenciaProducto, usdToMxn: number): number;
export declare function consultarExistenciaProducto(params: {
    idProduct?: number;
    idProductExt?: string;
    sessionId?: string;
    storeId?: number | string | bigint | null;
    cveSucursal?: string | null;
    allowDbFallback?: boolean;
    profitMargin?: number | null;
}): Promise<{
    idProduct: number;
    idProductExt: string;
    name: string;
    existencia: TechSmartExistenciaProducto;
    originPriceMxn: number;
    price: number;
    tipoCambio: number | null;
    stock: number;
    source: "techsmart_ws";
    wsQueryCode: string;
    cveSucursal: string;
} | {
    idProduct: number;
    idProductExt: string;
    name: string;
    existencia: null;
    price: null;
    stock: number;
    source: "db_fallback";
    wsError: string;
} | {
    idProduct: number;
    idProductExt: string;
    name: string;
    existencia: null;
    price: null;
    stock: number;
    source: "db_fallback";
}>;
export declare function consultarExistenciaMultiple(idProducts: number[], sessionId?: string): Promise<({
    idProduct: number;
    idProductExt: string;
    name: string;
    existencia: TechSmartExistenciaProducto;
    originPriceMxn: number;
    price: number;
    tipoCambio: number | null;
    stock: number;
    error: string | null;
} | {
    idProduct: number;
    idProductExt: string | null;
    name: string;
    existencia: null;
    price: null;
    stock: null;
    error: string;
    originPriceMxn?: never;
    tipoCambio?: never;
})[]>;
export declare function enrichProductWithTechSmartWs(product: {
    idProductExt: string | null;
    providerId: number | bigint;
    profitMargin?: number | null;
}): Promise<{
    existencia: TechSmartExistenciaProducto | null;
    price: number | null;
    stock: number;
    error: null;
} | {
    existencia: null;
    price: null;
    stock: null;
    error: string | null;
}>;
//# sourceMappingURL=techsmart.service.d.ts.map