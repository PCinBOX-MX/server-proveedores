"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const axios_1 = __importDefault(require("axios"));
const dotenv_1 = __importDefault(require("dotenv"));
dotenv_1.default.config({ path: ".env.prod" });
const clientDico = axios_1.default.create({
    baseURL: process.env?.BASE_URL_API_DICOTECH || "",
    headers: {
        "Content-Type": "application/json",
    },
});
clientDico.interceptors.request.use((config) => {
    if (config.data) {
        config.data = {
            headers: {
                auth: {
                    user_key: process.env.CLAVE_DICOTECH || "",
                    password: process.env.PASSWORD_DICOTECH || "",
                },
                ...config.data.headers,
            },
            ...config.data.request,
        };
    }
    return config;
}, (error) => {
    return Promise.reject(error);
});
exports.default = clientDico;
//# sourceMappingURL=dicotech.js.map