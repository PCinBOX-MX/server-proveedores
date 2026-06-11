"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.setupSocket = void 0;
const webhook_1 = require("./../services/webhook");
const setupSocket = (io) => {
    (0, webhook_1.setSocketInstance)(io);
    io.on("connection", (socket) => {
        console.log("cliente conectado a socket proveedores");
        // socket.on("data-from-frontend", (data) => {
        //   console.log("dato obtenido desde el front end");
        //   processFrontEndData(data);
        // });
        socket.on("updateReservationStatus", (data) => {
            console.log("Retransmitiendo actualizacion de reserva:", data);
            socket.broadcast.emit("reservationStatusUpdated", data);
        });
        socket.on("disconnect", () => {
            console.log("cliente desconectado");
        });
    });
};
exports.setupSocket = setupSocket;
//# sourceMappingURL=socket.handler.js.map