import { TechSmartPedidoTMMInput } from "../../interfaces/providers/techsmart-pedido.interface";
/** Alinea Moneda y Precio del XML con fnExistenciaProducto; fallback BD usa products_providers.price (base). */
export declare function applyTechSmartWsPricingToPedido(pedido: TechSmartPedidoTMMInput, sessionId?: string, allowDbFallback?: boolean): Promise<TechSmartPedidoTMMInput>;
//# sourceMappingURL=pedido-ws-pricing.service.d.ts.map