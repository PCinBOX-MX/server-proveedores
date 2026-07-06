export { TECHSMART_PROVIDER_ID } from "@pcinbox/core";
export declare const TECHSMART_WS_DEFAULT_URL = "https://www.techsmart.com.mx/wsTechsmart_TMM_DEV/wsdl/Consultas.php";
export declare const TECHSMART_SOAP_NAMESPACE = "https://www.techsmart.com.mx/wsTechsmart_TMM_DEV/wsdl/Consultas.php";
/** @deprecated Usar TECHSMART_SOAP_NAMESPACE + /{method} */
export declare const TECHSMART_SOAP_LEGACY_NAMESPACE = "urn:Consultas";
export declare function buildTechSmartSoapAction(method: string): string;
export declare const TECHSMART_PEDIDO_NS = "http://www.techsmart.com.mx/wsPedidos_TMM";
export declare const TECHSMART_PEDIDO_XSD_URL = "http://www.techsmart.com.mx/wsPedidos_TMM/PedidosTMM.xsd";
export declare const TECHSMART_WS_TIMEOUT_MS = 30000;
export declare const TECHSMART_HOME_DELIVERY_METHODS: readonly ["estafeta", "paqueteexpress"];
//# sourceMappingURL=techsmart.constants.d.ts.map