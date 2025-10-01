"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.processFrontEndData = exports.processWebHookData = exports.setSocketInstance = void 0;
let io;
const setSocketInstance = (ioInstance) => {
    io = ioInstance;
};
exports.setSocketInstance = setSocketInstance;
const processWebHookData = (data) => {
    if (io) {
        io.emit("nuevo-dato", data);
    }
    else {
        console.log("Socket.io no configurado");
    }
};
exports.processWebHookData = processWebHookData;
const processFrontEndData = (data, nameEvent) => {
    if (io) {
        io.emit(nameEvent, data);
    }
};
exports.processFrontEndData = processFrontEndData;
//# sourceMappingURL=webhook.js.map