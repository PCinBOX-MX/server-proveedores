import "./config/loadEnv";
import express from "express";
import cors from "cors";
import { getDatabaseHostLabel } from "./config/loadEnv";
import { Server } from "socket.io";
import http from "http";
import bodyParser from "body-parser";
import routesProducts from "./routes/products.route";
import routesCategori from "./routes/categori.route";
import routesMarca from "./routes/marca.route";
import routesProveedores from "./routes/proveedores.route";
import routesSales from "./routes/sales.route";
import routesUsers from "./routes/users.route";
import routesBanners from "./routes/banners.route";
import routesTechSmartProducts from "./routes/techsmart/products.route";
import routesTechSmartOrders from "./routes/techsmart/orders.route";
import routesBranches from "./routes/branches.route";
import { setupSocket } from "./socket/socket.handler";
import {
  installOperationalConsoleHooks,
  installProcessOperationalAlertHandlers,
} from "./utils/operational-console.util";
import {
  applySecurityBaseline,
  blockMaliciousProbePaths,
  globalRateLimiter,
  securityHeadersMiddleware,
  strictApiPathRateLimiter,
} from "./middleware/security.middleware";
import { ensureSoftwareCategory } from "./services/software-category.service";

installOperationalConsoleHooks("server-proveedores");
installProcessOperationalAlertHandlers("server-proveedores");

const app = express();
const server = http.createServer(app);

applySecurityBaseline(app);

const allowedOrigins = [
  "http://localhost:3000",
  "http://127.0.0.1:3000",
  "https://pcinbox-client.netlify.app",
  "https://434170b7afe4.ngrok-free.app",
  "https://pcinbox-client-fgmohbbf2-alejandro-paredes-sotos-projects.vercel.app",
  "https://pcinbox-client.vercel.app",
  "http://localhost:3001",
  "http://127.0.0.1:3001",
  "https://www.pcinbox.com.mx",
  "https://pcinbox-admin.vercel.app",
  "https://22c0209a8f30.ngrok-free.app",
  "http://192.168.0.107:3000",
  "https://colt-fierce-eugena.ngrok-free.dev",
  "https://interpervasive-unbotanical-kinsley.ngrok-free.dev",
  "https://bd26-177-245-224-110.ngrok-free.app",
  "https://certainly-slackness-treble.ngrok-free.dev",
  "http://2.25.81.247:8080",
  "http://2.25.81.247",
  "https://admin-qa.pcinbox.com.mx",
  "https://client-qa.pcinbox.com.mx",
  "https://admon.pcinbox.com.mx",
  "http://2.25.81.247:3004"
];

app.use(securityHeadersMiddleware);
app.use(blockMaliciousProbePaths);
app.use(globalRateLimiter.middleware);
app.use(strictApiPathRateLimiter);

app.use(
  cors({
    origin: allowedOrigins,
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    credentials: true,
  }),
);
app.use(express.urlencoded({ extended: false, limit: "50mb" }));
app.use(bodyParser.json({ limit: "50mb" }));

const io = new Server(server, {
  cors: {
    origin: allowedOrigins,
    credentials: true,
  },
  pingInterval: 25000,
  pingTimeout: 60000,
});
app.set("socketio", io);

setupSocket(io);

app.use("/api/v1", [
  routesProducts,
  routesCategori,
  routesMarca,
  routesProveedores,
  routesSales,
  routesUsers,
  routesBanners,
  routesTechSmartProducts,
  routesTechSmartOrders,
  routesBranches,
]);

const startServer = async () => {
 
  server.listen(process.env.PORT, () => {
    console.log(`Server de proveedor running in the port ${process.env.PORT}`);
    console.log(`[server-proveedores] Base de datos: ${getDatabaseHostLabel()}`);
  });
};

void startServer().catch((error) => {
  console.error("No fue posible iniciar server-proveedores", error);
  process.exit(1);
});
