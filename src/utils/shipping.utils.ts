import crypto from "crypto";
import { prismaPrincipal } from "../db/prismaPrincipal";

export function generateNumberFromUUID(length = 10): string {
  const uuid = crypto.randomUUID();
  const numbersOnly = uuid.replace(/\D/g, "");
  return numbersOnly.slice(0, length);
}

export async function generateUniqueTrackingNumber(length = 10): Promise<string> {
  for (let attempt = 0; attempt < 50; attempt++) {
    const candidate = generateNumberFromUUID(length);
    const existing = await prismaPrincipal.shipments.findFirst({
      where: { trackingNumber: candidate },
    });
    if (!existing) {
      return candidate;
    }
  }

  throw new Error("No se pudo generar un número de guía único");
}
