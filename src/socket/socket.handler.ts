import { DefaultEventsMap, Server } from "socket.io";
import { setSocketInstance } from "./../services/webhook";

export const setupSocket = (
  io: Server<DefaultEventsMap, DefaultEventsMap, DefaultEventsMap, any>
) => {
  setSocketInstance(io);

  io.on("connection", (socket): void => {
    socket.on("updateReservationStatus", (data) => {
      socket.broadcast.emit("reservationStatusUpdated", data);
    });
  });
};
