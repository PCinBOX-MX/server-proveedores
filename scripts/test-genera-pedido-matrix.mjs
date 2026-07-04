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

async function login() {
  const res = await axios.post(
    url,
    buildSoap("fnLogin", { vchUsuario: user, vchPassword: pass }),
    {
      headers: {
        "Content-Type": "text/xml; charset=utf-8",
        SOAPAction: `${ns}/fnLogin`,
      },
      httpsAgent: agent,
      timeout: 30000,
      responseType: "text",
    },
  );
  const match = String(res.data).match(/<return\b[^>]*>([\s\S]*?)<\/return>/i);
  return JSON.parse(match[1].replace(/&quot;/g, '"').replace(/&amp;/g, "&")).msg;
}

async function genera(label, xml) {
  const sid = await login();
  const res = await axios.post(
    url,
    buildSoap("fnGeneraPedidoTMM", {
      vchUsuario: user,
      vchIdSesion: sid,
      vchXMLPedido: xml,
    }),
    {
      headers: {
        "Content-Type": "text/xml; charset=utf-8",
        SOAPAction: `${ns}/fnGeneraPedidoTMM`,
      },
      httpsAgent: agent,
      timeout: 30000,
      responseType: "text",
      transformResponse: [(d) => d],
      validateStatus: () => true,
    },
  );
  const body = String(res.data ?? "");
  const match = body.match(/<return\b[^>]*>([\s\S]*?)<\/return>/i);
  const raw = match?.[1]
    ? match[1]
        .replace(/&quot;/g, '"')
        .replace(/&amp;/g, "&")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
    : null;
  console.log(`\n=== ${label} ===`);
  console.log({ httpStatus: res.status, bodyLength: body.length, rawReturn: raw });
}

function basePedido(overrides = "") {
  return `<pedido:PedidoTMM xmlns:pedido="http://www.techsmart.com.mx/wsPedidos_TMM" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://www.techsmart.com.mx/wsPedidos_TMM http://www.techsmart.com.mx/wsPedidos_TMM/PedidosTMM.xsd" Version="1.0" FechaPedido="2026-07-03 17:22:58" CveSucursal="GDL" CveDireccionEnvio="0" CveVendedor="010" Moneda="0" UsoCFDi="G01 - Adquisición de mercancias" FormaDePago="LC - Línea de crédito autorizada" FormaDePagoSAT="99 - POR DEFINIR" MetodoDePago="PPD" FormaDeEntrega="PAQUETERIA" NumOrdenCompra="TEST-${Date.now()}" SubTotalPedido="428.87" Impuesto="68.62" TotalPedido="497.49"${overrides}>
<pedido:Emisor RFC="RFC_PENDIENTE" CveCliente="${user}" RazonSocial="ORDAZ CAMACHO LIZBETH"/>
<pedido:Productos TotalPiezas="1" TotalPartidas="1">
<pedido:Producto Precio="428.87" CodProducto="GA24PACP939522" Cantidad="1"/>
</pedido:Productos>
<pedido:InformacionEnvio EnviarDocumentacion="0" TipoEntrega="CLIENTE FINAL" PaqueteriaTMM="PAQUETEEXPRESS" PaqueteriaCliente="1" NombrePaqueteriaCliente="PAQUETE EXPRESS" DomicilioEnvio="CALLE" NumExterior="1" NumInterior="-" Colonia="COL" Telefono="0000000000" Ciudad="LEON" Estado="GTO" NombreContacto="TEST" EntreCalles="-" ComentariosAdicionales="diag"/>
<pedido:InformacionEmpaque TipoCinta="Cinta TMM"/>
</pedido:PedidoTMM>`;
}

await genera("1 producto", basePedido());

const twoProducts = `<pedido:PedidoTMM xmlns:pedido="http://www.techsmart.com.mx/wsPedidos_TMM" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://www.techsmart.com.mx/wsPedidos_TMM http://www.techsmart.com.mx/wsPedidos_TMM/PedidosTMM.xsd" Version="1.0" FechaPedido="2026-07-03 17:22:58" CveSucursal="GDL" CveDireccionEnvio="0" CveVendedor="010" Moneda="0" UsoCFDi="G01 - Adquisición de mercancias" FormaDePago="LC - Línea de crédito autorizada" FormaDePagoSAT="99 - POR DEFINIR" MetodoDePago="PPD" FormaDeEntrega="PAQUETERIA" NumOrdenCompra="TEST-${Date.now()}-2" SubTotalPedido="971.65" Impuesto="155.46" TotalPedido="1127.11">
<pedido:Emisor RFC="RFC_PENDIENTE" CveCliente="${user}" RazonSocial="ORDAZ CAMACHO LIZBETH"/>
<pedido:Productos TotalPiezas="2" TotalPartidas="2">
<pedido:Producto Precio="428.87" CodProducto="GA24PACP939522" Cantidad="1"/>
<pedido:Producto Precio="542.78" CodProducto="GA24PACP943772" Cantidad="1"/>
</pedido:Productos>
<pedido:InformacionEnvio EnviarDocumentacion="0" TipoEntrega="CLIENTE FINAL" PaqueteriaTMM="PAQUETEEXPRESS" PaqueteriaCliente="1" NombrePaqueteriaCliente="PAQUETE EXPRESS" DomicilioEnvio="CALLE" NumExterior="1" NumInterior="-" Colonia="COL" Telefono="0000000000" Ciudad="LEON" Estado="GTO" NombreContacto="TEST" EntreCalles="-" ComentariosAdicionales="diag"/>
<pedido:InformacionEmpaque TipoCinta="Cinta TMM"/>
</pedido:PedidoTMM>`;
await genera("2 productos (fresh login)", twoProducts);

await genera("1 producto TVPCEASUDR505O8G", basePedido().replace('CodProducto="GA24PACP939522"', 'CodProducto="TVPCEASUDR505O8G"').replace('SubTotalPedido="428.87" Impuesto="68.62" TotalPedido="497.49"', 'SubTotalPedido="4000.00" Impuesto="640.00" TotalPedido="4640.00"').replace('Precio="428.87"', 'Precio="4000.00"'));
