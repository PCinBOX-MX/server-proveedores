import "./config/loadEnv";
import "./config/validateKeyJwt";
import { filterAllowedOrigins } from "./utils/corsOrigins.util";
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
import routesInternalCache from "./routes/internal-cache.route";
import { setupSocket } from "./socket/socket.handler";
import { redisPing, closeRedisClient } from "./infra/redis/redis.client";
import {
  attachSocketRedisAdapter,
  closeSocketRedisAdapter,
} from "./infra/redis/socket-io.adapter";
import {
  startCatalogInvalidationSubscriber,
  stopCatalogInvalidationSubscriber,
} from "./infra/redis/catalog-invalidate.pubsub";
import { invalidateCatalogCache } from "./services/catalog-cache.service";
import { startFtpCatalogWarmScheduler } from "./services/ftp-catalog-cache.service";
import {
  installOperationalConsoleHooks,
  installProcessOperationalAlertHandlers,
} from "./utils/operational-console.util";
import {
  applySecurityBaseline,
  blockMaliciousProbePaths,
  catalogApiPathRateLimiter,
  globalRateLimiter,
  securityHeadersMiddleware,
  strictApiPathRateLimiter,
} from "./middleware/security.middleware";

installOperationalConsoleHooks("server-proveedores");
installProcessOperationalAlertHandlers("server-proveedores");

const app = express();
const server = http.createServer(app);

applySecurityBaseline(app);

const allowedOrigins = filterAllowedOrigins([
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
  "http://2.25.81.247:3004",
  "http://localhost:57822",
]);

app.use(securityHeadersMiddleware);
app.use(blockMaliciousProbePaths);
app.use(globalRateLimiter.middleware);
app.use(catalogApiPathRateLimiter);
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

app.get("/api/v1/health/redis", async (_req, res) => {
  const ok = await redisPing();
  res.status(ok ? 200 : 503).json({ ok, redis: ok ? "up" : "down" });
});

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
  routesInternalCache,
]);

const startServer = async () => {
  const redisOk = await redisPing();
  console.log(
    `[server-proveedores] Redis: ${redisOk ? "conectado" : "no disponible (fallback memoria)"}`,
  );

  await attachSocketRedisAdapter(io, "proveedores");

  await startCatalogInvalidationSubscriber(async (payload) => {
    await invalidateCatalogCache(
      payload.productId && payload.productId > 0
        ? { productId: payload.productId }
        : undefined,
    );
    console.log(
      `[redis][catalog-invalidate] Caché limpio (source=${payload.source ?? "n/a"} reason=${payload.reason ?? "n/a"} productId=${payload.productId ?? "all"})`,
    );
  });

  server.listen(process.env.PORT, () => {
    console.log(`Server de proveedor running in the port ${process.env.PORT}`);
    console.log(
      `[server-proveedores] Base de datos: ${getDatabaseHostLabel()}`,
    );
    startFtpCatalogWarmScheduler();
  });
};

process.on("SIGTERM", () => {
  void stopCatalogInvalidationSubscriber();
  void closeSocketRedisAdapter();
  void closeRedisClient();
});
process.on("SIGINT", () => {
  void stopCatalogInvalidationSubscriber();
  void closeSocketRedisAdapter();
  void closeRedisClient();
});

void startServer().catch((error) => {
  console.error("No fue posible iniciar server-proveedores", error);
  process.exit(1);
});
