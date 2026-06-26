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

const router = Router();
const upload = multer({ storage: multer.memoryStorage() });

router.post(
  "/getDomiciliosEntregaTechSmart",
  MiddleAuthRoute,
  getDomiciliosEntregaTechSmart,
);
router.post("/generarPedidoTechSmart", MiddleAuthRoute, generarPedidoTechSmart);
router.post(
  "/relacionarGuiaPedidoTechSmart",
  MiddleAuthRoute,
  relacionarGuiaPedidoTechSmart,
);
router.post(
  "/facturarPedidoTechSmart",
  MiddleAuthRoute,
  facturarPedidoTechSmart,
);
router.post(
  "/guardarNumOrdenCompraOrdenTechSmart",
  MiddleAuthRoute,
  guardarNumOrdenCompraOrdenTechSmart,
);
router.post(
  "/generarPedidoOrdenTechSmart",
  MiddleAuthRoute,
  generarPedidoOrdenTechSmart,
);
router.post(
  "/previewPedidoOrdenTechSmart/:idOrder",
  MiddleAuthRoute,
  previewPedidoOrdenTechSmart,
);
router.get(
  "/getEstadoOrdenTechSmart/:idOrder",
  MiddleAuthRoute,
  getEstadoOrdenTechSmart,
);
router.post(
  "/relacionarGuiaOrdenTechSmart",
  MiddleAuthRoute,
  upload.single("pdfGuia"),
  relacionarGuiaOrdenTechSmart,
);
router.post(
  "/relacionarGuiaUnidadOrdenTechSmart",
  MiddleAuthRoute,
  upload.single("pdfGuia"),
  relacionarGuiaUnidadOrdenTechSmart,
);
router.post(
  "/facturarPedidoOrdenTechSmart",
  MiddleAuthRoute,
  facturarPedidoOrdenTechSmart,
);

export default router;
