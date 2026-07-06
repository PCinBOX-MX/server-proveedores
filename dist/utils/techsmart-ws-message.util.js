"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.humanizeTechSmartWsMessage = humanizeTechSmartWsMessage;
function isProductLikeMsg(value) {
    if (!value || typeof value !== "object")
        return false;
    const o = value;
    return ("CodFabricante" in o ||
        "CveProductoTMM" in o ||
        "Existencia" in o ||
        "GDL" in o);
}
function readStock(value) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : 0;
}
function describeProduct(msg) {
    const desc = String(msg.Descripcion || "").trim();
    const sku = String(msg.CodFabricante || msg.CveProductoTMM || "").trim();
    return desc || sku || "producto TechSmart";
}
function humanizeTechSmartWsMessage(msg) {
    if (typeof msg === "string" && msg.trim()) {
        const trimmed = msg.trim();
        const stockMatch = trimmed.match(/producto\s+(\S+)\s+no cuenta con suficiente existencia/i);
        if (stockMatch) {
            return (`Sin existencia suficiente en TechSmart para ${stockMatch[1]} ` +
                `(almacén GDL). El catálogo WS no tiene stock para completar el pedido.`);
        }
        if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
            try {
                return humanizeTechSmartWsMessage(JSON.parse(trimmed));
            }
            catch {
                return trimmed;
            }
        }
        return trimmed;
    }
    if (msg == null) {
        return "Error en la respuesta del webservice TechSmart";
    }
    if (isProductLikeMsg(msg)) {
        const label = describeProduct(msg);
        const sku = String(msg.CodFabricante || "").trim();
        const cveTmm = String(msg.CveProductoTMM || "").trim();
        const gdl = readStock(msg.GDL);
        const cdmx = readStock(msg.CDMX);
        const existencia = readStock(msg.Existencia);
        const totalStock = existencia > 0 ? existencia : gdl + cdmx;
        if (!cveTmm) {
            const queriedKey = sku || "desconocida";
            return (`La clave "${queriedKey}" no está en el catálogo WS TechSmart de tu cuenta ` +
                `(DEV). El producto puede existir en el FTP pero aún no en el webservice de pruebas. ` +
                `En local se usará stock de BD si está disponible.`);
        }
        if (totalStock <= 0) {
            return `Sin existencia en TechSmart para ${label} (GDL: ${gdl}, CDMX: ${cdmx}). No se puede generar el pedido hasta que haya stock.`;
        }
        const precio = readStock(msg.Precio);
        if (precio <= 0) {
            return `TechSmart no devolvió precio válido para ${label}. Contacta a TechSmart o revisa la clave del producto.`;
        }
    }
    if (typeof msg === "object") {
        try {
            return JSON.stringify(msg);
        }
        catch {
            return "Error en la respuesta del webservice TechSmart";
        }
    }
    return String(msg);
}
//# sourceMappingURL=techsmart-ws-message.util.js.map