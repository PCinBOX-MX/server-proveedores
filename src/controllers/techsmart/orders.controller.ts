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
  saveNumOrdenCompraForOrder,
} from "../../services/techsmart/techsmart-order.service";
import { relacionarGuiaUnidad } from "../../services/techsmart/techsmart-guides.service";
import { handleTechSmartError } from "../../utils/techsmart.response";
import { logTechSmartService } from "../../utils/techsmart-logger.util";

export const getDomiciliosEntregaTechSmart = async (
  req: Request,
  res: Response,
) => {
  try {
    const { sessionId } = req.body;
    logTechSmartService("controller.getDomiciliosEntregaTechSmart", "in", {
      sessionId,
    });
    const data = await obtenerDomiciliosEntrega(
      sessionId ? String(sessionId) : undefined,
    );
    logTechSmartService("controller.getDomiciliosEntregaTechSmart", "out", data);
    return res.status(200).json({ ok: true, data });
  } catch (error) {
    return handleTechSmartError(res, error);
  }
};

export const generarPedidoTechSmart = async (req: Request, res: Response) => {
  try {
    const { xmlPedido, pedido, idProducts, sessionId } = req.body;
    logTechSmartService("controller.generarPedidoTechSmart", "in", {
      idProducts,
      hasXml: Boolean(xmlPedido),
    });
    const data = await crearPedido({
      ...(xmlPedido ? { xmlPedido: String(xmlPedido) } : {}),
      ...(pedido ? { pedido } : {}),
      ...(Array.isArray(idProducts)
        ? { idProducts: idProducts.map(Number) }
        : {}),
      ...(sessionId ? { sessionId: String(sessionId) } : {}),
    });
    logTechSmartService("controller.generarPedidoTechSmart", "out", data);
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

    logTechSmartService("controller.relacionarGuiaPedidoTechSmart", "in", {
      folioPedido,
      guiaPedido,
      nombrePaqueteria,
    });

    const data = await vincularGuiaPedido({
      folioPedido: String(folioPedido),
      guiaPedido: String(guiaPedido),
      archivoPdfGuiaBase64: String(archivoPdfGuiaBase64),
      nombrePaqueteria: String(nombrePaqueteria),
      ...(sessionId ? { sessionId: String(sessionId) } : {}),
    });

    logTechSmartService("controller.relacionarGuiaPedidoTechSmart", "out", data);
    return res.status(200).json({ ok: true, data });
  } catch (error) {
    return handleTechSmartError(res, error);
  }
};

export const facturarPedidoTechSmart = async (req: Request, res: Response) => {
  try {
    const { folioPedido, sessionId } = req.body;
    logTechSmartService("controller.facturarPedidoTechSmart", "in", {
      folioPedido,
    });
    const data = await consultarFacturaPedido(
      String(folioPedido),
      sessionId ? String(sessionId) : undefined,
    );
    logTechSmartService("controller.facturarPedidoTechSmart", "out", data);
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
    logTechSmartService("controller.previewPedidoOrdenTechSmart", "in", {
      idOrder,
      body: req.body,
    });
    const data = await previewPedidoFromOrder(Number(idOrder), req.body || {});
    logTechSmartService("controller.previewPedidoOrdenTechSmart", "out", {
      idOrder: data.idOrder,
      idProducts: data.idProducts,
    });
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
    logTechSmartService("controller.generarPedidoOrdenTechSmart", "in", {
      idOrder,
      body: req.body,
    });
    const data = await generarPedidoFromOrder(Number(idOrder), req.body || {});
    logTechSmartService("controller.generarPedidoOrdenTechSmart", "out", data);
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

    logTechSmartService("controller.relacionarGuiaOrdenTechSmart", "in", {
      idOrder,
      guiaPedido,
      nombrePaqueteria,
    });

    const data = await relacionarGuiaFromOrder({
      idOrder: Number(idOrder),
      archivoPdfGuiaBase64: String(pdfFromFile || pdfFromBody || ""),
      ...(guiaPedido ? { guiaPedido: String(guiaPedido) } : {}),
      ...(nombrePaqueteria
        ? { nombrePaqueteria: String(nombrePaqueteria) }
        : {}),
      ...(sessionId ? { sessionId: String(sessionId) } : {}),
    });

    logTechSmartService("controller.relacionarGuiaOrdenTechSmart", "out", data);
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
    logTechSmartService("controller.facturarPedidoOrdenTechSmart", "in", {
      idOrder,
    });
    const data = await facturarPedidoFromOrder(
      Number(idOrder),
      sessionId ? String(sessionId) : undefined,
    );
    logTechSmartService("controller.facturarPedidoOrdenTechSmart", "out", data);
    return res.status(200).json({ ok: true, data });
  } catch (error) {
    return handleTechSmartError(res, error);
  }
};

