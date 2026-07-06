import FTP from "ftp";
import { parseStringPromise } from "xml2js";
import {
  ProductsDicoTechI,
  ProductsTechSmartI,
} from "../interfaces/providers/products.interface";

function downloadFtpFile(config: {
  host: string;
  user: string;
  password: string;
  secure?: boolean;
  remotePath: string;
}): Promise<string> {
  return new Promise((resolve, reject) => {
    const client = new FTP();

    client.on("ready", () => {
      client.get(config.remotePath, (err, stream) => {
        if (err) {
          client.end();
          return reject(err);
        }

        let contenido = "";
        stream.on("data", (chunk) => {
          contenido += chunk.toString();
        });
        stream.on("end", () => {
          client.end();
          resolve(contenido);
        });
        stream.on("error", (streamErr) => {
          client.end();
          reject(streamErr);
        });
      });
    });

    client.on("error", reject);

    client.connect({
      host: config.host,
      user: config.user,
      password: config.password,
      secure: config.secure ?? false,
      secureOptions: { rejectUnauthorized: false },
      pasvTimeout: 10000,
      keepalive: 10000,
    });
  });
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
