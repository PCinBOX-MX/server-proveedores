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
  return match
    ? match[1].replace(/&quot;/g, '"').replace(/&amp;/g, "&")
    : `EMPTY(${body.length})`;
}

async function login() {
  return JSON.parse(
    await post("fnLogin", { vchUsuario: user, vchPassword: pass }),
  ).msg;
}

function pedido(products) {
  const sub = products.reduce((s, p) => s + Number(p.precio), 0);
  const imp = Math.round(sub * 0.16 * 100) / 100;
  const total = Math.round((sub + imp) * 100) / 100;
  const prodXml = products
    .map(
      (p) =>
        `<pedido:Producto Precio="${p.precio}" CodProducto="${p.cod}" Cantidad="${p.qty || 1}"/>`,
    )
    .join("");
  const piezas = products.reduce((s, p) => s + Number(p.qty || 1), 0);
  return `<pedido:PedidoTMM xmlns:pedido="http://www.techsmart.com.mx/wsPedidos_TMM" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://www.techsmart.com.mx/wsPedidos_TMM http://www.techsmart.com.mx/wsPedidos_TMM/PedidosTMM.xsd" Version="1.0" FechaPedido="2026-07-03T17:22:58" CveSucursal="GDL" CveDireccionEnvio="0" CveVendedor="010" Moneda="0" UsoCFDi="G01 - Adquisición de mercancias" FormaDePago="LC - Línea de crédito autorizada" FormaDePagoSAT="99 - POR DEFINIR" MetodoDePago="PPD" FormaDeEntrega="PAQUETERIA" NumOrdenCompra="TEST-${Date.now()}-${Math.random().toString(36).slice(2, 6)}" SubTotalPedido="${sub.toFixed(2)}" Impuesto="${imp.toFixed(2)}" TotalPedido="${total.toFixed(2)}"><pedido:Emisor RFC="RFC_PENDIENTE" CveCliente="${user}" RazonSocial="ORDAZ CAMACHO LIZBETH"/><pedido:Productos TotalPiezas="${piezas}" TotalPartidas="${products.length}">${prodXml}</pedido:Productos><pedido:InformacionEnvio EnviarDocumentacion="0" TipoEntrega="CLIENTE FINAL" PaqueteriaTMM="PAQUETEEXPRESS" PaqueteriaCliente="1" NombrePaqueteriaCliente="PAQUETE EXPRESS" DomicilioEnvio="CALLE" NumExterior="1" NumInterior="-" Colonia="COL" Telefono="0000000000" Ciudad="LEON" Estado="GTO" NombreContacto="TEST" EntreCalles="-" ComentariosAdicionales="diag"/><pedido:InformacionEmpaque TipoCinta="Cinta TMM"/></pedido:PedidoTMM>`;
}

async function tryPedido(label, products) {
  const sid = await login();
  const xml = pedido(products);
  const raw = await post("fnGeneraPedidoTMM", {
    vchUsuario: user,
    vchIdSesion: sid,
    vchXMLPedido: xml,
  });
  console.log(label, raw);
}

await tryPedido("2x mismo GA24", [
  { cod: "GA24PACP939522", precio: "428.87" },
  { cod: "GA24PACP939522", precio: "428.87" },
]);
await tryPedido("2x distintos GA24", [
  { cod: "GA24PACP939522", precio: "428.87" },
  { cod: "GA24PACP943772", precio: "542.78" },
]);
await tryPedido("1x qty2 GA24", [
  { cod: "GA24PACP939522", precio: "428.87", qty: 2 },
]);
await tryPedido("2 productos compact sin newlines", pedido([
  { cod: "GA24PACP939522", precio: "428.87" },
  { cod: "GA24PACP943772", precio: "542.78" },
]).includes("Producto") ? [] : []);

// repeat 2 distintos 3 times
for (let i = 0; i < 3; i++) {
  await tryPedido(`retry ${i + 1} 2 distintos`, [
    { cod: "GA24PACP939522", precio: "428.87" },
    { cod: "GA24PACP943772", precio: "542.78" },
  ]);
}
