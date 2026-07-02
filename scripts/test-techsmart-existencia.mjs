import "dotenv/config";
import { getExistenciaProducto, loginTechSmart } from "./dist/providers/techsmart/techsmart.client.js";

const codes = ["TVPCEASUDR505O8G", "DUAL-RTX5050-O8G", "ACBARJHE621205"];

const sessionId = await loginTechSmart();
console.log("session", sessionId?.slice(0, 8) + "...");

for (const code of codes) {
  try {
    const result = await getExistenciaProducto(code, sessionId);
    console.log("\nOK", code, JSON.stringify(result, null, 2));
  } catch (error) {
    console.log("\nFAIL", code, error?.message || error);
  }
}
