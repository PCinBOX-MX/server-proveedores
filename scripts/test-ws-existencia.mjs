import dotenv from "dotenv";
import axios from "axios";
import https from "https";

dotenv.config({ path: ".env.local" });

const url = process.env.WS_TECHSMART_URL;
const user = process.env.CLIENT_WS_TECHSMART;
const pass = process.env.PASSWORD_WSTECHSMART;
const agent = new https.Agent({ rejectUnauthorized: false });

function buildSoap(method, params) {
  const paramsXml = Object.entries(params)
    .map(([k, v]) => `<${k} xsi:type="xsd:string">${String(v)}</${k}>`)
    .join("");
  return `<?xml version="1.0" encoding="UTF-8"?>
<SOAP-ENV:Envelope xmlns:SOAP-ENV="http://schemas.xmlsoap.org/soap/envelope/" xmlns:ns1="https://www.techsmart.com.mx/wsTechsmart_TMM_DEV/wsdl/Consultas.php" xmlns:xsd="http://www.w3.org/2001/XMLSchema" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xmlns:SOAP-ENC="http://schemas.xmlsoap.org/soap/encoding/" SOAP-ENV:encodingStyle="http://schemas.xmlsoap.org/soap/encoding/">
<SOAP-ENV:Body><ns1:${method}>${paramsXml}</ns1:${method}></SOAP-ENV:Body></SOAP-ENV:Envelope>`;
}

async function call(method, params) {
  const res = await axios.post(url, buildSoap(method, params), {
    headers: { "Content-Type": "text/xml; charset=utf-8", SOAPAction: method },
    httpsAgent: agent,
    timeout: 30000,
  });
  const match = String(res.data).match(/<return\b[^>]*>([\s\S]*?)<\/return>/i);
  const raw = match?.[1]?.trim() || String(res.data).slice(0, 300);
  return raw
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
}

const urls = [
  process.env.WS_TECHSMART_URL,
  "https://www.techsmart.com.mx/wsTechsmart_TMM/wsdl/Consultas.php",
].filter(Boolean);

for (const testUrl of [...new Set(urls)]) {
  console.log("\n######## WS URL:", testUrl);
  async function callUrl(method, params) {
    const res = await axios.post(testUrl, buildSoap(method, params), {
      headers: { "Content-Type": "text/xml; charset=utf-8", SOAPAction: method },
      httpsAgent: agent,
      timeout: 30000,
    });
    const match = String(res.data).match(/<return\b[^>]*>([\s\S]*?)<\/return>/i);
    const raw = match?.[1]?.trim() || String(res.data).slice(0, 300);
    return raw.replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
  }
  const loginRaw = await callUrl("fnLogin", { vchUsuario: user, vchPassword: pass });
  const login = JSON.parse(loginRaw);
  if (login.error !== "no") { console.log("login fail", login); continue; }
  const sessionId = login.msg;
  for (const code of ["TVPCEASUDR505O8G", "ACBARJHE621205"]) {
    const raw = await callUrl("fnExistenciaProducto", {
      vchUsuario: user,
      vchIdSesion: sessionId,
      vchCveProdProv: code,
    });
    const parsed = JSON.parse(raw);
    console.log(code, "error:", parsed.error, "CveProductoTMM:", parsed.msg?.CveProductoTMM, "GDL:", parsed.msg?.Stock?.GDL ?? parsed.msg?.GDL);
  }
}
process.exit(0);
