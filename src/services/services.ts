import puppeteer from "puppeteer-extra";
import StealthPlugin from "puppeteer-extra-plugin-stealth";
import axios from "axios";
import { parseStringPromise } from "xml2js";

puppeteer.use(StealthPlugin());

export async function readXml(url: string) {
  // Descargar el XML
  const response = await axios.get(url, {
    responseType: "text", // texto plano para XML
  });

  // Parsear el XML a objeto JS
  const data = await parseStringPromise(response.data, {
    explicitArray: false, // evita que todos los nodos se vuelvan arrays
    mergeAttrs: true, // convierte atributos en propiedades del objeto
  });

  return data;
}
