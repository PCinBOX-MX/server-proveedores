"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const dotenv_1 = __importDefault(require("dotenv"));
const socket_io_1 = require("socket.io");
const http_1 = __importDefault(require("http"));
const body_parser_1 = __importDefault(require("body-parser"));
const products_route_1 = __importDefault(require("./routes/products.route"));
const categori_route_1 = __importDefault(require("./routes/categori.route"));
const marca_route_1 = __importDefault(require("./routes/marca.route"));
const proveedores_route_1 = __importDefault(require("./routes/proveedores.route"));
const sales_route_1 = __importDefault(require("./routes/sales.route"));
const product_route_1 = __importDefault(require("./routes/techsmart/product.route"));
// import { asyncProducts } from "./controllers/products.controller";
const socket_handler_1 = require("./socket/socket.handler");
dotenv_1.default.config({ path: ".env.prod" });
const app = (0, express_1.default)();
const server = http_1.default.createServer(app);
const allowedOrigins = [
    "http://localhost:3000",
    "https://pcinbox-client.netlify.app",
    "https://434170b7afe4.ngrok-free.app",
    "https://pcinbox-client-fgmohbbf2-alejandro-paredes-sotos-projects.vercel.app",
    "https://pcinbox-client.vercel.app",
    "http://localhost:3001",
    "https://www.pcinbox.com.mx",
    "https://pcinbox-admin.vercel.app",
];
app.use((0, cors_1.default)({
    origin: allowedOrigins,
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    credentials: true,
}));
app.use(express_1.default.urlencoded({ extended: false }));
app.use(body_parser_1.default.json());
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
app.use("/api/v1", [
    products_route_1.default,
    categori_route_1.default,
    marca_route_1.default,
    proveedores_route_1.default,
    sales_route_1.default,
    product_route_1.default,
]);
// async function init() {
//   (async () => {
//     const url =
//       "https://ddtech.mx/producto/procesador-amd-ryzen-5-8500g-5-0-ghz-6-nucleos-socket-am5-amd-radeon-740m-graphics-8000-series-100-100000931box?id=14550";
//     const res = await fetch(url);
//     const html = await res.text();
//     const m = html.match(/Cantidad[:\s]*([0-9]+)/i);
//     console.log(m);
//     if (m) {
//       console.log("Stock encontrado:", Number(m[1]));
//     } else {
//       console.log("No se encontró 'Disponibilidad' en el HTML.");
//     }
//   })();
// }
// init();
// initConFTP();
server.listen(process.env.PORT, () => {
    console.log(`Server de proveedor running in the port ${process.env.PORT}`);
});
//# sourceMappingURL=server.js.map