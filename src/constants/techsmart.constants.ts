export const TECHSMART_PROVIDER_ID = 2;

export const TECHSMART_WS_DEFAULT_URL =
  "https://www.techsmart.com.mx/wsTechsmart_TMM_DEV/wsdl/Consultas.php";

export const TECHSMART_SOAP_NAMESPACE =
  "https://www.techsmart.com.mx/wsTechsmart_TMM_DEV/wsdl/Consultas.php";

/** @deprecated Usar TECHSMART_SOAP_NAMESPACE + /{method} */
export const TECHSMART_SOAP_LEGACY_NAMESPACE = "urn:Consultas";

export function buildTechSmartSoapAction(method: string): string {
  return `${TECHSMART_SOAP_NAMESPACE}/${method}`;
}

export const TECHSMART_PEDIDO_NS =
  "https://www.techsmart.com.mx/wsPedidos_TMM";

export const TECHSMART_PEDIDO_XSD_URL =
  "https://www.techsmart.com.mx/wsPedidos_TMM/PedidosTMM.xsd";

export const TECHSMART_WS_TIMEOUT_MS = 30000;

export const TECHSMART_HOME_DELIVERY_METHODS = [
  "estafeta",
  "paqueteexpress",
  "dhl",
] as const;
