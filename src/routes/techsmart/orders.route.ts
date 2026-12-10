import { Router } from "express";
import multer from "multer";
import { MiddleAuthRoute } from "../../middleware/index.middleware";
import {
  facturarPedidoOrdenTechSmart,
  facturarPedidoTechSmart,
  generarPedidoOrdenTechSmart,
  generarPedidoTechSmart,
  getDomiciliosEntregaTechSmart,
  getEstadoOrdenTechSmart,
  guardarNumOrdenCompraOrdenTechSmart,
  previewPedidoOrdenTechSmart,
  relacionarGuiaOrdenTechSmart,
  relacionarGuiaUnidadOrdenTechSmart,
  relacionarGuiaPedidoTechSmart,
} from "../../controllers/techsmart/orders.controller";

import { MiddleStaffRoute } from "../../middleware/staff.middleware";
const router = Router();
const upload = multer({ storage: multer.memoryStorage() });

router.post(
  "/getDomiciliosEntregaTechSmart",
  MiddleAuthRoute, MiddleStaffRoute,
  getDomiciliosEntregaTechSmart,
);
router.post("/generarPedidoTechSmart", MiddleAuthRoute, MiddleStaffRoute, generarPedidoTechSmart);
router.post(
  "/relacionarGuiaPedidoTechSmart",
  MiddleAuthRoute, MiddleStaffRoute,
  relacionarGuiaPedidoTechSmart,
);
router.post(
  "/facturarPedidoTechSmart",
  MiddleAuthRoute, MiddleStaffRoute,
  facturarPedidoTechSmart,
);
router.post(
  "/guardarNumOrdenCompraOrdenTechSmart",
  MiddleAuthRoute, MiddleStaffRoute,
  guardarNumOrdenCompraOrdenTechSmart,
);
router.post(
  "/generarPedidoOrdenTechSmart",
  MiddleAuthRoute, MiddleStaffRoute,
  generarPedidoOrdenTechSmart,
);
router.post(
  "/previewPedidoOrdenTechSmart/:idOrder",
  MiddleAuthRoute, MiddleStaffRoute,
  previewPedidoOrdenTechSmart,
);
router.get(
  "/getEstadoOrdenTechSmart/:idOrder",
  MiddleAuthRoute, MiddleStaffRoute,
  getEstadoOrdenTechSmart,
);
router.post(
  "/relacionarGuiaOrdenTechSmart",
  MiddleAuthRoute, MiddleStaffRoute,
  upload.single("pdfGuia"),
  relacionarGuiaOrdenTechSmart,
);
router.post(
  "/relacionarGuiaUnidadOrdenTechSmart",
  MiddleAuthRoute, MiddleStaffRoute,
  upload.single("pdfGuia"),
  relacionarGuiaUnidadOrdenTechSmart,
);
router.post(
  "/facturarPedidoOrdenTechSmart",
  MiddleAuthRoute, MiddleStaffRoute,
  facturarPedidoOrdenTechSmart,
);

export default router;
