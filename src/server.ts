import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { Server } from "socket.io";
import http from "http";
import bodyParser from "body-parser";
import routesProducts from "./routes/products.route";
import routesCategori from "./routes/categori.route";
import routesMarca from "./routes/marca.route";
import { asyncProducts } from "./controllers/products.controller";
import { setupSocket } from "./socket/socket.handler";

dotenv.config({ path: ".env.local" });

const app = express();
const server = http.createServer(app);

app.use(
  cors({
    origin: ["https://pcinbox-client.vercel.app", "http://localhost:3000"],
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
  })
);
app.use(express.urlencoded({ extended: false }));
app.use(bodyParser.json());

const io = new Server(server, {
  cors: {
    origin: ["https://pcinbox-client.vercel.app", "http://localhost:3000"],
  },
});
app.set("socketio", io);

setupSocket(io);

app.use("/api/v1", routesProducts);
app.use("/api/v1", routesCategori);
app.use("/api/v1", routesMarca);

setInterval(() => asyncProducts(), 30000);

server.listen(process.env.SERVER_PORT, () => {
  console.log(
    `Server de proveedor1 running in the port ${process.env.SERVER_PORT}`
  );
});
