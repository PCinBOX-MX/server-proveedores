import { Request, Response } from "express";
import { prismaPrincipal } from "./../db/prismaPrincipal";
import proveedores from "../interfaces/providers/providers.interface";
import FTP from "ftp";
import { parseStringPromise } from "xml2js";
import axios from "axios";
import dotenv from "dotenv";
import { ProductsI } from "../interfaces/providers/products.interface";

dotenv.config({ path: ".env.prod" });

export const getAllProveedores = async (req: Request, res: Response) => {
  try {
    const recordProveedores = await prismaPrincipal.providers.findMany();

    return res.status(200).json({
      ok: true,
      message: "OK!",
      data: {
        data:
          recordProveedores.length > 0
            ? recordProveedores.map((pr) => ({
                ...pr,
                idProvider: Number(pr.idProvider),
              }))
            : [],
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

export const getProductsByProveedor = async (req: Request, res: Response) => {
  try {
    const { idProveedor } = req.body;
    let recordProductsProveedor = null;

    if (!idProveedor) {
      return res.status(400).json({
        ok: false,
        message: "Faltan el campo idProveedor en el body",
      });
    }

    const getIdProvider = proveedores[idProveedor];

    if (!getIdProvider) {
      return res.status(400).json({
        ok: false,
        message: `Proveedor ${getIdProvider} no existe en la interfaz`,
      });
    }

    if (getIdProvider.id == 1) {
      //Consultar API del proveedor correspondiente en vez de la base de datos de PCInbox
      const recordProducts = await prismaPrincipal.products.findMany({
        where: {
          providerId: Number(idProveedor),
          active: 1,
        },
      });

      recordProductsProveedor = recordProducts.map((product) => ({
        ...product,
        categoryId: Number(product.categoryId),
        idProduct: Number(product.idProduct),
        providerId: Number(product.providerId),
      }));
    } else if (getIdProvider.id == 2) {
      const getProductsProvider = await prismaPrincipal.products.findMany();

      const clientFTP = new FTP();

      recordProductsProveedor = await new Promise<any[]>((resolve, reject) => {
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

                if (!Array.isArray(items)) {
                  items = [items];
                }

                if (items) {
                  items = items
                    .map((item: any) => {
                      let findProduct = getProductsProvider.find(
                        (f) => f.idProductExt == item.clave
                      );

                      return {
                        idProduct: findProduct?.idProduct
                          ? Number(findProduct.idProduct)
                          : new Date().getTime(),
                        idProductExt: findProduct?.idProductExt
                          ? findProduct?.idProductExt
                          : item.clave,
                        name: findProduct?.name
                          ? findProduct.name
                          : item.descripcion,
                        description: "",
                        caracteristicas: [],
                        price: findProduct?.price
                          ? findProduct.price
                          : item.moneda == "Dolares"
                          ? item.precio * 18.34
                          : item.price,
                        stock: findProduct?.stock
                          ? findProduct.stock
                          : item.disponible,
                        sku: findProduct?.sku ? findProduct.sku : item.GSKU,
                        rating: 0,
                        image_url: findProduct?.image_url
                          ? findProduct.image_url
                          : [],
                        categoryId: findProduct?.categoryId
                          ? Number(findProduct?.categoryId)
                          : null,
                        marcaId: findProduct?.marcaId
                          ? Number(findProduct.marcaId)
                          : null,
                        providerId: 2,
                        isPC: 0,
                        createdAt: findProduct?.createdAt
                          ? findProduct.createdAt
                          : new Date(),
                        active: findProduct?.active ? findProduct.active : 1,
                        upc: item.codigoUPC,
                        isManual: false,
                        nameMarca: item.marca,
                        nameCategory: item.categoria,
                      };
                    })
                    .filter(
                      (itemFilter: any) =>
                        itemFilter.nameCategory == "TARJETAS DE VIDEO" &&
                        itemFilter.name.includes("TARJETA DE VIDEO")
                    );
                  resolve(items);
                }

                // items = items
                //   .map((item: any) => ({
                //     idProduct: new Date().getTime(),
                //     idProductExt: item.clave,
                //     name: item.descripcion,
                //     description: "",
                //     caracteristicas: [],
                //     price: item.precio,
                //     stock: item.disponible,
                //     sku: item.GSKU,
                //     rating: 0,
                //     image_url: [],
                //     categoryId: null,
                //     marcaId: null,
                //     providerId: 2,
                //     isPC: 0,
                //     createdAt: new Date(),
                //     active: 1,
                //     upc: item.codigoUPC,
                //     isManual: false,
                //     nameMarca: item.marca,
                //     nameCategory: item.categoria,
                //     // ...item,
                //     // imageUrls: item.imageUrls || [],
                //   }))
                //   .filter(
                //     (itemFilter: any) =>
                //       itemFilter.nameCategory == "TARJETAS DE VIDEO" &&
                //       itemFilter.name.includes("TARJETA DE VIDEO")
                //   );

                // resolve(items);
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
      //https://api.upcitemdb.com/prod/trial/lookup?upc=840006640028
    }

    return res.status(200).json({
      ok: true,
      message: "OK!",
      data: {
        data: recordProductsProveedor,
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

export const registerProveedor = async (req: Request, res: Response) => {
  try {
    const { companyName, contactEmail, phone, address } = req.body;

    if (!companyName) {
      return res.status(400).json({
        ok: false,
        message: "Falta el campo companyName en el body",
      });
    }

    const slcProveedor = await prismaPrincipal.providers.findFirst({
      where: {
        companyName: {
          contains: companyName,
        },
      },
    });

    if (slcProveedor) {
      return res.status(400).json({
        ok: false,
        message: `Ya existe un nombre similar de ${slcProveedor.companyName} en el sistema`,
      });
    }

    await prismaPrincipal.providers.create({
      data: {
        companyName,
        address,
        contactEmail,
        phone,
      },
    });

    const getProveedores = await prismaPrincipal.providers.findMany();

    return res.status(200).json({
      ok: true,
      message: "Proveedor " + companyName + " registrado correctamente",
      data: {
        data: getProveedores.map((p) => ({
          ...p,
          idProvider: Number(p.idProvider),
        })),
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
