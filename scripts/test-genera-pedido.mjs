import dotenv from "dotenv";
import axios from "axios";
import https from "https";

dotenv.config({ path: ".env.local" });

const url = process.env.WS_TECHSMART_URL;
const user = process.env.CLIENT_WS_TECHSMART;
const pass = process.env.PASSWORD_WSTECHSMART;
const agent = new https.Agent({ rejectUnauthorized: false });
const ns = "https://www.techsmart.com.mx/wsTechsmart_TMM_DEV/wsdl/Consultas.php";

function buildSoap(method, params) {
  const paramsXml = Object.entries(params)
    .map(([k, v]) => `<${k} xsi:type="xsd:string">${String(v)}</${k}>`)
    .join("");
  return `<?xml version="1.0" encoding="UTF-8"?><SOAP-ENV:Envelope xmlns:SOAP-ENV="http://schemas.xmlsoap.org/soap/envelope/" xmlns:ns1="${ns}" xmlns:xsd="http://www.w3.org/2001/XMLSchema" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xmlns:SOAP-ENC="http://schemas.xmlsoap.org/soap/encoding/" SOAP-ENV:encodingStyle="http://schemas.xmlsoap.org/soap/encoding/"><SOAP-ENV:Body><ns1:${method}>${paramsXml}</ns1:${method}></SOAP-ENV:Body></SOAP-ENV:Envelope>`;
}

async function call(method, params) {
  const res = await axios.post(url, buildSoap(method, params), {
    headers: { "Content-Type": "text/xml; charset=utf-8", SOAPAction: `${ns}/${method}` },
    httpsAgent: agent,
    timeout: 30000,
  });
  const match = String(res.data).match(/<return\b[^>]*>([\s\S]*?)<\/return>/i);
  return (match?.[1] || String(res.data).slice(0, 400))
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&");
}

const login = JSON.parse(await call("fnLogin", { vchUsuario: user, vchPassword: pass }));
const sid = login.msg;

const pedido = `<pedido:PedidoTMM xmlns:pedido="http://www.techsmart.com.mx/wsPedidos_TMM" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" Version="1.0" FechaPedido="2026-06-30 15:00:00" CveSucursal="GDL" CveDireccionEnvio="0" CveVendedor="014" Moneda="1" UsoCFDi="G01 - Adquisición de mercancias" FormaDePago="LC - Línea de crédito autorizada" FormaDePagoSAT="99 - POR DEFINIR" MetodoDePago="PPD" FormaDeEntrega="PAQUETERIA" NumOrdenCompra="TEST-REF-001" SubTotalPedido="4000.00" Impuesto="640.00" TotalPedido="4640.00"><pedido:Emisor RFC="RFC_PENDIENTE" CveCliente="252704" RazonSocial="ORDAZ CAMACHO LIZBETH"/><pedido:Productos TotalPiezas="1" TotalPartidas="1"><pedido:Producto Precio="4000.00" CodProducto="TVPCEASUDR505O8G" Cantidad="1"/></pedido:Productos><pedido:InformacionEnvio EnviarDocumentacion="0" TipoEntrega="CLIENTE FINAL" PaqueteriaTMM="OTRO" PaqueteriaCliente="1" NombrePaqueteriaCliente="ESTAFETA" DomicilioEnvio="CALLE" NumExterior="1" NumInterior="-" Colonia="COL" Telefono="0000000000" Ciudad="LEON" Estado="GTO" NombreContacto="TEST" EntreCalles="-" ComentariosAdicionales=""/><pedido:InformacionEmpaque TipoCinta="Cinta TMM"/></pedido:PedidoTMM>`;

for (const cod of ["TVPCEASUDR505O8G", "ACBARJHE621205"]) {
  const xml = pedido.replace(/CodProducto="[^"]+"/, `CodProducto="${cod}"`);
  const raw = await call("fnGeneraPedidoTMM", { vchUsuario: user, vchIdSesion: sid, vchXMLPedido: xml });
  console.log("\n===", cod, "===");
  console.log(raw.slice(0, 500));
}
