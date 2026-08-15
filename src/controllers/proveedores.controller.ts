import { Request, Response } from "express";
import { prisma } from "./../db/prismaClient";
import proveedores from "../interfaces/providers/providers.interface";
import FTP from "ftp";
import { parseStringPromise } from "xml2js";
import "../config/loadEnv";
import {
  ProductsDicoTechI,
  ProductsTechSmartI,
} from "../interfaces/providers/products.interface";
import fs from "fs/promises";
import xml2js from "xml2js";
import { getUsdToMxnRate } from "../services/exchange-rate.service";
import {
  calculateRetailPrice,
  isUsdMoneda,
  resolveOriginPriceMxn,
} from "../services/techsmart/techsmart-pricing.util";
import {
  buildPaginationMeta,
  parsePaginationQuery,
} from "../utils/pagination.util";
const parser = new xml2js.Parser();

export const getAllProveedores = async (req: Request, res: Response) => {
  try {
    const recordProveedores = await prisma.providers.findMany();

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
    const { idProveedor, search: searchRaw } = req.body;
    const { page, pageSize, skip, take } = parsePaginationQuery({
      page: req.body.page,
      pageSize: req.body.pageSize ?? req.body.limit,
    });
    const search = String(searchRaw ?? "").trim();

    let recordProductsProveedor: any[] | null = null;
    let dataExist: any[] | null = null;

    const valueDolartoMxn = await getUsdToMxnRate();

    if (!idProveedor) {
      return res.status(400).json({
        ok: false,
        message: "Faltan el campo idProveedor en el body",
      });
    }

    const getIdProvider = await prisma.providers.findUnique({
      where: {
        idProvider: Number(idProveedor),
      },
    });

    if (!getIdProvider) {
      return res.status(400).json({
        ok: false,
        message: `Proveedor ${getIdProvider} no existe en la interfaz`,
      });
    }

    if (Number(getIdProvider.idProvider) == 1) {
      // Solo productos activos de PCInbox (dados de baja no se listan).
      const where: Record<string, unknown> = {
        providerId: Number(idProveedor),
        active: 1,
      };
      if (search) {
        where.OR = [
          { name: { contains: search } },
          { description: { contains: search } },
          { upc: { contains: search } },
          { idProductExt: { contains: search } },
          { sku: { contains: search } },
        ];
      }

      const [totalRows, recordProducts] = await Promise.all([
        prisma.products.count({ where: where as any }),
        prisma.products.findMany({
          where: where as any,
          skip,
          take,
          orderBy: [{ createdAt: "desc" }, { idProduct: "desc" }],
        }),
      ]);

      const mapped = recordProducts.map((product) => ({
        ...product,
        categoryId: Number(product.categoryId),
        idProduct: Number(product.idProduct),
        providerId: Number(product.providerId),
        active: Number(product.active),
      }));

      return res.status(200).json({
        ok: true,
        message: "OK!",
        data: {
          data: bigIntToNumber(mapped),
          dataExist: [],
          totalRows,
          pagination: buildPaginationMeta(page, pageSize, totalRows),
        },
      });
    } else if (Number(getIdProvider.idProvider) == 2) {
      const getProductsProvider = await prisma.products.findMany();

      const clientFTP = new FTP();

      recordProductsProveedor = await new Promise<any[]>((resolve, reject) => {
        clientFTP.on("ready", () => {
          clientFTP.get("ExistenciasXML.xml", (err, stream) => {
            if (err) return reject(err);

            let contenido = "";
            stream.on("data", (chunk) => (contenido += chunk.toString()));
            stream.on("end", async () => {
              const tblProductsProviders =
                await prisma?.products_providers.findMany();

              try {
                const result = await parseStringPromise(contenido, {
                  explicitArray: false,
                });
                let items = result?.articulos?.item ?? [];

                if (!Array.isArray(items)) {
                  items = [items];
                }

                items = items.filter(
                  (item: any) => item !== null && typeof item === "object",
                );

                items = items.map((item: ProductsTechSmartI) => {
                  const fabricanteCode = item?.codigo_fabricante || "";
                  let findProduct = getProductsProvider.find(
                    (f) =>
                      f.idProductExt == item.clave ||
                      f.sku == fabricanteCode ||
                      f.idProductExt == fabricanteCode,
                  );

                  let findProfitMargin = tblProductsProviders.find(
                    (pp) =>
                      pp.idProductExt?.toString() === item?.clave?.toString(),
                  );

                  const originPriceMxn = resolveOriginPriceMxn({
                    precio: Number(item?.precio),
                    moneda: item?.moneda,
                    usdToMxn: valueDolartoMxn,
                  });
                  const margin = Number(findProfitMargin?.profitMargin ?? 0);
                  const catalogPrice = findProduct?.idProduct
                    ? calculateRetailPrice(originPriceMxn, margin)
                    : originPriceMxn;

                  return {
                    idProduct: findProduct?.idProduct
                      ? Number(findProduct.idProduct)
                      : 0,
                    idProductExt: item.clave,
                    name: findProduct?.name
                      ? findProduct?.name
                      : item.descripcion,
                    description: "",
                    caracteristicas: findProduct?.caracteristicas || [],
                    price: catalogPrice,
                    originPriceMxn,
                    precioOriginal: Number(item?.precio),
                    moneda: item?.moneda,
                    isDolares: isUsdMoneda(item?.moneda),
                    tipoCambio: valueDolartoMxn > 0 ? valueDolartoMxn : null,
                    stock: item?.disponible,
                    sku: item?.codigo_fabricante || "",
                    rating: 0,
                    image_url: findProduct?.image_url ?? [],
                    categoryId: findProduct?.categoryId
                      ? Number(findProduct.categoryId)
                      : null,
                    marcaId: findProduct?.marcaId
                      ? Number(findProduct.marcaId)
                      : null,
                    providerId: 2,
                    isPC: 0,
                    isPc: 0,
                    createdAt: findProduct?.createdAt ?? new Date(),
                    // Sin registro en products → no está dado de alta
                    active: findProduct ? Number(findProduct.active) : 0,
                    upc: item?.codigoUPC,
                    isManual: false,
                    nameMarca: item?.marca,
                    nameCategory: item?.categoria,
                    width: item?.ancho,
                    height: item?.alto,
                    largo: item?.largo,
                    peso: item?.peso,
                    profitMargin: findProfitMargin?.profitMargin || null,
                    branches: Object.entries(item?.stock || {}).map(
                      ([nombre, valor], index: number) => ({
                        tienda: nombre,
                        stock: Number(valor), // convertir de string a number
                        id_store: index, // index
                      }),
                    ),
                    // idProduct: findProduct?.idProduct
                    //   ? Number(findProduct.idProduct)
                    //   : new Date().getTime(),
                    // idProductExt: findProduct?.idProductExt ?? item.clave,
                    // name: findProduct?.name ?? item.descripcion,
                    // description: "",
                    // caracteristicas: findProduct?.caracteristicas,
                    // price: findProduct?.price
                    //   ? findProduct.price
                    //   : item.moneda == "Dolares"
                    //     ? item.precio * 18.34
                    //     : item.price,
                    // stock: findProduct?.stock ?? item.disponible,
                    // sku: findProduct?.sku ?? item.GSKU,
                    // rating: 0,
                    // image_url: findProduct?.image_url ?? [],
                    // categoryId: findProduct?.categoryId
                    //   ? Number(findProduct.categoryId)
                    //   : null,
                    // marcaId: findProduct?.marcaId
                    //   ? Number(findProduct.marcaId)
                    //   : null,
                    // providerId: 2,
                    // isPC: 0,
                    // createdAt: findProduct?.createdAt ?? new Date(),
                    // active: findProduct?.active ?? 1,
                    // upc: item.codigoUPC,
                    // isManual: false,
                    // nameMarca: item.marca,
                    // nameCategory: item.categoria,
                    // profitMargin: null, //Por el momento Null
                    // branches: Object.entries(product?.Disponibilidad).map(
                    //   ([nombre, data]) => ({
                    //     tienda: nombre,
                    //     stock: Number(data._),
                    //     id_store: data.$.id_store,
                    //   }),
                    // ),
                  };
                });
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

      dataExist = getProductsProvider
        .filter(
          (getProductFilter) =>
            Number(getProductFilter.providerId) == Number(2)
        )
        .map((getProductMap) => ({
          idProduct: Number(getProductMap.idProduct),

          idProductExt: getProductMap.idProductExt,
          name: getProductMap.name,
          description: "",
          caracteristicas: getProductMap.caracteristicas,
          price: getProductMap.price,
          stock: getProductMap.stock,
          sku: getProductMap.sku,
          rating: 0,
          image_url: getProductMap.image_url,
          categoryId: Number(getProductMap.categoryId),
          marcaId: Number(getProductMap.marcaId),
          providerId: 2,
          isPC: 0,
          createdAt: getProductMap.createdAt,
          active: getProductMap.active,
          upc: getProductMap.upc,
          isManual: false,

          // nameMarca: getProductMap.marcaId,
          // nameCategory: item.categoria,
        }));

      //https://api.upcitemdb.com/prod/trial/lookup?upc=840006640028
    } else if (Number(getIdProvider.idProvider) == 3) {
      const tblProducts = await prisma.products.findMany();
      const tblProductsProviders =
        await prisma?.products_providers.findMany();

      const clientFTP = new FTP();

      recordProductsProveedor = await new Promise<any[]>((resolve, reject) => {
        clientFTP.on("ready", () => {
          clientFTP.get("productos.xml", (err, stream) => {
            if (err) return reject(err);

            let contenido = "";
            stream.on("data", (chunk) => (contenido += chunk.toString()));
            stream.on("end", async () => {
              try {
                const result = await parseStringPromise(contenido, {
                  explicitArray: false,
                });
                let products = result?.ProductosEdson2013?.Producto;

                if (!Array.isArray(products)) {
                  products = [products];
                }

                // items = items.filter(
                //   (item: any) => item !== null && typeof item === "object"
                // );

                products = products.map((product: ProductsDicoTechI) => {
                  let findProduct = tblProducts.find(
                    (f) =>
                      f.idProductExt?.toString() == product?.Clave.toString(),
                  );

                  let findProfitMargin = tblProductsProviders.find(
                    (pp) =>
                      pp.idProductExt?.toString() ===
                      product?.Clave?.toString(),
                  );

                  return {
                    idProduct: findProduct?.idProduct
                      ? Number(findProduct.idProduct)
                      : 0,
                    idProductExt: findProduct?.idProductExt ?? product.Clave,
                    name: findProduct?.name
                      ? findProduct?.name
                      : product.Descripcion,
                    description: "",
                    caracteristicas: findProduct?.caracteristicas || [],
                    price: findProduct?.price
                      ? findProduct?.price
                      : product?.Precio,
                    stock: findProduct?.stock
                      ? findProduct?.stock
                      : Number(product?.Disponibilidad?.leon2._) +
                        Number(product?.Disponibilidad?.santafe?._),
                    sku: findProduct?.sku ? findProduct?.sku : product?.UPC,
                    rating: 0,
                    image_url: findProduct?.image_url ?? [],
                    categoryId: findProduct?.categoryId
                      ? Number(findProduct.categoryId)
                      : null,
                    marcaId: findProduct?.marcaId
                      ? Number(findProduct.marcaId)
                      : null,
                    providerId: 3,
                    isPC: 0,
                    isPc: 0,
                    createdAt: findProduct?.createdAt ?? new Date(),
                    // Sin registro en products → no está dado de alta
                    active: findProduct ? Number(findProduct.active) : 0,
                    upc: product?.UPC,
                    isManual: false,
                    nameMarca: product?.Marca,
                    nameCategory: product?.Familia,
                    width: product?.width,
                    height: product?.height,
                    largo: product?.length,
                    profitMargin: findProfitMargin?.profitMargin || null,
                    branches: Object.entries(product?.Disponibilidad).map(
                      ([nombre, data]) => ({
                        tienda: nombre,
                        stock: Number(data._),
                        id_store: data.$.id_store,
                      }),
                    ),
                  };
                });
                resolve(products);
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
          host: process.env.SERVER_FTP_DICOTECH || "ftp.zegucom.com.mx",
          user: process.env.USER_FTP_DICOTECH || "",
          password: process.env.PASSWORD_FTP_DICOTECH || "",
          secure: false,
          secureOptions: { rejectUnauthorized: false },
          pasvTimeout: 10000,
          keepalive: 10000,
        });
      });
    }

    // Proveedores FTP (2/3): merge + search + page en server (payload acotado al cliente).
    const originals = Array.isArray(recordProductsProveedor)
      ? recordProductsProveedor
      : [];
    const updates = Array.isArray(dataExist) ? dataExist : [];
    const merged = mergeProviderCatalog(originals, updates);
    const filtered = filterProviderCatalog(merged, search);
    const totalRows = filtered.length;
    const pageData = filtered.slice(skip, skip + take);

    return res.status(200).json({
      ok: true,
      message: "OK!",
      data: {
        data: bigIntToNumber(pageData),
        dataExist: [],
        totalRows,
        pagination: buildPaginationMeta(page, pageSize, totalRows),
      },
    });
  } catch (error: any) {
    console.log(error);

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

    const slcProveedor = await prisma.providers.findFirst({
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

    await prisma.providers.create({
      data: {
        companyName,
        address,
        contactEmail,
        phone,
      },
    });

    const getProveedores = await prisma.providers.findMany();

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

function productsMatchForMerge(a: any, b: any): boolean {
  if (
    a?.idProductExt != null &&
    b?.idProductExt != null &&
    String(a.idProductExt) !== "" &&
    String(b.idProductExt) !== ""
  ) {
    return String(a.idProductExt) === String(b.idProductExt);
  }
  const idA = Number(a?.idProduct);
  const idB = Number(b?.idProduct);
  return (
    Number.isFinite(idA) &&
    Number.isFinite(idB) &&
    idA > 0 &&
    idB > 0 &&
    idA === idB
  );
}

function mergeProviderCatalog(originals: any[], updates: any[]): any[] {
  const merged = originals.map((item) => {
    const match = updates.find((u) => productsMatchForMerge(u, item));
    return match ? { ...item, ...match } : item;
  });
  const newOnes = updates.filter(
    (u) => !originals.some((o) => productsMatchForMerge(o, u)),
  );
  return [...merged, ...newOnes];
}

function filterProviderCatalog(products: any[], search: string): any[] {
  const q = search.trim().toLowerCase();
  if (!q) return products;
  return products.filter((item) => {
    const fields = [
      item?.name,
      item?.description,
      item?.upc,
      item?.idProductExt,
      item?.sku,
    ];
    return fields.some((field) =>
      String(field ?? "")
        .toLowerCase()
        .includes(q),
    );
  });
}

function bigIntToNumber(obj: any): any {
  if (typeof obj === "bigint") return Number(obj);
  if (Array.isArray(obj)) return obj.map(bigIntToNumber);
  if (obj && typeof obj === "object") {
    const newObj: any = {};
    for (const key in obj) {
      newObj[key] = bigIntToNumber(obj[key]);
    }
    return newObj;
  }
  return obj;
}
