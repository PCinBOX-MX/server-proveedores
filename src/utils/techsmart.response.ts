import { Response } from "express";
import { TechSmartValidationError, TechSmartWsError } from "../services/techsmart/techsmart.service";

export function handleTechSmartError(res: Response, error: unknown) {
  if (error instanceof TechSmartValidationError) {
    return res.status(400).json({ ok: false, message: error.message });
  }

  if (error instanceof TechSmartWsError) {
    const status = error.code === "CONNECTION_ERROR" ? 503 : 502;
    return res.status(status).json({
      ok: false,
      message: error.message,
      code: error.code,
    });
  }

  const message =
    error instanceof Error ? error.message : "Error interno TechSmart";

  return res.status(500).json({ ok: false, message });
}
