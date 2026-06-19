import { Request, Response } from "express";
import {
  consultarExistenciaMultiple,
  consultarExistenciaProducto,
  testLogin,
} from "../../services/techsmart/techsmart.service";
import { handleTechSmartError } from "../../utils/techsmart.response";

export const testTechSmartLogin = async (_req: Request, res: Response) => {
  try {
    const data = await testLogin();
    return res.status(200).json({ ok: true, data });
  } catch (error) {
    return handleTechSmartError(res, error);
  }
};

export const getExistenciaProductTechSmart = async (
  req: Request,
  res: Response,
) => {
  try {
    const { idProduct, idProductExt, sessionId } = req.body;
    const data = await consultarExistenciaProducto({
      ...(idProduct ? { idProduct: Number(idProduct) } : {}),
      ...(idProductExt ? { idProductExt: String(idProductExt) } : {}),
      ...(sessionId ? { sessionId: String(sessionId) } : {}),
    });
    return res.status(200).json({ ok: true, data });
  } catch (error) {
    return handleTechSmartError(res, error);
  }
};

export const getExistenciaProductsTechSmart = async (
  req: Request,
  res: Response,
) => {
  try {
    const { idProducts, sessionId } = req.body;
    const data = await consultarExistenciaMultiple(
      Array.isArray(idProducts) ? idProducts.map(Number) : [],
      sessionId ? String(sessionId) : undefined,
    );
    return res.status(200).json({ ok: true, data });
  } catch (error) {
    return handleTechSmartError(res, error);
  }
};
