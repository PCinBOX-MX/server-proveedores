"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.generateNumberFromUUID = generateNumberFromUUID;
exports.generateUniqueTrackingNumber = generateUniqueTrackingNumber;
const crypto_1 = __importDefault(require("crypto"));
const prismaClient_1 = require("../db/prismaClient");
function generateNumberFromUUID(length = 10) {
    const uuid = crypto_1.default.randomUUID();
    const numbersOnly = uuid.replace(/\D/g, "");
    return numbersOnly.slice(0, length);
}
async function generateUniqueTrackingNumber(length = 10) {
    for (let attempt = 0; attempt < 50; attempt++) {
        const candidate = generateNumberFromUUID(length);
        const existing = await prismaClient_1.prisma.shipments.findFirst({
            where: { trackingNumber: candidate },
        });
        if (!existing) {
            return candidate;
        }
    }
    throw new Error("No se pudo generar un número de guía único");
}
//# sourceMappingURL=shipping.utils.js.map