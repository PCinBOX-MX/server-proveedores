type TechSmartProductMsg = {
  CveProductoTMM?: string | null;
  CodFabricante?: string | null;
  Descripcion?: string | null;
  Moneda?: string | null;
  Marca?: string | null;
  Precio?: string | number | null;
  Existencia?: string | number | null;
  GDL?: string | number | null;
  CDMX?: string | number | null;
  codigoUPC?: string | null;
  codigoEAN?: string | null;
};

function isProductLikeMsg(value: unknown): value is TechSmartProductMsg {
  if (!value || typeof value !== "object") return false;
  const o = value as Record<string, unknown>;
  return (
    "CodFabricante" in o ||
    "CveProductoTMM" in o ||
    "Existencia" in o ||
    "GDL" in o
  );
}

function readStock(value: string | number | null | undefined): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function describeProduct(msg: TechSmartProductMsg): string {
  const desc = String(msg.Descripcion || "").trim();
  const sku = String(msg.CodFabricante || msg.CveProductoTMM || "").trim();
  return desc || sku || "producto TechSmart";
}

export function humanizeTechSmartWsMessage(msg: unknown): string {
  if (typeof msg === "string" && msg.trim()) {
    const trimmed = msg.trim();
    const stockMatch = trimmed.match(
      /producto\s+(\S+)\s+no cuenta con suficiente existencia/i,
    );
    if (stockMatch) {
      return (
        `Sin existencia suficiente en TechSmart para ${stockMatch[1]} ` +
        `(almacén GDL). El catálogo WS no tiene stock para completar el pedido.`
      );
    }

    if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
      try {
        return humanizeTechSmartWsMessage(JSON.parse(trimmed));
      } catch {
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
      return (
        `La clave "${queriedKey}" no está en el catálogo WS TechSmart de tu cuenta ` +
        `(DEV). El producto puede existir en el FTP pero aún no en el webservice de pruebas. ` +
        `En local se usará stock de BD si está disponible.`
      );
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
    } catch {
      return "Error en la respuesta del webservice TechSmart";
    }
  }

  return String(msg);
}
