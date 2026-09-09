import axios from "axios";

export type DeliveryStatusEmailParams = {
  orderId: number;
  status: string;
  idShipment?: number | null;
  idSale?: number | null;
};

export function isDeliveryEmailAutoEnabled(): boolean {
  return process.env.DELIVERY_EMAIL_AUTO_ENABLED === "true";
}

function resolvePasarelaDeliveryEmailUrl(): string {
  const base =
    process.env.BASE_URL_PASARELA_ALERTS?.trim() ||
    process.env.BASE_URL_PASARELA?.trim() ||
    "http://localhost:8009";

  return `${base.replace(/\/$/, "")}/api/v1/internal/delivery-status-email`;
}

function resolveInternalKey(): string {
  return (
    process.env.DELIVERY_EMAIL_INTERNAL_KEY?.trim() ||
    process.env.OPERATIONAL_ALERT_INTERNAL_KEY?.trim() ||
    ""
  );
}

export async function notifyDeliveryStatusEmail(
  params: DeliveryStatusEmailParams,
): Promise<void> {
  const internalKey = resolveInternalKey();
  if (!internalKey) {
    console.warn(
      "[delivery-email] DELIVERY_EMAIL_INTERNAL_KEY / OPERATIONAL_ALERT_INTERNAL_KEY no configurado; correo no solicitado",
    );
    return;
  }

  const orderId = Number(params.orderId);
  if (!Number.isFinite(orderId) || orderId <= 0) return;

  await axios.post(
    resolvePasarelaDeliveryEmailUrl(),
    {
      orderId,
      status: String(params.status || "").trim(),
      ...(params.idShipment != null ? { idShipment: params.idShipment } : {}),
      ...(params.idSale != null ? { idSale: params.idSale } : {}),
    },
    {
      headers: {
        "x-delivery-email-key": internalKey,
        "Content-Type": "application/json",
      },
      timeout: Number(process.env.DELIVERY_EMAIL_HTTP_TIMEOUT_MS || 15000),
    },
  );
}

export function notifyDeliveryStatusEmailFireAndForget(
  params: DeliveryStatusEmailParams,
): void {
  if (!isDeliveryEmailAutoEnabled()) return;

  void notifyDeliveryStatusEmail(params).catch((error) => {
    console.error(
      "[delivery-email] No se pudo solicitar correo a pasarela:",
      error instanceof Error ? error.message : error,
    );
  });
}

export async function notifyDeliveryStatusForShipments(params: {
  orderId: number;
  status: string;
  shipmentIds: Array<number | bigint | null | undefined>;
}): Promise<void> {
  if (!isDeliveryEmailAutoEnabled()) return;

  const uniqueIds = [
    ...new Set(
      params.shipmentIds
        .map((id) => Number(id))
        .filter((id) => Number.isFinite(id) && id > 0),
    ),
  ];

  if (!uniqueIds.length) {
    notifyDeliveryStatusEmailFireAndForget({
      orderId: params.orderId,
      status: params.status,
    });
    return;
  }

  for (const idShipment of uniqueIds) {
    notifyDeliveryStatusEmailFireAndForget({
      orderId: params.orderId,
      status: params.status,
      idShipment,
    });
  }
}
