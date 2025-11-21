import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { Server } from "socket.io";
import http from "http";
import bodyParser from "body-parser";
import routesProducts from "./routes/products.route";
import routesCategori from "./routes/categori.route";
import routesMarca from "./routes/marca.route";
import routesProveedores from "./routes/proveedores.route";
import routesSales from "./routes/sales.route";
import routesTechSmart from "./routes/techsmart/product.route";
// import { asyncProducts } from "./controllers/products.controller";
import { setupSocket } from "./socket/socket.handler";

dotenv.config({ path: ".env.prod" });

const app = express();
const server = http.createServer(app);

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

app.use(
  cors({
    origin: allowedOrigins,
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    credentials: true,
  })
);
app.use(express.urlencoded({ extended: false }));
app.use(bodyParser.json());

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
  routesTechSmart,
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
