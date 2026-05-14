"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.getAllProductsForSitemap = exports.getProductGoogleSearchConsole = exports.searchProductInput = exports.getProductByCategoryIdAndIdProduct = exports.removeProductPcinbox = exports.editProductPcinbox = exports.getProduct = exports.newProductPcinbox = exports.getAllProduct = void 0;
const prismaPrincipal_1 = require("../db/prismaPrincipal");
const webhook_1 = require("./../services/webhook");
const stringSimilarity = __importStar(require("string-similarity"));
const imagekit_service_1 = __importDefault(require("../services/imagekit.service"));
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const getAllProduct = async (req, res) => {
    try {
        // const { page = 1, limit = 8 } = req.query;
        // const pageNumber = Number(page);
        // const pageSize = Number(limit);
        const whereCondition = {
            active: 1,
            providerId: 1,
        };
        const [products, total] = await Promise.all([
            prismaPrincipal_1.prismaPrincipal.products.findMany({
                where: whereCondition,
                // skip: (pageNumber - 1) * pageSize,
                // take: pageSize,
                include: {
                    reviews: true,
                    providers: {
                        include: {
                            products_providers: true,
                        },
                    },
                    product_stock: {
                        include: {
                            branches: true,
                        },
                    },
                },
            }),
            prismaPrincipal_1.prismaPrincipal.products.count({
                where: whereCondition,
            }),
        ]);
        return res.status(200).json({
            ok: true,
            data: bigIntToNumber(products.map((item) => ({
                ...item,
                // marcaId: Number(item.marcaId),
                product_stock: item.product_stock.map((productStock) => ({
                    ...productStock,
                    idProductStock: Number(productStock.idProductStock),
                    branchId: Number(productStock?.branchId),
                    productId: Number(productStock?.productId),
                    stock: Number(productStock?.stock),
                    branches: {
                        ...productStock.branches,
                        city: productStock?.branches?.city,
                        idBranche: Number(productStock?.branches?.idBranche),
                        name: productStock?.branches?.name,
                        providerId: Number(productStock?.branches?.providerId),
                    },
                })),
                imageUrl: item.image_url,
                providerId: Number(item.providerId),
                idProduct: Number(item.idProduct.toString()),
                marcaId: item?.marcaId ? Number(item.marcaId) : null,
                categoryId: item?.categoryId ? Number(item.categoryId) : null,
                profitMargin: Number(item.providers.products_providers &&
                    item?.providers?.products_providers?.length > 0
                    ? (item?.providers?.products_providers?.find((pp) => pp.idProductExt?.trim() === item?.idProductExt)?.profitMargin ?? 0)
                    : 0),
                reviews: item.reviews.map((review) => ({
                    ...review,
                    idReview: Number(review.idReview),
                    userId: Number(review.userId),
                    productId: Number(review.productId),
                })),
            }))),
            // totalPages: Math.ceil(total / pageSize),
            // currentPage: pageNumber,
        });
    }
    catch (error) {
        console.log(error);
        return res.status(500).json({
            ok: false,
            message: "Error interno del servidor",
        });
    }
    // try {
    //   const product = await prismaPrincipal.products.findMany({
    //     where: {
    //       active: 1,
    //     },
    //     include: {
    //       reviews: true,
    //       providers: {
    //         include: {
    //           products_providers: true,
    //         },
    //       },
    //       product_stock: {
    //         include: {
    //           branches: true,
    //         },
    //       },
    //     },
    //   });
    //   return res.status(200).json({
    //     ok: true,
    //     data: bigIntToNumber(
    //       product.map(
    //         (item) =>
    //           ({
    //             ...item,
    //             // marcaId: Number(item.marcaId),
    //             product_stock: item.product_stock.map((productStock) => ({
    //               ...productStock,
    //               idProductStock: Number(productStock.idProductStock),
    //               branchId: Number(productStock?.branchId),
    //               productId: Number(productStock?.productId),
    //               stock: Number(productStock?.stock),
    //               branches: {
    //                 ...productStock.branches,
    //                 city: productStock?.branches?.city,
    //                 idBranche: Number(productStock?.branches?.idBranche),
    //                 name: productStock?.branches?.name,
    //                 providerId: Number(productStock?.branches?.providerId),
    //               },
    //             })),
    //             imageUrl: item.image_url,
    //             providerId: Number(item.providerId),
    //             idProduct: Number(item.idProduct.toString()),
    //             marcaId: item?.marcaId ? Number(item.marcaId) : null,
    //             categoryId: item?.categoryId ? Number(item.categoryId) : null,
    //             profitMargin: Number(
    //               item.providers.products_providers &&
    //                 item?.providers?.products_providers?.length > 0
    //                 ? (item?.providers?.products_providers?.find(
    //                     (pp) => pp.idProductExt?.trim() === item?.idProductExt,
    //                   )?.profitMargin ?? 0)
    //                 : 0,
    //             ),
    //             reviews: item.reviews.map((review) => ({
    //               ...review,
    //               idReview: Number(review.idReview),
    //               userId: Number(review.userId),
    //               productId: Number(review.productId),
    //             })),
    //           }) as any,
    //       ),
    //     ),
    //   });
    // } catch (error: any) {
    //   return res.status(500).json({
    //     ok: false,
    //     message: "Error interno del servidor",
    //     error: error.message,
    //   });
    // }
};
exports.getAllProduct = getAllProduct;
const newProductPcinbox = async (req, res) => {
    try {
        const { idProductExt, name, description, newPrice, originPrice, sku, stock, upc, providerId, nameMarca, nameCategory, isPc, caracteristicas, clave, categoryId, marcaId, width, height, length, branches, profitMargin, peso, isDolares, } = req.body;
        const r = (n) => Math.round(n * 100) / 100;
        const IVA = 0.16;
        const OPENPAY_PERCENT = 0.036;
        const OPENPAY_BASE = 3;
        if (!name || !sku || !stock || !providerId) {
            return res.status(400).json({
                ok: false,
                message: "Faltan campos por enviar en el body",
            });
        }
        const files = req.files;
        if (!files || files.length === 0) {
            return res.status(400).json({ message: "No se enviaron imágenes." });
        }
        if (clave || idProductExt) {
            const existProductIdExt = await prismaPrincipal_1.prismaPrincipal.products.findFirst({
                where: {
                    idProductExt: clave || idProductExt,
                    providerId: Number(providerId),
                    active: 1,
                },
            });
            if (existProductIdExt) {
                return res.status(400).json({
                    ok: false,
                    message: `La clave ${clave || idProductExt} ya existe en el sistema.`,
                });
            }
        }
        if (isPc == "1" || isPc == "true") {
            const insertProduct = await prismaPrincipal_1.prismaPrincipal.products.create({
                data: {
                    name,
                    price: newPrice ? Number(newPrice) : 0,
                    stock: Number(stock),
                    categoryId: null,
                    marcaId: null,
                    rating: 0,
                    sku,
                    description,
                    image_url: [],
                    providerId: Number(providerId),
                    idProductExt: idProductExt || clave,
                    caracteristicas: caracteristicas,
                    isPC: 1,
                    peso: peso ? Number(peso) : null,
                },
            });
            if (insertProduct) {
                const uploadPromises = files.map((file) => imagekit_service_1.default.upload({
                    file: file.buffer,
                    fileName: file.originalname,
                    folder: `/prod/proveedores/${providerId}/productos/${insertProduct.idProduct}`,
                }));
                const results = await Promise.all(uploadPromises);
                const imageUrls = results.map((img) => img.url);
                await prismaPrincipal_1.prismaPrincipal.products.update({
                    where: {
                        idProduct: insertProduct.idProduct,
                    },
                    data: {
                        image_url: imageUrls,
                    },
                });
                (0, webhook_1.processFrontEndData)({
                    idProduct: Number(insertProduct.idProduct),
                    idProductExt: insertProduct.idProductExt,
                    name: insertProduct.name,
                    description: insertProduct.description,
                    price: insertProduct.price,
                    stock: insertProduct.stock,
                    sku: insertProduct.sku,
                    rating: insertProduct.rating,
                    imageUrl: imageUrls,
                    upc: insertProduct.upc,
                    createdAt: insertProduct.createdAt,
                    categoryId: Number(insertProduct.categoryId),
                    providerId: Number(insertProduct.providerId),
                    caracteristicas: insertProduct.caracteristicas,
                }, isPc == null || isPc == "0" || isPc == "false"
                    ? "newProductComponent"
                    : "newProduct");
                return res.status(200).json({
                    ok: true,
                    message: "OK!",
                    data: {
                        data: bigIntToNumber(insertProduct),
                    },
                });
            }
        }
        else {
            let marcaIdVar = marcaId ?? null;
            let categoryIdVar = categoryId ?? null;
            if (!marcaIdVar && nameMarca) {
                marcaIdVar = await getOrCreateMarcaId(nameMarca, providerId, res);
            }
            if (!categoryIdVar && nameCategory) {
                categoryIdVar = await getOrCreateCategoryId(nameCategory, providerId, res);
            }
            if (marcaIdVar && categoryIdVar) {
                if (Number(providerId) !== 1) {
                    let findIdProductExt = await prismaPrincipal_1.prismaPrincipal?.products_providers?.findFirst({
                        where: {
                            idProductExt: Number(providerId) === 3 ? clave : idProductExt || clave,
                            providerId: Number(providerId),
                        },
                    });
                    if (findIdProductExt) {
                        return res.status(400).json({
                            ok: false,
                            message: `La clave ${idProductExt || clave} ya existe en la tabla products_providers`,
                        });
                    }
                    await prismaPrincipal_1.prismaPrincipal?.products_providers.create({
                        data: {
                            idProductExt: Number(providerId) === 3 ? clave : idProductExt || clave,
                            providerId: Number(providerId),
                            name: name,
                            description: description || "",
                            price: Math.round(Number(originPrice) * 1.16 * 100) / 100,
                            peso: peso == "null" || peso == null ? null : Number(peso),
                            active: 1,
                            caracteristicas: [],
                            dolares: Number(providerId) === 3
                                ? 0
                                : isDolares == "true" || isDolares == true
                                    ? 1
                                    : 0,
                            height: Number(height),
                            width: Number(width),
                            isPC: 0,
                            upc: upc,
                            image_url: [],
                            largo: Number(length),
                            sku: sku,
                            stock: Number(stock),
                            profitMargin: Number(profitMargin),
                        },
                    });
                }
                const precioProveedor = Number(originPrice) * (1 + IVA);
                //  Precio con margen de utilidad
                const precioConUtilidad = precioProveedor + Number(profitMargin);
                // Comisión OpenPay (3.6%)
                const comisionOpenPay = precioConUtilidad * OPENPAY_PERCENT;
                // Precio final al cliente
                const precioFinal = precioConUtilidad + comisionOpenPay + OPENPAY_BASE;
                // Redondeo FINAL (2 decimales)
                const precioFinalRedondeado = Math.round(precioFinal * 100) / 100;
                const insertProduct = await prismaPrincipal_1.prismaPrincipal.products.create({
                    data: {
                        name,
                        price: Number(providerId) !== 1
                            ? Number(precioFinalRedondeado)
                            : Number(newPrice),
                        stock: Number(stock),
                        categoryId: Number(categoryIdVar),
                        marcaId: Number(marcaIdVar),
                        rating: 0,
                        sku,
                        description,
                        image_url: [],
                        providerId: Number(providerId),
                        idProductExt: Number(providerId) === 3 ? clave : idProductExt || clave,
                        caracteristicas: caracteristicas,
                        isPC: 0,
                        upc: upc,
                        width: Number(width),
                        height: Number(height),
                        largo: Number(length),
                        peso: peso == "null" || peso == null ? null : Number(peso),
                    },
                });
                if (insertProduct) {
                    const uploadPromises = files.map((file) => imagekit_service_1.default.upload({
                        file: file.buffer,
                        fileName: file.originalname,
                        folder: `/prod/proveedores/${providerId}/productos/${insertProduct.idProduct}`,
                    }));
                    const results = await Promise.all(uploadPromises);
                    const imageUrls = results.map((img) => img.url);
                    await prismaPrincipal_1.prismaPrincipal.products.update({
                        where: {
                            idProduct: insertProduct.idProduct,
                        },
                        data: {
                            image_url: imageUrls,
                        },
                    });
                    //Insertar sucursales de los proveedores Dico y Tech
                    let parsedBranches = [];
                    if (branches) {
                        parsedBranches =
                            typeof branches === "string" ? JSON.parse(branches) : branches;
                        for (const branche of JSON.parse(branches)) {
                            // 1️⃣ Buscar o crear sucursal
                            let branch = await prismaPrincipal_1.prismaPrincipal.branches.findFirst({
                                where: { name: branche.tienda, providerId: Number(providerId) },
                            });
                            if (!branch) {
                                branch = await prismaPrincipal_1.prismaPrincipal.branches.create({
                                    data: {
                                        name: branche.tienda,
                                        providerId: Number(providerId),
                                    },
                                });
                            }
                            // 2️⃣ Buscar producto
                            const product = await prismaPrincipal_1.prismaPrincipal.products.findFirst({
                                where: {
                                    idProduct: Number(insertProduct.idProduct),
                                    active: 1,
                                },
                            });
                            if (!product) {
                                console.log("Producto no encontrado");
                                return;
                            }
                            // 3️⃣ Buscar stock
                            const stock = await prismaPrincipal_1.prismaPrincipal.product_stock.findFirst({
                                where: {
                                    productId: Number(product.idProduct),
                                    branchId: Number(branch.idBranche),
                                },
                            });
                            // 4️⃣ Crear o actualizar stock
                            if (stock) {
                                await prismaPrincipal_1.prismaPrincipal.product_stock.update({
                                    where: { idProductStock: stock.idProductStock },
                                    data: { stock: Number(branche.stock) },
                                });
                            }
                            else {
                                await prismaPrincipal_1.prismaPrincipal.product_stock.create({
                                    data: {
                                        productId: Number(product.idProduct),
                                        branchId: Number(branch.idBranche),
                                        stock: Number(branche.stock),
                                    },
                                });
                            }
                        }
                    }
                    (0, webhook_1.processFrontEndData)({
                        idProduct: Number(insertProduct.idProduct),
                        idProductExt: insertProduct.idProductExt,
                        name: insertProduct.name,
                        description: insertProduct.description,
                        price: insertProduct.price,
                        stock: insertProduct.stock,
                        sku: insertProduct.sku,
                        upc: insertProduct.upc,
                        rating: insertProduct.rating,
                        imageUrl: imageUrls,
                        createdAt: insertProduct.createdAt,
                        categoryId: Number(insertProduct.categoryId),
                        providerId: Number(insertProduct.providerId),
                        caracteristicas: insertProduct.caracteristicas,
                    }, isPc == null || isPc == "0" || isPc == "false"
                        ? "newProductComponent"
                        : "newProduct");
                    // const recordProductsProveedor =
                    //   await prismaPrincipal.products.findMany({
                    //     where: {
                    //       providerId: Number(providerId),
                    //       active: 1,
                    //     },
                    //     orderBy: {
                    //       idProduct: "desc",
                    //     },
                    //     include: {
                    //       reviews: true,
                    //     },
                    //   });
                    return res.status(200).json({
                        ok: true,
                        message: "OK!",
                        data: {
                            data: bigIntToNumber({
                                ...insertProduct,
                                image_url: imageUrls,
                                imageUrls: imageUrls,
                            }),
                        },
                    });
                }
            }
        }
        //}
    }
    catch (error) {
        console.log("error en dar de alta producto");
        console.log(error);
        return res.status(500).json({
            ok: false,
            message: "Error interno del servidor",
            error: error.message,
        });
    }
};
exports.newProductPcinbox = newProductPcinbox;
const getProduct = async (req, res) => {
    try {
        const { idProduct } = req.params;
        if (!idProduct) {
            return res.status(400).json({
                ok: false,
                message: "Parametro idProduct no encontrado",
            });
        }
        const findProduct = await prismaPrincipal_1.prismaPrincipal.products.findFirst({
            where: {
                idProduct: Number(idProduct),
                active: 1,
            },
            include: {
                reviews: true,
                product_stock: {
                    include: {
                        branches: true,
                    },
                },
            },
        });
        return res.status(200).json({
            ok: true,
            message: "Data de producto",
            data: {
                data: findProduct
                    ? bigIntToNumber({
                        ...findProduct,
                        createdAt: findProduct?.createdAt,
                        idProduct: Number(findProduct?.idProduct),
                        description: findProduct?.description,
                        name: findProduct?.name,
                        rating: findProduct?.rating,
                        product_stock: findProduct.product_stock.map((productStock) => ({
                            ...productStock,
                            idProductStock: Number(productStock.idProductStock),
                            branchId: Number(productStock?.branchId),
                            productId: Number(productStock?.productId),
                            stock: Number(productStock?.stock),
                            branches: {
                                ...productStock.branches,
                                city: productStock?.branches?.city,
                                idBranche: Number(productStock?.branches?.idBranche),
                                name: productStock?.branches?.name,
                                providerId: Number(productStock?.branches?.providerId),
                            },
                        })),
                        reviews: findProduct?.reviews.map((review) => ({
                            idReview: Number(review.idReview),
                            productId: Number(review.productId),
                            rating: review.rating ?? null,
                            title: review.title ?? null,
                            description: review.description ?? null,
                            date: review.date ? review?.date?.toISOString() : null,
                            reviewerName: review.reviewerName ?? null,
                            userId: review.userId ? Number(review.userId) : null,
                        })),
                        imageUrl: findProduct?.image_url,
                        price: findProduct?.price,
                        stock: findProduct?.stock,
                        caracteristicas: findProduct?.caracteristicas,
                    })
                    : null,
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
exports.getProduct = getProduct;
const editProductPcinbox = async (req, res) => {
    try {
        const { idProduct, name, description, stock, price, sku, isPc, caracteristicas, upc, providerId, image_url, } = req.body;
        const recordProduct = await prismaPrincipal_1.prismaPrincipal.products.findFirst({
            where: {
                idProduct: Number(idProduct),
            },
        });
        if (!recordProduct) {
            return res.status(400).json({
                ok: false,
                message: "Producto no encontrado " + name,
            });
        }
        // const uploadedUrls: string[] = [];
        // for (let i = 0; i < image_url.length; i++) {
        //   const file = image_url[i];
        //   // Si es una URL de ImageKit, la dejamos tal cual
        //   if (
        //     typeof file === "string" &&
        //     file.startsWith("https://ik.imagekit.io")
        //   ) {
        //     uploadedUrls.push(file);
        //   } else {
        //     // Subimos solo archivos locales (File o blob)
        //     const uploadImagePromise = await imageKit.upload({
        //       file, // File o blob
        //       fileName: `Imagen${i}`,
        //       folder: `/local/proveedores/${providerId}/productos/${recordProduct.idProduct}`,
        //     });
        //     uploadedUrls.push(uploadImagePromise.url);
        //   }
        // }
        const updateProduct = await prismaPrincipal_1.prismaPrincipal.products.update({
            where: {
                idProduct: Number(idProduct),
            },
            data: {
                name,
                description,
                price: Number(price),
                sku,
                stock: Number(stock),
                caracteristicas: caracteristicas,
                upc,
                providerId: Number(providerId),
                // image_url: uploadedUrls,
            },
        });
        if (updateProduct) {
            (0, webhook_1.processFrontEndData)({
                idProduct: Number(updateProduct.idProduct),
                idProductExt: updateProduct.idProductExt,
                name: updateProduct.name,
                description: updateProduct.description,
                caracteristicas: updateProduct.caracteristicas,
                price: updateProduct.price,
                stock: updateProduct.stock,
                sku: updateProduct.sku,
                rating: updateProduct.rating,
                upc: updateProduct.upc,
                // image_url: updateProduct.image_url,
                categoryId: Number(updateProduct.categoryId),
                providerId: Number(updateProduct.providerId),
                createdAt: updateProduct.createdAt,
                active: updateProduct.active,
            }, isPc == null || isPc == 0 ? "updateProductComponent" : "updateProduct");
            (0, webhook_1.processFrontEndData)({
                idProduct: Number(updateProduct.idProduct),
                price: updateProduct.price,
                stock: updateProduct.stock,
            }, "updateCart");
            return res.status(200).json({
                ok: true,
                message: "Producto actualizado correctamente",
                data: {
                    data: bigIntToNumber(updateProduct),
                },
            });
        }
    }
    catch (error) {
        return res.status(500).json({
            ok: false,
            message: "Error interno del servidor",
            error: error.message,
        });
    }
};
exports.editProductPcinbox = editProductPcinbox;
const removeProductPcinbox = async (req, res) => {
    try {
        const { idProduct } = req.body;
        if (!idProduct) {
            return res.status(400).json({
                ok: false,
                message: "Faltan campos por enviar",
            });
        }
        const slcProduct = await prismaPrincipal_1.prismaPrincipal.products.findFirst({
            where: {
                idProduct: Number(idProduct),
            },
        });
        if (!slcProduct) {
            return res.status(400).json({
                ok: false,
                message: `Producto no encontrado idProduct=${idProduct}`,
            });
        }
        if (slcProduct.active == 0) {
            return res.status(400).json({
                ok: false,
                message: "El producto ya está dado de baja.",
            });
        }
        await prismaPrincipal_1.prismaPrincipal.products.updateMany({
            data: {
                active: 0,
            },
            where: {
                idProduct: Number(idProduct),
            },
        });
        return res.status(200).json({
            ok: true,
            message: "Producto dado de baja correctamente",
        });
    }
    catch (error) {
        return res.status(500).json({
            ok: false,
            message: "Error interno del servidor",
        });
    }
};
exports.removeProductPcinbox = removeProductPcinbox;
const getProductByCategoryIdAndIdProduct = async (req, res) => {
    const { idProduct, categoryId, name } = req.body;
    const authHeader = req.headers.authorization;
    let decoded = null;
    if (authHeader && authHeader.startsWith("Bearer ")) {
        try {
            const token = authHeader.split(" ")[1];
            if (token) {
                decoded = jsonwebtoken_1.default.verify(token, process.env.KEY_JWT || "");
            }
        }
        catch (error) {
            // Ignorar errores del JWT
            decoded = null;
        }
    }
    try {
        // Convertimos "null" strings a null reales
        const parsedIdProduct = idProduct === "null" ? null : Number(idProduct);
        const parsedCategoryId = categoryId === "null" ? null : Number(categoryId);
        const parsedName = name === "null" ? null : name;
        // Caso: todos los filtros vacíos => retornar array vacío
        if (!parsedIdProduct && !parsedCategoryId && !parsedName) {
            return res.status(200).json({
                ok: true,
                message: "OK!",
                data: { data: [] },
            });
        }
        // Función para mapear productos de forma consistente
        const formatProducts = (products) => products.map((item) => {
            let isFavorite = false;
            const idUser = Number(decoded?.idUser);
            if (idUser && item?.favorites?.length > 0) {
                isFavorite = item.favorites
                    .filter((fav) => fav.active === 1)
                    .some((fav) => Number(fav.userId) === idUser &&
                    Number(fav.productId) === Number(item.idProduct));
            }
            return {
                ...item,
                idProduct: Number(item.idProduct),
                categoryId: Number(item.categoryId),
                marcaId: Number(item.marcaId),
                providerId: Number(item.providerId),
                marca: {
                    idMarca: Number(item.marca?.idMarca),
                    name: item.marca?.name,
                },
                categories: {
                    idCategorie: Number(item.categories?.idCategorie),
                    name: item.categories?.name,
                },
                nameCategoria: item.categories?.name,
                nameMarca: item.marca?.name,
                reviews: item.reviews?.map((r) => ({
                    ...r,
                    idReview: Number(r.idReview), // convertir BigInt
                    idProduct: Number(r.idProduct),
                    rating: r.rating, // si es BigInt
                    date: r.date || null,
                })),
                isFavorite,
                product_stock: item.product_stock.map((productStock) => ({
                    ...productStock,
                    idProductStock: Number(productStock.idProductStock),
                    branchId: Number(productStock?.branchId),
                    productId: Number(productStock?.productId),
                    stock: Number(productStock?.stock),
                    branches: {
                        ...productStock.branches,
                        city: productStock?.branches?.city,
                        idBranche: Number(productStock?.branches?.idBranche),
                        name: productStock?.branches?.name,
                        providerId: Number(productStock?.branches?.providerId),
                    },
                })),
            };
        });
        let products = [];
        if (parsedIdProduct) {
            // Buscar por ID de producto
            const product = await prismaPrincipal_1.prismaPrincipal.products.findFirst({
                where: { idProduct: parsedIdProduct, active: 1 },
                include: {
                    favorites: true,
                    product_stock: {
                        include: {
                            branches: true,
                        },
                    },
                },
            });
            if (!product) {
                return res
                    .status(200)
                    .json({ ok: true, message: "OK!", data: { data: [] } });
            }
            // Traer todos los productos de la misma categoría
            products = await prismaPrincipal_1.prismaPrincipal.products.findMany({
                where: { categoryId: product.categoryId, active: 1 },
                include: {
                    reviews: true,
                    marca: true,
                    categories: true,
                    favorites: true,
                    product_stock: {
                        include: {
                            branches: true,
                        },
                    },
                },
            });
        }
        else if (parsedName) {
            // Buscar por nombre (contiene)
            const product = await prismaPrincipal_1.prismaPrincipal.products.findFirst({
                where: { name: { contains: parsedName }, active: 1 },
                include: {
                    favorites: true,
                    product_stock: {
                        include: {
                            branches: true,
                        },
                    },
                },
            });
            if (!product) {
                return res
                    .status(200)
                    .json({ ok: true, message: "OK!", data: { data: [] } });
            }
            products = await prismaPrincipal_1.prismaPrincipal.products.findMany({
                where: { categoryId: product.categoryId, active: 1 },
                include: {
                    reviews: true,
                    marca: true,
                    favorites: true,
                    categories: true,
                    product_stock: {
                        include: {
                            branches: true,
                        },
                    },
                },
            });
        }
        else if (parsedCategoryId) {
            // Buscar por categoría
            products = await prismaPrincipal_1.prismaPrincipal.products.findMany({
                where: { categoryId: parsedCategoryId, active: 1 },
                include: {
                    reviews: true,
                    marca: true,
                    favorites: true,
                    categories: true,
                    product_stock: {
                        include: {
                            branches: true,
                        },
                    },
                },
            });
        }
        const sortedProducts = bigIntToNumber(formatProducts(products)).sort((a, b) => {
            if (parsedIdProduct) {
                if (a.idProduct === parsedIdProduct)
                    return -1;
                if (b.idProduct === parsedIdProduct)
                    return 1;
            }
            return 0;
        });
        const marcas = Array.from(new Map(sortedProducts.map((p) => [
            p.marca.idMarca,
            { idMarca: p.marca.idMarca, name: p.marca.name },
        ])).values());
        return res.status(200).json({
            ok: true,
            message: "OK!",
            data: {
                data: sortedProducts,
                marcas: marcas,
            },
        });
    }
    catch (error) {
        console.log(error.message);
        return res.status(500).json({
            ok: false,
            message: "Ocurrió un error inesperado",
        });
    }
};
exports.getProductByCategoryIdAndIdProduct = getProductByCategoryIdAndIdProduct;
const searchProductInput = async (req, res) => {
    try {
        const { q } = req.query;
        if (!q || q === undefined || q === null) {
            return res
                .status(400)
                .json({ ok: false, message: "Valor no encontrado" });
        }
        if (q) {
            if (!q) {
                return res.json({ data: [] });
            }
            const products = await prismaPrincipal_1.prismaPrincipal.$queryRaw `
  SELECT * FROM products
  WHERE active = 1
    AND (
      LOWER(name) LIKE LOWER(${`%${q}%`})
      OR LOWER(description) LIKE LOWER(${`%${q}%`})
      OR LOWER(sku) LIKE LOWER(${`%${q}%`})
      OR LOWER(upc) LIKE LOWER(${`%${q}%`})
      OR LOWER(idProductExt) LIKE LOWER(${`%${q}%`})
    )
  LIMIT 20;
`;
            return res.json({ data: bigIntToNumber(products) });
        }
    }
    catch (error) {
        return res.status(500).json({
            ok: false,
            message: "Error interno del servidor",
        });
    }
};
exports.searchProductInput = searchProductInput;
const getProductGoogleSearchConsole = async (req, res) => {
    try {
        const { identifier } = req.params;
        let product = [];
        // Buscar por idProduct si es numérico
        if (!isNaN(Number(identifier))) {
            const result = await prismaPrincipal_1.prismaPrincipal.products.findUnique({
                where: { idProduct: Number(identifier) },
                include: {
                    reviews: true,
                    product_stock: {
                        include: { branches: true },
                    },
                },
            });
            if (result)
                product.push(result);
        }
        // Si no encontró por id, buscar por coincidencia parcial
        if (product.length === 0) {
            const results = await prismaPrincipal_1.prismaPrincipal.products.findMany({
                where: {
                    active: 1,
                    OR: [
                        { name: { contains: identifier.toLowerCase() } },
                        { description: { contains: identifier.toLowerCase() } },
                        { sku: { contains: identifier.toLowerCase() } },
                        { upc: { contains: identifier.toLowerCase() } },
                        { idProductExt: { contains: identifier.toLowerCase() } },
                    ],
                },
                include: {
                    reviews: true,
                    product_stock: {
                        include: { branches: true },
                    },
                },
                take: 20,
            });
            if (results.length > 0)
                product = results;
        }
        if (product.length === 0) {
            return res
                .status(404)
                .json({ ok: false, data: [], message: "Producto no encontrado" });
        }
        // Formatear datos igual que antes
        const formattedProducts = product.map((prod) => bigIntToNumber({
            ...prod,
            idProduct: Number(prod.idProduct),
            product_stock: prod.product_stock.map((stock) => ({
                ...stock,
                idProductStock: Number(stock.idProductStock),
                branchId: Number(stock.branchId),
                productId: Number(stock.productId),
                stock: Number(stock.stock),
                branches: {
                    ...stock.branches,
                    idBranche: Number(stock.branches.idBranche),
                    providerId: Number(stock.branches.providerId),
                },
            })),
            reviews: prod.reviews.map((review) => ({
                idReview: Number(review.idReview),
                productId: Number(review.productId),
                rating: review.rating ?? null,
                title: review.title ?? null,
                description: review.description ?? null,
                date: review.date ? review.date.toISOString() : null,
                reviewerName: review.reviewerName ?? null,
                userId: review.userId ? Number(review.userId) : null,
            })),
        }));
        return res.status(200).json({
            ok: true,
            data: { data: formattedProducts },
        });
    }
    catch (error) {
        console.log(error);
        return res.status(500).json({
            ok: false,
            message: "Error interno del servidor",
        });
    }
};
exports.getProductGoogleSearchConsole = getProductGoogleSearchConsole;
const getAllProductsForSitemap = async (req, res) => {
    try {
        const dataAllProducts = await prismaPrincipal_1.prismaPrincipal?.products?.findMany({
            select: {
                idProduct: true,
            },
        });
        return res.status(200).json({
            ok: true,
            data: {
                data: bigIntToNumber(dataAllProducts),
            },
        });
    }
    catch (error) {
        return res.status(500).json({
            ok: false,
            message: "Error interno del servidor",
        });
    }
};
exports.getAllProductsForSitemap = getAllProductsForSitemap;
const getOrCreateCategoryId = async (nameExtProp, proveedorIdProp, res) => {
    try {
        // Buscar mapeo existente
        const slcIdCategoriaLocal = await prismaPrincipal_1.prismaPrincipal.categoriamapeo.findFirst({
            where: {
                nameExt: nameExtProp,
                providerId: proveedorIdProp,
            },
        });
        if (slcIdCategoriaLocal)
            return slcIdCategoriaLocal.categoriaLocalId;
        // Buscar categoría local similar
        let categoriaLocalId = await findCategoriaSimilar(nameExtProp);
        // Si no hay categoría similar, crear una nueva
        if (!categoriaLocalId) {
            const nuevaCategoria = await prismaPrincipal_1.prismaPrincipal.categories.create({
                data: { name: nameExtProp },
            });
            categoriaLocalId = nuevaCategoria.idCategorie;
        }
        // Crear el mapeo
        const insertCategoriaMapeo = await prismaPrincipal_1.prismaPrincipal.categoriamapeo.create({
            data: {
                nameExt: nameExtProp,
                providerId: proveedorIdProp,
                categoriaLocalId,
            },
        });
        return insertCategoriaMapeo.categoriaLocalId;
    }
    catch (error) {
        return res.status(500).json({
            ok: false,
            message: "Error al insertar o consultar categoriaId",
            error: error.message,
        });
    }
};
const getOrCreateMarcaId = async (nameExtProp, proveedorIdProp, res) => {
    try {
        // Buscar mapeo existente
        const slcMarcaMapeo = await prismaPrincipal_1.prismaPrincipal.marcamapeo.findFirst({
            where: {
                nameExt: nameExtProp,
                providerId: proveedorIdProp,
            },
        });
        if (slcMarcaMapeo)
            return slcMarcaMapeo.marcaLocalId;
        // Buscar marca local similar
        let marcaLocalId = await findMarcaSimilar(nameExtProp);
        // Si no hay marca similar, crear una nueva
        if (!marcaLocalId) {
            const newMarca = await prismaPrincipal_1.prismaPrincipal.marca.create({
                data: { name: nameExtProp },
            });
            marcaLocalId = newMarca.idMarca;
        }
        // Crear el mapeo
        const insertMarcaMapeo = await prismaPrincipal_1.prismaPrincipal.marcamapeo.create({
            data: {
                nameExt: nameExtProp,
                providerId: proveedorIdProp,
                marcaLocalId,
            },
        });
        return insertMarcaMapeo.marcaLocalId;
    }
    catch (error) {
        return res.status(500).json({
            ok: false,
            message: "Error al insertar o consultar la marcaId",
            error: error.message,
        });
    }
};
const normalizarText = (textProp) => {
    return textProp
        .toLowerCase()
        .trim()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^\w\s]/g, "")
        .replace(/\s+/g, " ");
};
const findCategoriaSimilar = async (nombreExterno, umbral = 0.6) => {
    // Normalizar el nombre externo
    const nombreNormalizado = normalizarText(nombreExterno);
    // Obtener todas las categorías locales
    const categoriasLocales = await prismaPrincipal_1.prismaPrincipal.categories.findMany();
    for (const categoria of categoriasLocales) {
        // Normalizar el nombre local también
        const nombreLocalNormalizado = normalizarText(categoria.name);
        // Calcular similitud entre ambos
        const similitud = stringSimilarity.compareTwoStrings(nombreNormalizado, nombreLocalNormalizado);
        if (similitud >= umbral) {
            return categoria.idCategorie;
        }
    }
    return null;
};
const findMarcaSimilar = async (nombreExterno, umbral = 0.6) => {
    // Normalizar el nombre externo
    const nombreNormalizado = normalizarText(nombreExterno);
    // Obtener todas las categorías locales
    const marcasLocales = await prismaPrincipal_1.prismaPrincipal.marca.findMany();
    for (const marca of marcasLocales) {
        // Normalizar el nombre local también
        if (marca.name) {
            const nombreLocalNormalizado = normalizarText(marca.name);
            // Calcular similitud entre ambos
            const similitud = stringSimilarity.compareTwoStrings(nombreNormalizado, nombreLocalNormalizado);
            if (similitud >= umbral) {
                return marca.idMarca;
            }
        }
    }
    return null;
};
// Convierte recursivamente BigInt a Number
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
//# sourceMappingURL=products.controller.js.map