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
// import { asyncProducts } from "./controllers/products.controller";
import { setupSocket } from "./socket/socket.handler";

dotenv.config({ path: ".env.prod" });

const app = express();
const server = http.createServer(app);

app.use(
  cors({
    origin: [
      "https://pcinbox-client.vercel.app",
      "http://localhost:3000",
      "http://localhost:3001",
      "https://www.pcinbox.com.mx",
      "https://pcinbox-admin.vercel.app",
    ],
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    credentials: true,
  })
);
app.use(express.urlencoded({ extended: false }));
app.use(bodyParser.json());

const io = new Server(server, {
  cors: {
    origin: [
      "https://pcinbox-client.vercel.app",
      "http://localhost:3000",
      "http://localhost:3001",
      "https://www.pcinbox.com.mx",
      "https://pcinbox-admin.vercel.app",
    ],
    credentials: true,
  },
});
app.set("socketio", io);

setupSocket(io);

app.use("/api/v1", [
  routesProducts,
  routesCategori,
  routesMarca,
  routesProveedores,
  routesSales,
]);
// app.use("/api/v1", routesCategori);
// app.use("/api/v1", routesMarca);

// setInterval(() => asyncProducts(), 30000);

server.listen(process.env.PORT, () => {
  console.log(`Server de proveedor running in the port ${process.env.PORT}`);
});
