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
    .replace(/"/g, "&quot;");
}

function buildSoap(method, params) {
  const paramsXml = Object.entries(params)
    .map(([k, v]) => `<${k} xsi:type="xsd:string">${escapeXml(v)}</${k}>`)
    .join("");
  return `<?xml version="1.0"?><SOAP-ENV:Envelope xmlns:SOAP-ENV="http://schemas.xmlsoap.org/soap/envelope/" xmlns:ns1="${ns}" xmlns:xsd="http://www.w3.org/2001/XMLSchema" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xmlns:SOAP-ENC="http://schemas.xmlsoap.org/soap/encoding/" SOAP-ENV:encodingStyle="http://schemas.xmlsoap.org/soap/encoding/"><SOAP-ENV:Body><ns1:${method}>${paramsXml}</ns1:${method}></SOAP-ENV:Body></SOAP-ENV:Envelope>`;
}

async function post(method, params) {
  const res = await axios.post(url, buildSoap(method, params), {
    headers: {
      "Content-Type": "text/xml; charset=utf-8",
      SOAPAction: `${ns}/${method}`,
    },
    httpsAgent: agent,
    responseType: "text",
    validateStatus: () => true,
  });
  const body = String(res.data ?? "");
  const match = body.match(/<return\b[^>]*>([\s\S]*?)<\/return>/i);
  return {
    bodyLength: body.length,
    raw: match
      ? match[1].replace(/&quot;/g, '"').replace(/&amp;/g, "&")
      : null,
  };
}

async function login() {
  const out = await post("fnLogin", { vchUsuario: user, vchPassword: pass });
  return JSON.parse(out.raw).msg;
}

function pedidoXml(fecha) {
  return `<pedido:PedidoTMM xmlns:pedido="http://www.techsmart.com.mx/wsPedidos_TMM" Version="1.0" FechaPedido="${fecha}" CveSucursal="GDL" CveDireccionEnvio="0" CveVendedor="010" Moneda="0" NumOrdenCompra="T-${Date.now()}" SubTotalPedido="428.87" Impuesto="68.62" TotalPedido="497.49">
<pedido:Emisor RFC="RFC_PENDIENTE" CveCliente="${user}" RazonSocial="TEST"/>
<pedido:Productos TotalPiezas="1" TotalPartidas="1">
<pedido:Producto Precio="428.87" CodProducto="GA24PACP939522" Cantidad="1"/>
</pedido:Productos>
<pedido:InformacionEnvio TipoEntrega="CLIENTE FINAL" PaqueteriaTMM="OTRO" PaqueteriaCliente="1" NombrePaqueteriaCliente="PE" DomicilioEnvio="CALLE" NumExterior="1" Colonia="COL" Telefono="0" Ciudad="LEON" Estado="GTO" NombreContacto="T"/>
<pedido:InformacionEmpaque TipoCinta="Cinta TMM"/>
</pedido:PedidoTMM>`;
}

for (const fecha of [
  "2026-07-03T17:22:58",
  "2026-06-30 15:00:00",
  "2026-07-03T17:22:58.000",
  "2026-07-03",
]) {
  const sid = await login();
  const out = await post("fnGeneraPedidoTMM", {
    vchUsuario: user,
    vchIdSesion: sid,
    vchXMLPedido: pedidoXml(fecha),
  });
  console.log(fecha, out);
}
