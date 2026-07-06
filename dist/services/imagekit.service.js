"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
require("../config/loadEnv");
const imagekit_1 = __importDefault(require("imagekit"));
let imagekitClient = null;
function getImageKitClient() {
    if (imagekitClient)
        return imagekitClient;
    const publicKey = process.env.IMAGEKIT_PUBLICKEY?.trim();
    const privateKey = process.env.IMAGEKIT_PRIVATEKEY?.trim();
    const urlEndpoint = process.env.IMAGEKIT_URLENDPOINT?.trim();
    if (!publicKey || !privateKey || !urlEndpoint) {
        throw new Error("ImageKit no configurado: faltan IMAGEKIT_PUBLICKEY, IMAGEKIT_PRIVATEKEY o IMAGEKIT_URLENDPOINT");
    }
    imagekitClient = new imagekit_1.default({
        publicKey,
        privateKey,
        urlEndpoint,
    });
    return imagekitClient;
}
const imagekit = new Proxy({}, {
    get(_target, prop) {
        const client = getImageKitClient();
        const value = client[prop];
        if (typeof value === "function") {
            return value.bind(client);
        }
        return value;
    },
});
exports.default = imagekit;
//# sourceMappingURL=imagekit.service.js.map