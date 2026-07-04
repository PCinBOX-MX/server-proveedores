import dotenv from "dotenv";
import axios from "axios";
import https from "https";

dotenv.config({ path: ".env.local" });

const url = process.env.WS_TECHSMART_URL;
const user = process.env.CLIENT_WS_TECHSMART;
const pass = process.env.PASSWORD_WSTECHSMART;
const ns = "https://www.techsmart.com.mx/wsTechsmart_TMM_DEV/wsdl/Consultas.php";
const agent = new https.Agent({ rejectUnauthorized: false });

function escapeXml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function buildSoap(method, params) {
  const paramsXml = Object.entries(params)
    .map(
      ([k, v]) =>
        `<${k} xsi:type="xsd:string">${escapeXml(String(v))}</${k}>`,
    )
    .join("");
  return `<?xml version="1.0" encoding="UTF-8"?><SOAP-ENV:Envelope xmlns:SOAP-ENV="http://schemas.xmlsoap.org/soap/envelope/" xmlns:ns1="${ns}" xmlns:xsd="http://www.w3.org/2001/XMLSchema" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xmlns:SOAP-ENC="http://schemas.xmlsoap.org/soap/encoding/" SOAP-ENV:encodingStyle="http://schemas.xmlsoap.org/soap/encoding/"><SOAP-ENV:Body><ns1:${method}>${paramsXml}</ns1:${method}></SOAP-ENV:Body></SOAP-ENV:Envelope>`;
}

async function call(method, params) {
  const res = await axios.post(url, buildSoap(method, params), {
    headers: {
      "Content-Type": "text/xml; charset=utf-8",
      SOAPAction: `${ns}/${method}`,
    },
    httpsAgent: agent,
    timeout: 30000,
    responseType: "text",
    transformResponse: [(data) => data],
    validateStatus: () => true,
  });
  const body = String(res.data ?? "");
  const match = body.match(/<return\b[^>]*>([\s\S]*?)<\/return>/i);
  return {
    httpStatus: res.status,
    bodyLength: body.length,
    bodyPreview: body.slice(0, 200),
    rawReturn: match?.[1]
      ? match[1]
          .replace(/&quot;/g, '"')
          .replace(/&amp;/g, "&")
          .replace(/&lt;/g, "<")
          .replace(/&gt;/g, ">")
      : null,
  };
}

const login = JSON.parse(
  (
    await call("fnLogin", { vchUsuario: user, vchPassword: pass })
  ).rawReturn,
);
const sid = login.msg;

const pedidoXml = `<pedido:PedidoTMM xmlns:pedido="http://www.techsmart.com.mx/wsPedidos_TMM" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://www.techsmart.com.mx/wsPedidos_TMM http://www.techsmart.com.mx/wsPedidos_TMM/PedidosTMM.xsd" Version="1.0" FechaPedido="2026-07-03T17:22:58" CveSucursal="GDL" CveDireccionEnvio="0" CveVendedor="010" Moneda="0" UsoCFDi="G01 - Adquisición de mercancias" FormaDePago="LC - Línea de crédito autorizada" FormaDePagoSAT="99 - POR DEFINIR" MetodoDePago="PPD" FormaDeEntrega="PAQUETERIA" NumOrdenCompra="TEST-DIAG-ESCAPED" SubTotalPedido="971.65" Impuesto="155.46" TotalPedido="1127.11">
<pedido:Emisor RFC="RFC_PENDIENTE" CveCliente="${user}" RazonSocial="ORDAZ CAMACHO LIZBETH"/>
<pedido:Productos TotalPiezas="2" TotalPartidas="2">
<pedido:Producto Precio="428.87" CodProducto="GA24PACP939522" Cantidad="1"/>
<pedido:Producto Precio="542.78" CodProducto="GA24PACP943772" Cantidad="1"/>
</pedido:Productos>
<pedido:InformacionEnvio EnviarDocumentacion="0" TipoEntrega="CLIENTE FINAL" PaqueteriaTMM="PAQUETEEXPRESS" PaqueteriaCliente="1" NombrePaqueteriaCliente="PAQUETE EXPRESS" DomicilioEnvio="CALLE" NumExterior="1" NumInterior="-" Colonia="COL" Telefono="0000000000" Ciudad="LEON" Estado="GTO" NombreContacto="TEST" EntreCalles="-" ComentariosAdicionales="diag"/>
<pedido:InformacionEmpaque TipoCinta="Cinta TMM"/>
</pedido:PedidoTMM>`;

console.log("=== fnGeneraPedidoTMM (escaped XML, 2 products) ===");
console.log(await call("fnGeneraPedidoTMM", { vchUsuario: user, vchIdSesion: sid, vchXMLPedido: pedidoXml }));

console.log("\n=== fnGeneraPedidoTMM (escaped XML, + TVPCEASUDR505O8G) ===");
const pedido3 = pedidoXml.replace(
  'TotalPartidas="2"',
  'TotalPartidas="3"',
).replace(
  "</pedido:Productos>",
  '<pedido:Producto Precio="4000.00" CodProducto="TVPCEASUDR505O8G" Cantidad="1"/></pedido:Productos>',
).replace('TotalPiezas="2"', 'TotalPiezas="3"');
console.log(await call("fnGeneraPedidoTMM", { vchUsuario: user, vchIdSesion: sid, vchXMLPedido: pedido3 }));
