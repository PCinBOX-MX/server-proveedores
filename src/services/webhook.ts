import { DefaultEventsMap, Server } from "socket.io";

let io: Server<DefaultEventsMap, DefaultEventsMap, DefaultEventsMap, any>;

export const setSocketInstance = (
  ioInstance: Server<DefaultEventsMap, DefaultEventsMap, DefaultEventsMap, any>
) => {
  io = ioInstance;
};

export const processWebHookData = (data: any) => {
  if (io!) {
    io.emit("nuevo-dato", data);
  } else {
    console.log("Socket.io no configurado");
  }
};

export const processFrontEndData = (data: any, nameEvent: string) => {
  if (io!) {
    io.emit(nameEvent, data);
  }
};
