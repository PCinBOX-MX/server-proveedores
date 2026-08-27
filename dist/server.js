"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
require("./config/loadEnv");
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const loadEnv_1 = require("./config/loadEnv");
const socket_io_1 = require("socket.io");
const http_1 = __importDefault(require("http"));
const body_parser_1 = __importDefault(require("body-parser"));
const products_route_1 = __importDefault(require("./routes/products.route"));
const categori_route_1 = __importDefault(require("./routes/categori.route"));
const marca_route_1 = __importDefault(require("./routes/marca.route"));
const proveedores_route_1 = __importDefault(require("./routes/proveedores.route"));
const sales_route_1 = __importDefault(require("./routes/sales.route"));
const users_route_1 = __importDefault(require("./routes/users.route"));
const banners_route_1 = __importDefault(require("./routes/banners.route"));
const products_route_2 = __importDefault(require("./routes/techsmart/products.route"));
const orders_route_1 = __importDefault(require("./routes/techsmart/orders.route"));
const branches_route_1 = __importDefault(require("./routes/branches.route"));
const socket_handler_1 = require("./socket/socket.handler");
const redis_client_1 = require("./infra/redis/redis.client");
const operational_console_util_1 = require("./utils/operational-console.util");
const security_middleware_1 = require("./middleware/security.middleware");
(0, operational_console_util_1.installOperationalConsoleHooks)("server-proveedores");
(0, operational_console_util_1.installProcessOperationalAlertHandlers)("server-proveedores");
const app = (0, express_1.default)();
const server = http_1.default.createServer(app);
(0, security_middleware_1.applySecurityBaseline)(app);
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
app.use(security_middleware_1.securityHeadersMiddleware);
app.use(security_middleware_1.blockMaliciousProbePaths);
app.use(security_middleware_1.globalRateLimiter.middleware);
app.use(security_middleware_1.catalogApiPathRateLimiter);
app.use(security_middleware_1.strictApiPathRateLimiter);
app.use((0, cors_1.default)({
    origin: allowedOrigins,
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    credentials: true,
}));
app.use(express_1.default.urlencoded({ extended: false, limit: "50mb" }));
app.use(body_parser_1.default.json({ limit: "50mb" }));
const io = new socket_io_1.Server(server, {
    cors: {
        origin: allowedOrigins,
        credentials: true,
    },
    pingInterval: 25000,
    pingTimeout: 60000,
});
app.set("socketio", io);
(0, socket_handler_1.setupSocket)(io);
app.get("/api/v1/health/redis", async (_req, res) => {
    const ok = await (0, redis_client_1.redisPing)();
    res.status(ok ? 200 : 503).json({ ok, redis: ok ? "up" : "down" });
});
app.use("/api/v1", [
    products_route_1.default,
    categori_route_1.default,
    marca_route_1.default,
    proveedores_route_1.default,
    sales_route_1.default,
    users_route_1.default,
    banners_route_1.default,
    products_route_2.default,
    orders_route_1.default,
    branches_route_1.default,
]);
const startServer = async () => {
    const redisOk = await (0, redis_client_1.redisPing)();
    console.log(`[server-proveedores] Redis: ${redisOk ? "conectado" : "no disponible (fallback memoria)"}`);
    server.listen(process.env.PORT, () => {
        console.log(`Server de proveedor running in the port ${process.env.PORT}`);
        console.log(`[server-proveedores] Base de datos: ${(0, loadEnv_1.getDatabaseHostLabel)()}`);
    });
};
process.on("SIGTERM", () => {
    void (0, redis_client_1.closeRedisClient)();
});
process.on("SIGINT", () => {
    void (0, redis_client_1.closeRedisClient)();
});
void startServer().catch((error) => {
    console.error("No fue posible iniciar server-proveedores", error);
    process.exit(1);
});
//# sourceMappingURL=server.js.map