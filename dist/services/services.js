"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const puppeteer_extra_1 = __importDefault(require("puppeteer-extra"));
const puppeteer_extra_plugin_stealth_1 = __importDefault(require("puppeteer-extra-plugin-stealth"));
puppeteer_extra_1.default.use((0, puppeteer_extra_plugin_stealth_1.default)());
// export const getDisponibilidad = async (
//   url: string
// ): Promise<number | null> => {
//   let browser;
//   try {
//     console.log("🔍 Iniciando (stealth) en:", url);
//     browser = await puppeteer.launch({
//       headless: false, // usa false para depurar; en producción puedes usar true o 'new'
//       args: [
//         "--no-sandbox",
//         "--disable-setuid-sandbox",
//         // "--proxy-server=http://mi-proxy:3128" // descomenta si usas proxy
//       ],
//     });
//     const page = await browser.newPage();
//     // fingerprint más realista
//     await page.setUserAgent(
//       "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/118.0.5993.89 Safari/537.36"
//     );
//     await page.setViewport({ width: 1366, height: 768 });
//     // Opcional: si ya tienes cookies válidas (p. ej. de tu navegador), colócalas aquí
//     // await page.setCookie(...cookiesArray);
//     // Interceptar respuestas para detectar challenges o JSON con stock
//     const networkJsonResponses: string[] = [];
//     page.on("response", async (res: any) => {
//       try {
//         const ct = (res.headers() as any)["content-type"] || "";
//         const urlResp = res.url();
//         // recopilar JSON para inspección
//         if (ct.includes("application/json")) {
//           const text = await res.text();
//           networkJsonResponses.push(text);
//         }
//         // detectar páginas de challenge (ejemplo: cloudflare challenge o 1020)
//         if (urlResp.includes("cdn-cgi") || urlResp.includes("cloudflare")) {
//           console.log(
//             "→ respuesta relacionada con Cloudflare detectada:",
//             urlResp
//           );
//         }
//       } catch (e) {
//         // ignore
//       }
//     });
//     // Navegar esperando network idle
//     await page.goto(url, { waitUntil: "networkidle2", timeout: 45000 });
//     // esperar unos segundos por contenido dinámico
//     // await page.waitForTimeout(3000);
//     // 1) Intento: buscar texto visible que contenga "Disponibilidad:"
//     const domText = await page.$$eval("b, span, div, p, li", (els: any) => {
//       for (const el of els) {
//         const t = el.textContent?.trim() || "";
//         if (t.includes("Disponibilidad:")) return t;
//       }
//       return "";
//     });
//     if (domText) {
//       const m = domText.match(/Disponibilidad:\s*(\d+)/);
//       if (m && m[1]) {
//         const found = parseInt(m[1], 10);
//         console.log("✅ Encontrado en DOM:", found);
//         return found;
//       }
//     }
//     // 2) Intento: buscar en scripts embebidos
//     const scripts = await page.$$eval("script", (s: any) =>
//       s.map((x: any) => x.textContent || "")
//     );
//     for (const s of scripts) {
//       const m = s.match(/Disponibilidad:\s*(\d+)/);
//       if (m && m[1]) {
//         const found = parseInt(m[1], 10);
//         console.log("✅ Encontrado en <script>:", found);
//         return found;
//       }
//       // Buscar claves JSON comunes
//       const m2 =
//         s.match(/"stock"\s*:\s*(\d+)/i) ||
//         s.match(/"disponibilidad"\s*:\s*(\d+)/i);
//       if (m2 && m2[1]) {
//         const found = parseInt(m2[1], 10);
//         console.log("✅ Encontrado stock en JSON embebido:", found);
//         return found;
//       }
//     }
//     // 3) Intento: revisar respuestas JSON capturadas
//     for (const jsonText of networkJsonResponses) {
//       try {
//         // prueba rápida con regex
//         let m = jsonText.match(/"disponibilid[a|á]d"\s*:\s*(\d+)/i);
//         if (!m) m = jsonText.match(/"stock"\s*:\s*(\d+)/i);
//         if (m && m[1]) {
//           const found = parseInt(m[1], 10);
//           console.log("✅ Encontrado en respuesta JSON de red:", found);
//           return found;
//         }
//       } catch (e) {}
//     }
//     // 4) Detectar challenge/cloudflare/recaptcha en la página (indicadores)
//     const bodyText = await page.evaluate(() => document.body.innerText || "");
//     if (
//       bodyText.includes("Checking your browser") ||
//       bodyText.includes("Just a moment") ||
//       bodyText.includes("Access denied")
//     ) {
//       console.warn(
//         "⚠️ Parece haber un challenge (Cloudflare) — podría requerir interacción humana o cookies válidas."
//       );
//       // Extraer cookies actuales (si quieres reutilizarlas)
//       const cookies = await page.cookies();
//       console.log(
//         "Cookies capturadas (podrías reutilizarlas):",
//         cookies.map((c: any) => ({ name: c.name, value: c.value }))
//       );
//       // Si quieres, mantener el navegador abierto para resolver manualmente:
//       // await page.waitForTimeout(60000); // esperar a que resuelvas captcha en ventana visible
//       // Luego volver a intentar extracción.
//     }
//     console.warn("❌ No se encontró la disponibilidad automáticamente.");
//     return null;
//   } catch (err: any) {
//     console.error("Error en getDisponibilidad:", err.message || err);
//     return null;
//   } finally {
//     if (browser) await browser.close();
//   }
// };
//# sourceMappingURL=services.js.map