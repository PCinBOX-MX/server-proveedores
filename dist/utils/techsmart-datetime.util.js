"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getTechSmartPedidoDateTime = getTechSmartPedidoDateTime;
/** Fecha/hora local México para el atributo FechaPedido del XML TechSmart. */
function getTechSmartPedidoDateTime(date = new Date()) {
    const parts = new Intl.DateTimeFormat("en-GB", {
        timeZone: "America/Mexico_City",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false,
    }).formatToParts(date);
    const pick = (type) => parts.find((part) => part.type === type)?.value ?? "00";
    return `${pick("year")}-${pick("month")}-${pick("day")}T${pick("hour")}:${pick("minute")}:${pick("second")}`;
}
//# sourceMappingURL=techsmart-datetime.util.js.map