"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.registerProveedor = exports.getProductsByProveedor = exports.getAllProveedores = void 0;
const prismaClient_1 = require("./../db/prismaClient");
const ftp_1 = __importDefault(require("ftp"));
const xml2js_1 = require("xml2js");
require("../config/loadEnv");
const xml2js_2 = __importDefault(require("xml2js"));
const exchange_rate_service_1 = require("../services/exchange-rate.service");
const techsmart_pricing_util_1 = require("../services/techsmart/techsmart-pricing.util");
const parser = new xml2js_2.default.Parser();
const getAllProveedores = async (req, res) => {
    try {
        const recordProveedores = await prismaClient_1.prisma.providers.findMany();
        return res.status(200).json({
            ok: true,
            message: "OK!",
            data: {
                data: recordProveedores.length > 0
                    ? recordProveedores.map((pr) => ({
                        ...pr,
                        idProvider: Number(pr.idProvider),
                    }))
                    : [],
            },
        });
    }
    catch (error) {
        return res.status(500).json({
            ok: false,
            message: "Error interno del servidor",
            error: error.message,
        });
    }
};
exports.getAllProveedores = getAllProveedores;
const getProductsByProveedor = async (req, res) => {
    try {
        const { idProveedor } = req.body;
        let recordProductsProveedor = null;
        let dataExist = null;
        const valueDolartoMxn = await (0, exchange_rate_service_1.getUsdToMxnRate)();
        if (!idProveedor) {
            return res.status(400).json({
                ok: false,
                message: "Faltan el campo idProveedor en el body",
            });
        }
        const getIdProvider = await prismaClient_1.prisma.providers.findUnique({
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
            // Activos e inactivos: los de active=0 pueden reactivarse con "Dar de alta"
            const recordProducts = await prismaClient_1.prisma.products.findMany({
                where: {
                    providerId: Number(idProveedor),
                },
            });
            recordProductsProveedor = recordProducts.map((product) => ({
                ...product,
                categoryId: Number(product.categoryId),
                idProduct: Number(product.idProduct),
                providerId: Number(product.providerId),
                active: Number(product.active),
            }));
        }
        else if (Number(getIdProvider.idProvider) == 2) {
            const getProductsProvider = await prismaClient_1.prisma.products.findMany();
            const clientFTP = new ftp_1.default();
            recordProductsProveedor = await new Promise((resolve, reject) => {
                clientFTP.on("ready", () => {
                    clientFTP.get("ExistenciasXML.xml", (err, stream) => {
                        if (err)
                            return reject(err);
                        let contenido = "";
                        stream.on("data", (chunk) => (contenido += chunk.toString()));
                        stream.on("end", async () => {
                            const tblProductsProviders = await prismaClient_1.prisma?.products_providers.findMany();
                            try {
                                const result = await (0, xml2js_1.parseStringPromise)(contenido, {
                                    explicitArray: false,
                                });
                                let items = result?.articulos?.item ?? [];
                                if (!Array.isArray(items)) {
                                    items = [items];
                                }
                                items = items.filter((item) => item !== null && typeof item === "object");
                                items = items.map((item) => {
                                    const fabricanteCode = item?.codigo_fabricante || "";
                                    let findProduct = getProductsProvider.find((f) => f.idProductExt == item.clave ||
                                        f.sku == fabricanteCode ||
                                        f.idProductExt == fabricanteCode);
                                    let findProfitMargin = tblProductsProviders.find((pp) => pp.idProductExt?.toString() === item?.clave?.toString());
                                    const originPriceMxn = (0, techsmart_pricing_util_1.resolveOriginPriceMxn)({
                                        precio: Number(item?.precio),
                                        moneda: item?.moneda,
                                        usdToMxn: valueDolartoMxn,
                                    });
                                    const margin = Number(findProfitMargin?.profitMargin ?? 0);
                                    const catalogPrice = findProduct?.idProduct
                                        ? (0, techsmart_pricing_util_1.calculateRetailPrice)(originPriceMxn, margin)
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
                                        isDolares: (0, techsmart_pricing_util_1.isUsdMoneda)(item?.moneda),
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
                                        branches: Object.entries(item?.stock || {}).map(([nombre, valor], index) => ({
                                            tienda: nombre,
                                            stock: Number(valor), // convertir de string a number
                                            id_store: index, // index
                                        })),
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
                            }
                            catch (err) {
                                reject(err);
                            }
                            finally {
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
                .filter((getProductFilter) => Number(getProductFilter.providerId) == Number(2))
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
        }
        else if (Number(getIdProvider.idProvider) == 3) {
            const tblProducts = await prismaClient_1.prisma.products.findMany();
            const tblProductsProviders = await prismaClient_1.prisma?.products_providers.findMany();
            const clientFTP = new ftp_1.default();
            recordProductsProveedor = await new Promise((resolve, reject) => {
                clientFTP.on("ready", () => {
                    clientFTP.get("productos.xml", (err, stream) => {
                        if (err)
                            return reject(err);
                        let contenido = "";
                        stream.on("data", (chunk) => (contenido += chunk.toString()));
                        stream.on("end", async () => {
                            try {
                                const result = await (0, xml2js_1.parseStringPromise)(contenido, {
                                    explicitArray: false,
                                });
                                let products = result?.ProductosEdson2013?.Producto;
                                if (!Array.isArray(products)) {
                                    products = [products];
                                }
                                // items = items.filter(
                                //   (item: any) => item !== null && typeof item === "object"
                                // );
                                products = products.map((product) => {
                                    let findProduct = tblProducts.find((f) => f.idProductExt?.toString() == product?.Clave.toString());
                                    let findProfitMargin = tblProductsProviders.find((pp) => pp.idProductExt?.toString() ===
                                        product?.Clave?.toString());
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
                                        branches: Object.entries(product?.Disponibilidad).map(([nombre, data]) => ({
                                            tienda: nombre,
                                            stock: Number(data._),
                                            id_store: data.$.id_store,
                                        })),
                                    };
                                });
                                resolve(products);
                            }
                            catch (err) {
                                reject(err);
                            }
                            finally {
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
        return res.status(200).json({
            ok: true,
            message: "OK!",
            data: {
                data: bigIntToNumber(recordProductsProveedor),
                dataExist: bigIntToNumber(dataExist),
            },
        });
    }
    catch (error) {
        console.log(error);
        return res.status(500).json({
            ok: false,
            message: "Error interno del servidor",
            error: error.message,
        });
    }
};
exports.getProductsByProveedor = getProductsByProveedor;
const registerProveedor = async (req, res) => {
    try {
        const { companyName, contactEmail, phone, address } = req.body;
        if (!companyName) {
            return res.status(400).json({
                ok: false,
                message: "Falta el campo companyName en el body",
            });
        }
        const slcProveedor = await prismaClient_1.prisma.providers.findFirst({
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
        await prismaClient_1.prisma.providers.create({
            data: {
                companyName,
                address,
                contactEmail,
                phone,
            },
        });
        const getProveedores = await prismaClient_1.prisma.providers.findMany();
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
    }
    catch (error) {
        return res.status(500).json({
            ok: false,
            message: "Error interno del servidor",
            error: error.message,
        });
    }
};
exports.registerProveedor = registerProveedor;
function bigIntToNumber(obj) {
    if (typeof obj === "bigint")
        return Number(obj);
    if (Array.isArray(obj))
        return obj.map(bigIntToNumber);
    if (obj && typeof obj === "object") {
        const newObj = {};
        for (const key in obj) {
            newObj[key] = bigIntToNumber(obj[key]);
        }
        return newObj;
    }
    return obj;
}
//# sourceMappingURL=proveedores.controller.js.map