import { Request, Response } from "express";
import FTP from "ftp";
import { parseStringPromise } from "xml2js";
import dotenv from "dotenv";

dotenv.config({ path: ".env.prod" });

export const getProducts = async (req: Request, res: Response) => {
  const clientFTP = new FTP();

  try {
    const data = await new Promise<any[]>((resolve, reject) => {
      clientFTP.on("ready", () => {
        clientFTP.get("ExistenciasXML.xml", (err, stream) => {
          if (err) return reject(err);

          let contenido = "";
          stream.on("data", (chunk) => (contenido += chunk.toString()));
          stream.on("end", async () => {
            try {
              const result = await parseStringPromise(contenido, {
                explicitArray: false,
              });
              let items = result.articulos.item;
              if (!Array.isArray(items)) items = [items];
              resolve(items);
            } catch (err) {
              reject(err);
            } finally {
              clientFTP.end();
            }
          });
          stream.on("error", (err) => {
            clientFTP.end();
            reject(err);
          });
        });
      });

      clientFTP.on("error", reject);

      clientFTP.connect({
        host: process.env.SERVER_FTP,
        user: process.env.USER_FTP,
        password: process.env.PASSWORD_FTP,
      });
    });

    return res.status(200).json({
      ok: true,
      message: "Data Techsmart",
      data: {
        data: data,
      },
    });
  } catch (error: any) {
    return res.status(500).json({
      ok: false,
      message: "Error interno del servidor",
      error: error.message,
    });
  }
};
