"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.TECHSMART_HOME_DELIVERY_METHODS = exports.TECHSMART_WS_TIMEOUT_MS = exports.TECHSMART_PEDIDO_XSD_URL = exports.TECHSMART_PEDIDO_NS = exports.TECHSMART_SOAP_LEGACY_NAMESPACE = exports.TECHSMART_SOAP_NAMESPACE = exports.TECHSMART_WS_DEFAULT_URL = exports.TECHSMART_PROVIDER_ID = void 0;
exports.buildTechSmartSoapAction = buildTechSmartSoapAction;
var core_1 = require("@pcinbox/core");
Object.defineProperty(exports, "TECHSMART_PROVIDER_ID", { enumerable: true, get: function () { return core_1.TECHSMART_PROVIDER_ID; } });
exports.TECHSMART_WS_DEFAULT_URL = "https://www.techsmart.com.mx/wsTechsmart_TMM_DEV/wsdl/Consultas.php";
exports.TECHSMART_SOAP_NAMESPACE = "https://www.techsmart.com.mx/wsTechsmart_TMM_DEV/wsdl/Consultas.php";
/** @deprecated Usar TECHSMART_SOAP_NAMESPACE + /{method} */
exports.TECHSMART_SOAP_LEGACY_NAMESPACE = "urn:Consultas";
function buildTechSmartSoapAction(method) {
    return `${exports.TECHSMART_SOAP_NAMESPACE}/${method}`;
}
exports.TECHSMART_PEDIDO_NS = "http://www.techsmart.com.mx/wsPedidos_TMM";
exports.TECHSMART_PEDIDO_XSD_URL = "http://www.techsmart.com.mx/wsPedidos_TMM/PedidosTMM.xsd";
exports.TECHSMART_WS_TIMEOUT_MS = 30000;
exports.TECHSMART_HOME_DELIVERY_METHODS = [
    "estafeta",
    "paqueteexpress",
];
//# sourceMappingURL=techsmart.constants.js.map