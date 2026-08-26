import { BuildPedidoOptions } from "./order-pedido.mapper";
export declare function previewPedidoFromOrder(idOrder: number, options?: BuildPedidoOptions): Promise<{
    idOrder: number;
    pedido: import("../../interfaces/providers/techsmart-pedido.interface").TechSmartPedidoTMMInput;
    xmlPedido: string;
    idProducts: number[];
}>;
export declare function assignTrackingForTechSmartShipments(idOrder: number): Promise<{
    idShipment: number;
    trackingNumber: string;
    nombrePaqueteria: string;
}[]>;
export declare function saveNumOrdenCompraForOrder(idOrder: number, numOrdenCompra: string): Promise<{
    idTechsmartOrder: number;
    idOrder: number;
    numOrdenCompra: string | null;
    folioPedido: string | null;
    guiaPedido: string | null;
    nombrePaqueteria: string | null;
    folioFactura: string | null;
    fechaFactura: string | null;
    plazoFactura: string | null;
    status: string;
    wsError: string | null;
    createdAt: Date;
    updatedAt: Date;
}>;
export declare function generarPedidoFromOrder(idOrder: number, options?: BuildPedidoOptions & {
    sessionId?: string;
    sendToWs?: boolean;
    /** Solo uso interno/tests: guía + factura automáticos tras crear pedido. */
    autoFulfill?: boolean;
}): Promise<{
    idOrder: number;
    pedido: import("../../interfaces/providers/techsmart-pedido.interface").TechSmartPedidoTMMInput;
    xmlPedido: string;
    idProducts: number[];
} | {
    idOrder: number;
    folioPedido: string;
    xmlPedido: string;
    pedido: import("../../interfaces/providers/techsmart-pedido.interface").TechSmartPedidoTMMInput;
    techsmartOrder: {
        idTechsmartOrder: number;
        idOrder: number;
        numOrdenCompra: string | null;
        folioPedido: string | null;
        guiaPedido: string | null;
        nombrePaqueteria: string | null;
        folioFactura: string | null;
        fechaFactura: string | null;
        plazoFactura: string | null;
        status: string;
        wsError: string | null;
        createdAt: Date;
        updatedAt: Date;
    } | null;
    pendingAdminSteps: readonly ["linkGuide", "invoice"];
} | {
    idOrder: number;
    folioPedido: string;
    xmlPedido: string;
    pedido: import("../../interfaces/providers/techsmart-pedido.interface").TechSmartPedidoTMMInput;
    techsmartOrder: {
        idTechsmartOrder: number;
        idOrder: number;
        numOrdenCompra: string | null;
        folioPedido: string | null;
        guiaPedido: string | null;
        nombrePaqueteria: string | null;
        folioFactura: string | null;
        fechaFactura: string | null;
        plazoFactura: string | null;
        status: string;
        wsError: string | null;
        createdAt: Date;
        updatedAt: Date;
    };
    trackingAssignments: {
        idShipment: number;
        trackingNumber: string;
        nombrePaqueteria: string;
    }[];
    factura: import("../../interfaces/providers/techsmart.interface").TechSmartFacturaPedido;
    guideLinks: {
        idShipment: number;
        trackingNumber: string;
        nombrePaqueteria: string;
    }[];
} | {
    idOrder: number;
    skipped: true;
    folioPedido: string;
    techsmartOrder: {
        idTechsmartOrder: number;
        idOrder: number;
        numOrdenCompra: string | null;
        folioPedido: string | null;
        guiaPedido: string | null;
        nombrePaqueteria: string | null;
        folioFactura: string | null;
        fechaFactura: string | null;
        plazoFactura: string | null;
        status: string;
        wsError: string | null;
        createdAt: Date;
        updatedAt: Date;
    };
    reason?: never;
} | {
    idOrder: number;
    skipped: true;
    reason: string;
    folioPedido?: never;
    techsmartOrder?: never;
} | null>;
export declare function getTechsmartOrderStatus(idOrder: number): Promise<{
    idOrder: number;
    requiresGuides: boolean;
    hasNumOrdenCompra: boolean;
    numOrdenCompra: string | null;
    guides: {
        trackingNumber: string | null;
        shippingMethod: import("generated/prisma").$Enums.shipments_shipping_method | null;
        carrierName: string | null;
        idTechsmartGuide: number;
        idTechsmartOrder: number;
        idOrder: number;
        idSale: number;
        idProduct: number;
        unitIndex: number;
        productName: string;
        requiresOwnGuide: boolean;
        techsmartReference: string | null;
        internalGuideNumber: string;
        guiaPedido: string | null;
        nombrePaqueteria: string | null;
        status: string;
        wsError: string | null;
        linkedAt: Date | null;
        createdAt: Date;
        updatedAt: Date;
    }[];
    guidesSummary: {
        total: number;
        linked: number;
        pending: number;
    };
    shipment: {
        idShipment: number;
        trackingNumber: string | null;
        shipping_method: import("generated/prisma").$Enums.shipments_shipping_method | null;
        status: import("generated/prisma").$Enums.shipments_status | null;
    } | null;
    techsmartOrder: {
        idTechsmartOrder: number;
        idOrder: number;
        numOrdenCompra: string | null;
        folioPedido: string | null;
        guiaPedido: string | null;
        nombrePaqueteria: string | null;
        folioFactura: string | null;
        fechaFactura: string | null;
        plazoFactura: string | null;
        status: string;
        wsError: string | null;
        createdAt: Date;
        updatedAt: Date;
    } | null;
    techSmartProducts: {
        idProduct: number;
        idProductExt: string | null;
        name: string;
        quantity: number | null;
    }[];
    canGeneratePedido: boolean;
    canLinkGuide: boolean;
    canInvoice: boolean;
}>;
export declare function relacionarGuiaFromOrder(params: {
    idOrder: number;
    guiaPedido?: string;
    nombrePaqueteria?: string;
    archivoPdfGuiaBase64: string;
    sessionId?: string;
}): Promise<{
    idOrder: number;
    folioPedido: string;
    guiaPedido: string;
    nombrePaqueteria: string;
    techsmartOrder: {
        idTechsmartOrder: number;
        idOrder: number;
        numOrdenCompra: string | null;
        folioPedido: string | null;
        guiaPedido: string | null;
        nombrePaqueteria: string | null;
        folioFactura: string | null;
        fechaFactura: string | null;
        plazoFactura: string | null;
        status: string;
        wsError: string | null;
        createdAt: Date;
        updatedAt: Date;
    };
}>;
export declare function facturarPedidoFromOrder(idOrder: number, sessionId?: string): Promise<{
    idOrder: number;
    folioPedido: string;
    factura: import("../../interfaces/providers/techsmart.interface").TechSmartFacturaPedido;
    techsmartOrder: {
        idTechsmartOrder: number;
        idOrder: number;
        numOrdenCompra: string | null;
        folioPedido: string | null;
        guiaPedido: string | null;
        nombrePaqueteria: string | null;
        folioFactura: string | null;
        fechaFactura: string | null;
        plazoFactura: string | null;
        status: string;
        wsError: string | null;
        createdAt: Date;
        updatedAt: Date;
    };
}>;
//# sourceMappingURL=techsmart-order.service.d.ts.map