export const relacionarGuiaUnidadOrdenTechSmart = async (
  req: Request,
  res: Response,
) => {
  try {
    const {
      idTechsmartGuide,
      guiaPedido,
      nombrePaqueteria,
      techsmartReference,
      sessionId,
      recipientName,
    } = req.body;
    const pdfFromFile = (req as Request & { file?: Express.Multer.File }).file
      ?.buffer?.toString("base64");
    const pdfFromBody = req.body.archivoPdfGuiaBase64;

    logTechSmartService("controller.relacionarGuiaUnidadOrdenTechSmart", "in", {
      idTechsmartGuide,
      guiaPedido,
      nombrePaqueteria,
      techsmartReference,
    });

    const data = await relacionarGuiaUnidad({
      idTechsmartGuide: Number(idTechsmartGuide),
      ...(guiaPedido ? { guiaPedido: String(guiaPedido) } : {}),
      ...(nombrePaqueteria ? { nombrePaqueteria: String(nombrePaqueteria) } : {}),
      ...(techsmartReference
        ? { techsmartReference: String(techsmartReference) }
        : {}),
      ...(recipientName ? { recipientName: String(recipientName) } : {}),
      ...(pdfFromFile || pdfFromBody
        ? { archivoPdfGuiaBase64: String(pdfFromFile || pdfFromBody).replace(/^data:([A-Za-z-+/]+);base64,/, "") }
        : {}),
      ...(sessionId ? { sessionId: String(sessionId) } : {}),
    });

    const status = await getTechsmartOrderStatus(Number(data.idOrder));

    logTechSmartService("controller.relacionarGuiaUnidadOrdenTechSmart", "out", data);
    return res.status(200).json({
      ok: true,
      data: {
        guide: data,
        techsmartOrder: status.techsmartOrder,
        guides: status.guides,
        guidesSummary: status.guidesSummary,
      },
    });
  } catch (error) {
    return handleTechSmartError(res, error);
  }
};

export const guardarNumOrdenCompraOrdenTechSmart = async (
  req: Request,
  res: Response,
) => {
  try {
    const { idOrder, numOrdenCompra } = req.body;
    logTechSmartService("controller.guardarNumOrdenCompraOrdenTechSmart", "in", {
      idOrder,
      numOrdenCompra,
    });
    const data = await saveNumOrdenCompraForOrder(
      Number(idOrder),
      String(numOrdenCompra || ""),
    );
    logTechSmartService("controller.guardarNumOrdenCompraOrdenTechSmart", "out", data);
    return res.status(200).json({ ok: true, data });
  } catch (error) {
    return handleTechSmartError(res, error);
  }
};

export const getEstadoOrdenTechSmart = async (req: Request, res: Response) => {
  try {
    const { idOrder } = req.params;
    logTechSmartService("controller.getEstadoOrdenTechSmart", "in", { idOrder });
    const data = await getTechsmartOrderStatus(Number(idOrder));
    logTechSmartService("controller.getEstadoOrdenTechSmart", "out", data);
    return res.status(200).json({ ok: true, data });
  } catch (error) {
    return handleTechSmartError(res, error);
  }
};
