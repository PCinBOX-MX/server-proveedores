import { DefaultEventsMap, Server } from "socket.io";
import { setSocketInstance, processFrontEndData } from "./../services/webhook";

export const setupSocket = (
  io: Server<DefaultEventsMap, DefaultEventsMap, DefaultEventsMap, any>
) => {
  setSocketInstance(io);

  io.on("connection", (socket): void => {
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
