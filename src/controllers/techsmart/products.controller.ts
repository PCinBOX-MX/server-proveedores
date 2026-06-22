import { Request, Response } from "express";
import {
  consultarExistenciaMultiple,
  consultarExistenciaProducto,
  testLogin,
} from "../../services/techsmart/techsmart.service";
import { handleTechSmartError } from "../../utils/techsmart.response";
import { logTechSmartService } from "../../utils/techsmart-logger.util";

export const testTechSmartLogin = async (_req: Request, res: Response) => {
  try {
    logTechSmartService("controller.testTechSmartLogin", "in", {});
    const data = await testLogin();
    logTechSmartService("controller.testTechSmartLogin", "out", data);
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
    logTechSmartService("controller.getExistenciaProductTechSmart", "in", {
      idProduct,
      idProductExt,
    });
    const data = await consultarExistenciaProducto({
      ...(idProduct ? { idProduct: Number(idProduct) } : {}),
      ...(idProductExt ? { idProductExt: String(idProductExt) } : {}),
      ...(sessionId ? { sessionId: String(sessionId) } : {}),
    });
    logTechSmartService("controller.getExistenciaProductTechSmart", "out", data);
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
    logTechSmartService("controller.getExistenciaProductsTechSmart", "in", {
      idProducts,
    });
    const data = await consultarExistenciaMultiple(
      Array.isArray(idProducts) ? idProducts.map(Number) : [],
      sessionId ? String(sessionId) : undefined,
    );
    logTechSmartService("controller.getExistenciaProductsTechSmart", "out", data);
    return res.status(200).json({ ok: true, data });
  } catch (error) {
    return handleTechSmartError(res, error);
  }
};
