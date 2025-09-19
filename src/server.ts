import express from "express";
import cors from "cors";
import dotenvFlow from "dotenv-flow";
import { Server } from "socket.io";
import http from "http";
import bodyParser from "body-parser";
import routesProducts from "./routes/products.route";
import { asyncProducts } from "./controllers/products.controller";
import { setupSocket } from "./socket/socket.handler";

dotenvFlow.config();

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

app.use("/api/v1/proveedores", routesProducts);

setInterval(() => asyncProducts(), 30000);

server.listen(process.env.SERVER_PORT, () => {
  console.log(
    `Server de proveedor1 running in the port ${process.env.SERVER_PORT}`
  );
});
