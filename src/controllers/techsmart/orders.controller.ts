import { Request, Response } from "express";
import multer from "multer";
import {
  crearPedido,
  obtenerDomiciliosEntrega,
  vincularGuiaPedido,
  consultarFacturaPedido,
} from "../../services/techsmart/techsmart.service";
import {
  facturarPedidoFromOrder,
  generarPedidoFromOrder,
  getTechsmartOrderStatus,
  previewPedidoFromOrder,
  relacionarGuiaFromOrder,
} from "../../services/techsmart/techsmart-order.service";
import { handleTechSmartError } from "../../utils/techsmart.response";

export const getDomiciliosEntregaTechSmart = async (
  req: Request,
  res: Response,
) => {
  try {
    const { sessionId } = req.body;
    const data = await obtenerDomiciliosEntrega(
      sessionId ? String(sessionId) : undefined,
    );
    return res.status(200).json({ ok: true, data });
  } catch (error) {
    return handleTechSmartError(res, error);
  }
};

export const generarPedidoTechSmart = async (req: Request, res: Response) => {
  try {
    const { xmlPedido, pedido, idProducts, sessionId } = req.body;
    const data = await crearPedido({
      ...(xmlPedido ? { xmlPedido: String(xmlPedido) } : {}),
      ...(pedido ? { pedido } : {}),
      ...(Array.isArray(idProducts)
        ? { idProducts: idProducts.map(Number) }
        : {}),
      ...(sessionId ? { sessionId: String(sessionId) } : {}),
    });
    return res.status(200).json({ ok: true, data });
  } catch (error) {
    return handleTechSmartError(res, error);
  }
};

export const relacionarGuiaPedidoTechSmart = async (
  req: Request,
  res: Response,
) => {
  try {
    const {
      folioPedido,
      guiaPedido,
      archivoPdfGuiaBase64,
      nombrePaqueteria,
      sessionId,
    } = req.body;

    const data = await vincularGuiaPedido({
      folioPedido: String(folioPedido),
      guiaPedido: String(guiaPedido),
      archivoPdfGuiaBase64: String(archivoPdfGuiaBase64),
      nombrePaqueteria: String(nombrePaqueteria),
      ...(sessionId ? { sessionId: String(sessionId) } : {}),
    });

    return res.status(200).json({ ok: true, data });
  } catch (error) {
    return handleTechSmartError(res, error);
  }
};

export const facturarPedidoTechSmart = async (req: Request, res: Response) => {
  try {
    const { folioPedido, sessionId } = req.body;
    const data = await consultarFacturaPedido(
      String(folioPedido),
      sessionId ? String(sessionId) : undefined,
    );
    return res.status(200).json({ ok: true, data });
  } catch (error) {
    return handleTechSmartError(res, error);
  }
};

export const previewPedidoOrdenTechSmart = async (
  req: Request,
  res: Response,
) => {
  try {
    const { idOrder } = req.params;
    const data = await previewPedidoFromOrder(Number(idOrder), req.body || {});
    return res.status(200).json({ ok: true, data });
  } catch (error) {
    return handleTechSmartError(res, error);
  }
};

export const generarPedidoOrdenTechSmart = async (
  req: Request,
  res: Response,
) => {
  try {
    const { idOrder } = req.body;
    const data = await generarPedidoFromOrder(Number(idOrder), req.body || {});
    return res.status(200).json({ ok: true, data });
  } catch (error) {
    return handleTechSmartError(res, error);
  }
};

export const relacionarGuiaOrdenTechSmart = async (
  req: Request,
  res: Response,
) => {
  try {
    const { idOrder, guiaPedido, nombrePaqueteria, sessionId } = req.body;
    const pdfFromFile = (req as Request & { file?: Express.Multer.File }).file
      ?.buffer?.toString("base64");
    const pdfFromBody = req.body.archivoPdfGuiaBase64;

    const data = await relacionarGuiaFromOrder({
      idOrder: Number(idOrder),
      archivoPdfGuiaBase64: String(pdfFromFile || pdfFromBody || ""),
      ...(guiaPedido ? { guiaPedido: String(guiaPedido) } : {}),
      ...(nombrePaqueteria
        ? { nombrePaqueteria: String(nombrePaqueteria) }
        : {}),
      ...(sessionId ? { sessionId: String(sessionId) } : {}),
    });

    return res.status(200).json({ ok: true, data });
  } catch (error) {
    return handleTechSmartError(res, error);
  }
};

export const facturarPedidoOrdenTechSmart = async (
  req: Request,
  res: Response,
) => {
  try {
    const { idOrder, sessionId } = req.body;
    const data = await facturarPedidoFromOrder(
      Number(idOrder),
      sessionId ? String(sessionId) : undefined,
    );
    return res.status(200).json({ ok: true, data });
  } catch (error) {
    return handleTechSmartError(res, error);
  }
};

export const getEstadoOrdenTechSmart = async (req: Request, res: Response) => {
  try {
    const { idOrder } = req.params;
    const data = await getTechsmartOrderStatus(Number(idOrder));
    return res.status(200).json({ ok: true, data });
  } catch (error) {
    return handleTechSmartError(res, error);
  }
};
