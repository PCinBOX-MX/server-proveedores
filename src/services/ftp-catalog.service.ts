import FTP from "ftp";
import { parseStringPromise } from "xml2js";
import {
  ProductsDicoTechI,
  ProductsTechSmartI,
} from "../interfaces/providers/products.interface";

/** Tope para evitar OOM al bajar catálogos XML (antes crecía sin límite). */
const MAX_FTP_BYTES = 200 * 1024 * 1024; // 200 MB
const FTP_CONN_TIMEOUT_MS = Number(process.env.FTP_CONN_TIMEOUT_MS || 30_000);
const FTP_PASV_TIMEOUT_MS = Number(process.env.FTP_PASV_TIMEOUT_MS || 60_000);
const FTP_DOWNLOAD_RETRIES = Number(process.env.FTP_DOWNLOAD_RETRIES || 3);
const FTP_RETRY_DELAY_MS = Number(process.env.FTP_RETRY_DELAY_MS || 2_000);

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function downloadFtpFileOnce(config: {
  host: string;
  user: string;
  password: string;
  secure?: boolean;
  remotePath: string;
  maxBytes?: number;
}): Promise<string> {
  const maxBytes = config.maxBytes ?? MAX_FTP_BYTES;

  if (!config.host?.trim()) {
    return Promise.reject(new Error("FTP host vacío"));
  }
  if (!config.user?.trim()) {
    return Promise.reject(new Error(`FTP user vacío para host ${config.host}`));
  }

  return new Promise((resolve, reject) => {
    const client = new FTP();
    let settled = false;

    const closeFtp = () => {
      try {
        client.destroy();
      } catch {
        try {
          client.end();
        } catch {
          /* ignore */
        }
      }
    };

    const fail = (error: unknown) => {
      if (settled) return;
      settled = true;
      closeFtp();
      reject(error);
    };

    const ok = (content: string) => {
      if (settled) return;
      settled = true;
      closeFtp();
      resolve(content);
    };

    client.on("error", fail);

    client.on("ready", () => {
      client.get(config.remotePath, (err, stream) => {
        if (err) {
          fail(err);
          return;
        }

        const chunks: Buffer[] = [];
        let total = 0;

        stream.on("data", (chunk: Buffer | string) => {
          const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
          total += buf.length;
          if (total > maxBytes) {
            try {
              (stream as NodeJS.ReadableStream & { destroy?: () => void }).destroy?.();
            } catch {
              /* ignore */
            }
            fail(
              new Error(
                `Archivo FTP ${config.remotePath} supera el límite de ${maxBytes} bytes`,
              ),
            );
            return;
          }
          chunks.push(buf);
        });

        stream.on("end", () => {
          ok(Buffer.concat(chunks).toString("utf8"));
        });

        stream.on("error", fail);
      });
    });

    client.connect({
      host: config.host,
      user: config.user,
      password: config.password,
      secure: config.secure ?? false,
      secureOptions: { rejectUnauthorized: false },
      connTimeout: FTP_CONN_TIMEOUT_MS,
      pasvTimeout: FTP_PASV_TIMEOUT_MS,
      keepalive: 10_000,
    });
  });
}

async function downloadFtpFile(config: {
  host: string;
  user: string;
  password: string;
  secure?: boolean;
  remotePath: string;
  maxBytes?: number;
}): Promise<string> {
  let lastError: unknown;

  for (let attempt = 1; attempt <= FTP_DOWNLOAD_RETRIES; attempt++) {
    try {
      return await downloadFtpFileOnce(config);
    } catch (error) {
      lastError = error;
      const msg = error instanceof Error ? error.message : String(error);
      console.warn(
        `[ftp] ${config.host}/${config.remotePath} intento ${attempt}/${FTP_DOWNLOAD_RETRIES} falló: ${msg}`,
      );
      if (attempt < FTP_DOWNLOAD_RETRIES) {
        await sleep(FTP_RETRY_DELAY_MS * attempt);
      }
    }
  }

  throw lastError;
}

export async function fetchTechSmartFtpCatalog(): Promise<ProductsTechSmartI[]> {
  const contenido = await downloadFtpFile({
    host: process.env.SERVER_FTP || "",
    user: process.env.USER_FTP || "",
    password: process.env.PASSWORD_FTP || "",
    remotePath: "ExistenciasXML.xml",
  });

  const result = await parseStringPromise(contenido, { explicitArray: false });
  let items = result?.articulos?.item ?? [];

  if (!Array.isArray(items)) {
    items = [items];
  }

  return items.filter(
    (item: unknown) => item !== null && typeof item === "object",
  ) as ProductsTechSmartI[];
}

export async function fetchDicotechFtpCatalog(): Promise<ProductsDicoTechI[]> {
  const contenido = await downloadFtpFile({
    host: process.env.SERVER_FTP_DICOTECH || "ftp.zegucom.com.mx",
    user: process.env.USER_FTP_DICOTECH || "",
    password: process.env.PASSWORD_FTP_DICOTECH || "",
    remotePath: "productos.xml",
  });

  const result = await parseStringPromise(contenido, { explicitArray: false });
  let products = result?.ProductosEdson2013?.Producto ?? [];

  if (!Array.isArray(products)) {
    products = [products];
  }

  return products.filter(
    (item: unknown) => item !== null && typeof item === "object",
  ) as ProductsDicoTechI[];
}
