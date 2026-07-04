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

async function genera(xml) {
  const loginRaw = (
    await axios.post(url, buildSoap("fnLogin", { vchUsuario: user, vchPassword: pass }), {
      headers: { "Content-Type": "text/xml", SOAPAction: `${ns}/fnLogin` },
      httpsAgent: agent,
      responseType: "text",
    })
  ).data;
  const sid = JSON.parse(
    loginRaw.match(/<return[^>]*>([\s\S]*?)<\/return>/i)[1]
      .replace(/&quot;/g, '"')
      .replace(/&amp;/g, "&"),
  ).msg;

  const res = await axios.post(
    url,
    buildSoap("fnGeneraPedidoTMM", {
      vchUsuario: user,
      vchIdSesion: sid,
      vchXMLPedido: xml,
    }),
    {
      headers: {
        "Content-Type": "text/xml",
        SOAPAction: `${ns}/fnGeneraPedidoTMM`,
      },
      httpsAgent: agent,
      responseType: "text",
      validateStatus: () => true,
    },
  );
  const body = String(res.data ?? "");
  const m = body.match(/<return[^>]*>([\s\S]*?)<\/return>/i);
  console.log(
    m
      ? m[1].replace(/&quot;/g, '"').replace(/&amp;/g, "&")
      : `EMPTY len=${body.length}`,
  );
}

const xmlOneLine = `<pedido:PedidoTMM xmlns:pedido="http://www.techsmart.com.mx/wsPedidos_TMM" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://www.techsmart.com.mx/wsPedidos_TMM http://www.techsmart.com.mx/wsPedidos_TMM/PedidosTMM.xsd" Version="1.0" FechaPedido="2026-07-03T17:22:58" CveSucursal="GDL" CveDireccionEnvio="0" CveVendedor="010" Moneda="0" UsoCFDi="G01 - Adquisición de mercancias" FormaDePago="LC - Línea de crédito autorizada" FormaDePagoSAT="99 - POR DEFINIR" MetodoDePago="PPD" FormaDeEntrega="PAQUETERIA" NumOrdenCompra="TEST-ONELINE-${Date.now()}" SubTotalPedido="971.65" Impuesto="155.46" TotalPedido="1127.11"><pedido:Emisor RFC="RFC_PENDIENTE" CveCliente="${user}" RazonSocial="TEST"/><pedido:Productos TotalPiezas="2" TotalPartidas="2"><pedido:Producto Precio="428.87" CodProducto="GA24PACP939522" Cantidad="1"/><pedido:Producto Precio="542.78" CodProducto="GA24PACP943772" Cantidad="1"/></pedido:Productos><pedido:InformacionEnvio EnviarDocumentacion="0" TipoEntrega="CLIENTE FINAL" PaqueteriaTMM="PAQUETEEXPRESS" PaqueteriaCliente="1" NombrePaqueteriaCliente="PE" DomicilioEnvio="CALLE" NumExterior="1" Colonia="COL" Telefono="0" Ciudad="LEON" Estado="GTO" NombreContacto="T"/><pedido:InformacionEmpaque TipoCinta="Cinta TMM"/></pedido:PedidoTMM>`;

console.log("2 productos one-line XML:");
await genera(xmlOneLine);
