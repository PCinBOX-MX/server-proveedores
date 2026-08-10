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
exports.getAllProductsForSitemap = exports.getProductGoogleSearchConsole = exports.searchProductInput = exports.getProductByCategoryIdAndIdProduct = exports.reactivateProductPcinbox = exports.removeProductPcinbox = exports.editProductPcinbox = exports.getSoftwareLicenseFilters = exports.getSoftwareLicenses = exports.getProduct = exports.getProductReviews = exports.newProductPcinbox = exports.getAllProduct = void 0;
const prismaClient_1 = require("../db/prismaClient");
const webhook_1 = require("./../services/webhook");
const stringSimilarity = __importStar(require("string-similarity"));
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const techsmart_service_1 = require("../services/techsmart/techsmart.service");
const techsmart_constants_1 = require("../constants/techsmart.constants");
const branches_constants_1 = require("../constants/branches.constants");
const core_1 = require("@pcinbox/core");
const branch_stock_service_1 = require("../services/branch-stock.service");
const exchange_rate_service_1 = require("../services/exchange-rate.service");
const techsmart_pricing_util_1 = require("../services/techsmart/techsmart-pricing.util");
const software_category_service_1 = require("../services/software-category.service");
const pagination_util_1 = require("../utils/pagination.util");
const product_images_util_1 = require("../utils/product-images.util");
const getAllProduct = async (req, res) => {
    try {
        // const { page = 1, limit = 8 } = req.query;
        // const pageNumber = Number(page);
        // const pageSize = Number(limit);
        const whereCondition = {
            active: 1,
            providerId: core_1.PCINBOX_PROVIDER_ID,
        };
        const [products, total] = await Promise.all([
            prismaClient_1.prisma.products.findMany({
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
            prismaClient_1.prisma.products.count({
                where: whereCondition,
            }),
        ]);
        return res.status(200).json({
            ok: true,
            data: bigIntToNumber(products.map((item) => addReviewMetrics({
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
    //   const product = await prisma.products.findMany({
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
        const { idProductExt, name, description, newPrice, originPrice, sku, stock, upc, providerId, nameMarca, nameCategory, isPc, caracteristicas, clave, categoryId, marcaId, width, height, length, branches, profitMargin, peso, isDolares, originPriceMxn: originPriceMxnFlag, licenseType, } = req.body;
        const r = (n) => Math.round(n * 100) / 100;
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
        const normalizedLicenseType = licenseType
            ? String(licenseType).toLowerCase()
            : null;
        if (normalizedLicenseType && !(0, software_category_service_1.isLicenseType)(normalizedLicenseType)) {
            return res.status(400).json({
                ok: false,
                message: "El tipo de licencia es inválido",
            });
        }
        if (normalizedLicenseType &&
            (Number(providerId) !== core_1.PCINBOX_PROVIDER_ID ||
                isPc == "1" ||
                isPc == "true")) {
            return res.status(400).json({
                ok: false,
                message: "Las licencias solo pueden registrarse para PCInBOX",
            });
        }
        const productKey = clave || idProductExt;
        if (productKey) {
            const existProductActive = await prismaClient_1.prisma.products.findFirst({
                where: {
                    idProductExt: productKey,
                    providerId: Number(providerId),
                    active: 1,
                },
            });
            if (existProductActive) {
                return res.status(400).json({
                    ok: false,
                    message: `La clave ${productKey} ya existe en el sistema.`,
                });
            }
            const existProductInactive = await prismaClient_1.prisma.products.findFirst({
                where: {
                    idProductExt: productKey,
                    providerId: Number(providerId),
                    active: 0,
                },
            });
            // Reactivar registro dado de baja (no crear duplicado)
            if (existProductInactive) {
                const parsedCaracteristicas = (0, product_images_util_1.parseMaybeJson)(caracteristicas, caracteristicas);
                const imageUrls = await (0, product_images_util_1.uploadProductImageFiles)(files, providerId, existProductInactive.idProduct);
                let originMxn = Number(originPrice);
                const productInUsd = isDolares == "true" || isDolares == true || isDolares == 1;
                const alreadyConverted = originPriceMxnFlag == "true" ||
                    originPriceMxnFlag === true ||
                    originPriceMxnFlag == 1;
                if (Number(providerId) !== core_1.PCINBOX_PROVIDER_ID &&
                    productInUsd &&
                    !alreadyConverted) {
                    const tipoCambio = await (0, exchange_rate_service_1.getUsdToMxnRate)();
                    if (tipoCambio <= 0) {
                        return res.status(503).json({
                            ok: false,
                            message: "No se pudo obtener el tipo de cambio Banxico (FIX). Configura BANXICO_TOKEN.",
                        });
                    }
                    originMxn = Number(originPrice) * tipoCambio;
                }
                const precioFinalRedondeado = Number(providerId) !== core_1.PCINBOX_PROVIDER_ID
                    ? (0, techsmart_pricing_util_1.calculateRetailPrice)(originMxn, Number(profitMargin))
                    : Number(newPrice);
                let marcaIdVar = marcaId ?? existProductInactive.marcaId;
                let categoryIdVar = categoryId ?? existProductInactive.categoryId;
                if (normalizedLicenseType) {
                    const softwareCategory = await (0, software_category_service_1.getSoftwareCategory)();
                    categoryIdVar = softwareCategory.idCategorie;
                }
                else if (isPc != "1" && isPc != "true") {
                    if (!marcaIdVar && nameMarca) {
                        marcaIdVar = await getOrCreateMarcaId(nameMarca, providerId, res);
                    }
                    if (!categoryIdVar && nameCategory) {
                        categoryIdVar = await getOrCreateCategoryId(nameCategory, providerId, res);
                    }
                }
                if (Number(providerId) !== core_1.PCINBOX_PROVIDER_ID) {
                    const existingProviderRow = await prismaClient_1.prisma.products_providers.findFirst({
                        where: {
                            idProductExt: productKey,
                            providerId: Number(providerId),
                        },
                    });
                    if (existingProviderRow) {
                        await prismaClient_1.prisma.products_providers.update({
                            where: {
                                idProductProvider: existingProviderRow.idProductProvider,
                            },
                            data: {
                                active: 1,
                                name,
                                description: description || "",
                                price: (0, techsmart_pricing_util_1.roundMoney)(originMxn || Number(originPrice) || 0),
                                stock: Number(stock),
                                sku,
                                upc,
                                image_url: imageUrls,
                                profitMargin: Number(profitMargin),
                                peso: peso == "null" || peso == null ? null : Number(peso),
                            },
                        });
                    }
                    else {
                        await prismaClient_1.prisma.products_providers.create({
                            data: {
                                idProductExt: productKey,
                                providerId: Number(providerId),
                                name,
                                description: description || "",
                                price: (0, techsmart_pricing_util_1.roundMoney)(originMxn || Number(originPrice) || 0),
                                peso: peso == "null" || peso == null ? null : Number(peso),
                                active: 1,
                                caracteristicas: [],
                                dolares: productInUsd ? 1 : 0,
                                height: Number(height),
                                width: Number(width),
                                isPC: 0,
                                upc,
                                image_url: imageUrls,
                                largo: Number(length),
                                sku,
                                stock: Number(stock),
                                profitMargin: Number(profitMargin),
                            },
                        });
                    }
                }
                const updateProduct = await prismaClient_1.prisma.products.update({
                    where: { idProduct: existProductInactive.idProduct },
                    data: {
                        active: 1,
                        name,
                        description,
                        price: Number(precioFinalRedondeado) || Number(existProductInactive.price),
                        stock: Number(stock),
                        sku,
                        upc,
                        image_url: imageUrls,
                        caracteristicas: parsedCaracteristicas,
                        licenseType: normalizedLicenseType,
                        isPC: isPc == "1" || isPc == "true" ? 1 : 0,
                        ...(categoryIdVar != null
                            ? { categoryId: Number(categoryIdVar) }
                            : {}),
                        ...(marcaIdVar != null ? { marcaId: Number(marcaIdVar) } : {}),
                        peso: peso == "null" || peso == null ? null : Number(peso),
                    },
                });
                (0, webhook_1.processFrontEndData)({
                    idProduct: Number(updateProduct.idProduct),
                    idProductExt: updateProduct.idProductExt,
                    name: updateProduct.name,
                    description: updateProduct.description,
                    price: updateProduct.price,
                    stock: updateProduct.stock,
                    sku: updateProduct.sku,
                    upc: updateProduct.upc,
                    rating: updateProduct.rating,
                    imageUrl: imageUrls,
                    createdAt: updateProduct.createdAt,
                    categoryId: Number(updateProduct.categoryId),
                    providerId: Number(updateProduct.providerId),
                    caracteristicas: updateProduct.caracteristicas,
                }, isPc == null || isPc == "0" || isPc == "false"
                    ? "newProductComponent"
                    : "newProduct");
                return res.status(200).json({
                    ok: true,
                    message: "Producto reactivado correctamente",
                    data: {
                        data: bigIntToNumber({
                            ...updateProduct,
                            image_url: imageUrls,
                            imageUrls,
                        }),
                    },
                });
            }
        }
        if (isPc == "1" || isPc == "true") {
            const insertProduct = await prismaClient_1.prisma.products.create({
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
                const imageUrls = await (0, product_images_util_1.uploadProductImageFiles)(files, providerId, insertProduct.idProduct);
                await prismaClient_1.prisma.products.update({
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
            if (normalizedLicenseType) {
                const softwareCategory = await (0, software_category_service_1.getSoftwareCategory)();
                categoryIdVar = softwareCategory.idCategorie;
            }
            if (!marcaIdVar && nameMarca) {
                marcaIdVar = await getOrCreateMarcaId(nameMarca, providerId, res);
            }
            if (!categoryIdVar && nameCategory) {
                categoryIdVar = await getOrCreateCategoryId(nameCategory, providerId, res);
            }
            if (marcaIdVar && categoryIdVar) {
                let originMxn = Number(originPrice);
                const productInUsd = isDolares == "true" || isDolares == true || isDolares == 1;
                const alreadyConverted = originPriceMxnFlag == "true" ||
                    originPriceMxnFlag === true ||
                    originPriceMxnFlag == 1;
                if (Number(providerId) !== core_1.PCINBOX_PROVIDER_ID) {
                    let findIdProductExt = await prismaClient_1.prisma?.products_providers?.findFirst({
                        where: {
                            idProductExt: Number(providerId) === branches_constants_1.DICOTECH_PROVIDER_ID
                                ? clave
                                : idProductExt || clave,
                            providerId: Number(providerId),
                        },
                    });
                    if (findIdProductExt) {
                        return res.status(400).json({
                            ok: false,
                            message: `La clave ${idProductExt || clave} ya existe en la tabla products_providers`,
                        });
                    }
                    if (Number(providerId) !== core_1.PCINBOX_PROVIDER_ID &&
                        productInUsd &&
                        !alreadyConverted) {
                        const tipoCambio = await (0, exchange_rate_service_1.getUsdToMxnRate)();
                        if (tipoCambio <= 0) {
                            return res.status(503).json({
                                ok: false,
                                message: "No se pudo obtener el tipo de cambio Banxico (FIX). Configura BANXICO_TOKEN.",
                            });
                        }
                        originMxn = Number(originPrice) * tipoCambio;
                    }
                    await prismaClient_1.prisma?.products_providers.create({
                        data: {
                            idProductExt: Number(providerId) === branches_constants_1.DICOTECH_PROVIDER_ID
                                ? clave
                                : idProductExt || clave,
                            providerId: Number(providerId),
                            name: name,
                            description: description || "",
                            price: (0, techsmart_pricing_util_1.roundMoney)(originMxn),
                            peso: peso == "null" || peso == null ? null : Number(peso),
                            active: 1,
                            caracteristicas: [],
                            dolares: productInUsd ? 1 : 0,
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
                const precioFinalRedondeado = Number(providerId) !== core_1.PCINBOX_PROVIDER_ID
                    ? (0, techsmart_pricing_util_1.calculateRetailPrice)(originMxn, Number(profitMargin))
                    : Number(newPrice);
                const insertProduct = await prismaClient_1.prisma.products.create({
                    data: {
                        name,
                        price: Number(precioFinalRedondeado),
                        stock: Number(stock),
                        categoryId: Number(categoryIdVar),
                        marcaId: Number(marcaIdVar),
                        rating: 0,
                        sku,
                        description,
                        image_url: [],
                        providerId: Number(providerId),
                        idProductExt: Number(providerId) === branches_constants_1.DICOTECH_PROVIDER_ID
                            ? clave
                            : idProductExt || clave,
                        caracteristicas: caracteristicas,
                        isPC: 0,
                        licenseType: normalizedLicenseType,
                        upc: upc,
                        width: Number(width),
                        height: Number(height),
                        largo: Number(length),
                        peso: peso == "null" || peso == null ? null : Number(peso),
                    },
                });
                if (insertProduct) {
                    const imageUrls = await (0, product_images_util_1.uploadProductImageFiles)(files, providerId, insertProduct.idProduct);
                    await prismaClient_1.prisma.products.update({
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
                            let branch = await prismaClient_1.prisma.branches.findFirst({
                                where: { name: branche.tienda, providerId: Number(providerId) },
                            });
                            if (!branch) {
                                branch = await prismaClient_1.prisma.branches.create({
                                    data: {
                                        name: branche.tienda,
                                        providerId: Number(providerId),
                                    },
                                });
                            }
                            // 2️⃣ Buscar producto
                            const product = await prismaClient_1.prisma.products.findFirst({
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
                            const stock = await prismaClient_1.prisma.product_stock.findFirst({
                                where: {
                                    productId: Number(product.idProduct),
                                    branchId: Number(branch.idBranche),
                                },
                            });
                            // 4️⃣ Crear o actualizar stock
                            if (stock) {
                                await prismaClient_1.prisma.product_stock.update({
                                    where: { idProductStock: stock.idProductStock },
                                    data: { stock: Number(branche.stock) },
                                });
                            }
                            else {
                                await prismaClient_1.prisma.product_stock.create({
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
                    //   await prisma.products.findMany({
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
        if (error instanceof software_category_service_1.SoftwareCategoryMissingError) {
            return res.status(503).json({
                ok: false,
                message: error.message,
            });
        }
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
const getProductReviews = async (req, res) => {
    try {
        const { idProduct } = req.params;
        const page = Math.max(1, Number(req.query.page) || 1);
        const limit = Math.min(20, Math.max(1, Number(req.query.limit) || 5));
        const sort = String(req.query.sort || "1");
        if (!idProduct) {
            return res.status(400).json({
                ok: false,
                message: "Parametro idProduct no encontrado",
            });
        }
        const search = req.query.search ? String(req.query.search) : "";
        let orderBy = {
            date: "desc",
        };
        if (sort === "2")
            orderBy = { date: "asc" };
        else if (sort === "3")
            orderBy = { rating: "desc" };
        else if (sort === "4")
            orderBy = { rating: "asc" };
        const where = { productId: Number(idProduct) };
        if (search) {
            where.OR = [
                { title: { contains: search } },
                { description: { contains: search } }
            ];
        }
        const [reviews, total] = await Promise.all([
            prismaClient_1.prisma.reviews.findMany({
                where,
                orderBy,
                skip: (page - 1) * limit,
                take: limit,
            }),
            prismaClient_1.prisma.reviews.count({ where }),
        ]);
        const mappedReviews = reviews.map((review) => ({
            idReview: Number(review.idReview),
            productId: Number(review.productId),
            rating: review.rating,
            title: review.title,
            description: review.description,
            date: review.date ? new Date(review.date).toISOString() : null,
            reviewerName: review.reviewerName,
            userId: review.userId ? Number(review.userId) : null,
        }));
        const totalPages = total > 0 ? Math.ceil(total / limit) : 0;
        return res.status(200).json({
            ok: true,
            message: "Reseñas del producto",
            data: {
                reviews: bigIntToNumber(mappedReviews),
                pagination: {
                    page,
                    limit,
                    total,
                    totalPages,
                },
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
exports.getProductReviews = getProductReviews;
const getProduct = async (req, res) => {
    try {
        const { idProduct } = req.params;
        if (!idProduct) {
            return res.status(400).json({
                ok: false,
                message: "Parametro idProduct no encontrado",
            });
        }
        const findProduct = await prismaClient_1.prisma.products.findFirst({
            where: {
                idProduct: Number(idProduct),
                active: 1,
            },
            include: {
                product_stock: {
                    include: {
                        branches: true,
                    },
                },
            },
        });
        // -- OPTIMIZACIÓN SENIOR: Calcular métricas desde la BD (O(1) memoria) --
        const productReviewsGroupBy = await prismaClient_1.prisma.reviews.groupBy({
            by: ['rating'],
            _count: { rating: true },
            where: { productId: Number(idProduct) }
        });
        let reviewsCount = 0;
        let totalRating = 0;
        const starCounts = { "1": 0, "2": 0, "3": 0, "4": 0, "5": 0 };
        productReviewsGroupBy.forEach(group => {
            const rating = Number(group.rating);
            const count = group._count.rating;
            if (rating >= 1 && rating <= 5) {
                starCounts[String(rating)] = count;
                reviewsCount += count;
                totalRating += rating * count;
            }
        });
        const averageRating = reviewsCount > 0 ? Math.round((totalRating / reviewsCount) * 100) / 100 : 0;
        const starPercentages = [5, 4, 3, 2, 1].map((star) => {
            const count = starCounts[String(star)];
            const percentage = reviewsCount > 0 ? Math.round((count / reviewsCount) * 100) : 0;
            return { id: star, rating: star, count, percentage };
        });
        let productData = findProduct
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
                imageUrl: findProduct?.image_url,
                price: findProduct?.price,
                stock: findProduct?.stock,
                caracteristicas: findProduct?.caracteristicas,
                reviewsCount,
                averageRating,
                starCounts,
                starPercentages
            })
            : null;
        if (productData &&
            Number(findProduct?.providerId) === techsmart_constants_1.TECHSMART_PROVIDER_ID) {
            const providerRow = await prismaClient_1.prisma.products_providers.findFirst({
                where: {
                    idProductExt: findProduct?.idProductExt ?? "",
                    providerId: techsmart_constants_1.TECHSMART_PROVIDER_ID,
                },
                select: { profitMargin: true },
            });
            const techSmartWs = await (0, techsmart_service_1.enrichProductWithTechSmartWs)({
                idProductExt: findProduct?.idProductExt || null,
                providerId: findProduct?.providerId || 0,
                profitMargin: providerRow?.profitMargin != null
                    ? Number(providerRow.profitMargin)
                    : 0,
            });
            if (techSmartWs.price != null) {
                productData.price = techSmartWs.price;
            }
            if (techSmartWs.stock != null) {
                productData.stock = techSmartWs.stock;
            }
            if (techSmartWs.existencia) {
                productData.techsmartExistencia = techSmartWs.existencia;
            }
            if (techSmartWs.error) {
                productData.techsmartWsError = techSmartWs.error;
            }
        }
        if (productData &&
            (Number(findProduct?.providerId) === techsmart_constants_1.TECHSMART_PROVIDER_ID ||
                Number(findProduct?.providerId) === branches_constants_1.DICOTECH_PROVIDER_ID)) {
            const branchStockHint = Number(findProduct?.providerId) === techsmart_constants_1.TECHSMART_PROVIDER_ID &&
                findProduct?.product_stock?.length
                ? Object.fromEntries(findProduct.product_stock
                    .filter((row) => row.branches?.name)
                    .map((row) => [
                    String(row.branches?.name),
                    Number(row.stock ?? 0),
                ]))
                : undefined;
            const reconciledRows = await (0, branch_stock_service_1.reconcileProductBranchStock)(Number(findProduct.idProduct), Number(findProduct.providerId), Number(productData.stock ?? 0), branchStockHint);
            productData.product_stock = (0, branch_stock_service_1.mapProductStockForResponse)(reconciledRows, Number(findProduct.providerId));
            const branchTotal = productData.product_stock.reduce((sum, row) => sum + Number(row.stock ?? 0), 0);
            if (branchTotal > 0) {
                productData.stock = branchTotal;
            }
        }
        return res.status(200).json({
            ok: true,
            message: "Data de producto",
            data: {
                data: productData,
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
const getSoftwareLicenses = async (req, res) => {
    try {
        const type = String(req.query.type || "").toLowerCase();
        if (!(0, software_category_service_1.isLicenseType)(type)) {
            return res.status(400).json({
                ok: false,
                message: "El bloque de licencias solicitado es inválido",
            });
        }
        const { page, pageSize, skip, take } = (0, pagination_util_1.parsePaginationQuery)(req.query);
        let filters;
        try {
            filters = (0, software_category_service_1.parseSoftwareLicenseFilters)(req.query);
        }
        catch (error) {
            return res.status(400).json({
                ok: false,
                message: error instanceof Error ? error.message : "Los filtros son inválidos",
            });
        }
        const softwareCategory = await (0, software_category_service_1.getSoftwareCategory)();
        const where = (0, software_category_service_1.buildSoftwareLicenseWhere)({
            categoryId: softwareCategory.idCategorie,
            providerId: BigInt(core_1.PCINBOX_PROVIDER_ID),
            type,
            filters,
        });
        const [records, totalRows] = await prismaClient_1.prisma.$transaction([
            prismaClient_1.prisma.products.findMany({
                where,
                include: {
                    reviews: true,
                    marca: true,
                    categories: true,
                    product_stock: { include: { branches: true } },
                },
                orderBy: (0, software_category_service_1.buildSoftwareLicenseOrder)(filters.order),
                skip,
                take,
            }),
            prismaClient_1.prisma.products.count({ where }),
        ]);
        const data = records.map((item) => addReviewMetrics(bigIntToNumber({
            ...item,
            imageUrl: item.image_url,
            nameCategoria: item.categories?.name,
            nameMarca: item.marca?.name,
            isFavorite: false,
        })));
        return res.status(200).json({
            ok: true,
            data,
            pagination: (0, pagination_util_1.buildPaginationMeta)(page, pageSize, totalRows),
        });
    }
    catch (error) {
        if (error instanceof software_category_service_1.SoftwareCategoryMissingError) {
            return res.status(503).json({
                ok: false,
                message: error.message,
            });
        }
        return res.status(500).json({
            ok: false,
            message: "No fue posible consultar las licencias",
            error: error.message,
        });
    }
};
exports.getSoftwareLicenses = getSoftwareLicenses;
const getSoftwareLicenseFilters = async (_req, res) => {
    try {
        const softwareCategory = await (0, software_category_service_1.getSoftwareCategory)();
        const where = (0, software_category_service_1.buildSoftwareLicenseWhere)({
            categoryId: softwareCategory.idCategorie,
            providerId: BigInt(core_1.PCINBOX_PROVIDER_ID),
        });
        const brands = await prismaClient_1.prisma.marca.findMany({
            where: {
                AND: [
                    { products: { some: where } },
                    { name: { not: null } },
                    { NOT: { name: "" } },
                ],
            },
            select: { idMarca: true, name: true },
            orderBy: { name: "asc" },
        });
        return res.status(200).json({
            ok: true,
            data: brands.map((brand) => bigIntToNumber(brand)),
        });
    }
    catch (error) {
        if (error instanceof software_category_service_1.SoftwareCategoryMissingError) {
            return res.status(503).json({
                ok: false,
                message: error.message,
            });
        }
        return res.status(500).json({
            ok: false,
            message: "No fue posible consultar los filtros de licencias",
            error: error.message,
        });
    }
};
exports.getSoftwareLicenseFilters = getSoftwareLicenseFilters;
const editProductPcinbox = async (req, res) => {
    try {
        const { idProduct, idProductExt, name, description, stock, price, sku, isPc, caracteristicas, upc, providerId, image_url, categoryId, marcaId, profitMargin, licenseType, } = req.body;
        const recordProduct = await prismaClient_1.prisma.products.findFirst({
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
        const parsedCaracteristicas = (0, product_images_util_1.parseMaybeJson)(caracteristicas, caracteristicas);
        const files = req.files || [];
        const finalImageUrls = await (0, product_images_util_1.resolveEditedProductImages)({
            imageUrl: image_url,
            files,
            providerId: providerId ?? recordProduct.providerId,
            productId: idProduct,
        });
        const normalizedLicenseType = licenseType === null || licenseType === ""
            ? null
            : licenseType
                ? String(licenseType).toLowerCase()
                : recordProduct.licenseType;
        if (normalizedLicenseType && !(0, software_category_service_1.isLicenseType)(normalizedLicenseType)) {
            return res.status(400).json({
                ok: false,
                message: "El tipo de licencia es inválido",
            });
        }
        if (normalizedLicenseType &&
            Number(providerId ?? recordProduct.providerId) !== core_1.PCINBOX_PROVIDER_ID) {
            return res.status(400).json({
                ok: false,
                message: "Las licencias solo pueden pertenecer a PCInBOX",
            });
        }
        if (profitMargin != null && idProductExt && providerId) {
            await prismaClient_1.prisma.products_providers.updateMany({
                where: {
                    idProductExt: idProductExt,
                    providerId: Number(providerId),
                },
                data: {
                    profitMargin: Number(profitMargin),
                },
            });
        }
        const updateData = {
            name,
            description,
            price: Number(price),
            sku,
            stock: Number(stock),
            caracteristicas: parsedCaracteristicas,
            upc,
            providerId: Number(providerId),
            licenseType: normalizedLicenseType,
        };
        if (finalImageUrls !== undefined) {
            updateData.image_url = finalImageUrls;
        }
        if (categoryId !== undefined) {
            updateData.categoryId = (categoryId && Number(categoryId) !== 0) ? Number(categoryId) : null;
        }
        if (marcaId !== undefined) {
            updateData.marcaId = (marcaId && Number(marcaId) !== 0) ? Number(marcaId) : null;
        }
        if (normalizedLicenseType) {
            const softwareCategory = await (0, software_category_service_1.getSoftwareCategory)();
            updateData.categoryId = softwareCategory.idCategorie;
            updateData.isPC = 0;
        }
        const updateProduct = await prismaClient_1.prisma.products.update({
            where: {
                idProduct: Number(idProduct),
            },
            data: updateData,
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
                imageUrl: updateProduct.image_url,
                categoryId: Number(updateProduct.categoryId),
                providerId: Number(updateProduct.providerId),
                createdAt: updateProduct.createdAt,
                active: updateProduct.active,
            }, isPc == null || isPc == 0 || isPc == "0" || isPc == "false"
                ? "updateProductComponent"
                : "updateProduct");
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
        if (error instanceof software_category_service_1.SoftwareCategoryMissingError) {
            return res.status(503).json({
                ok: false,
                message: error.message,
            });
        }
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
        const slcProduct = await prismaClient_1.prisma.products.findFirst({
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
        await prismaClient_1.prisma.products.updateMany({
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
/** Reactiva un producto ya existente (solo active = 1). No pide imágenes ni datos de alta. */
const reactivateProductPcinbox = async (req, res) => {
    try {
        const { idProduct } = req.body;
        if (!idProduct) {
            return res.status(400).json({
                ok: false,
                message: "Faltan campos por enviar",
            });
        }
        const slcProduct = await prismaClient_1.prisma.products.findFirst({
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
        if (Number(slcProduct.active) === 1) {
            return res.status(400).json({
                ok: false,
                message: "El producto ya está activo en el sistema.",
            });
        }
        await prismaClient_1.prisma.products.update({
            where: {
                idProduct: Number(idProduct),
            },
            data: {
                active: 1,
            },
        });
        if (slcProduct.idProductExt && slcProduct.providerId) {
            await prismaClient_1.prisma.products_providers.updateMany({
                where: {
                    idProductExt: slcProduct.idProductExt,
                    providerId: slcProduct.providerId,
                },
                data: {
                    active: 1,
                },
            });
        }
        return res.status(200).json({
            ok: true,
            message: "Producto dado de alta correctamente",
        });
    }
    catch (error) {
        return res.status(500).json({
            ok: false,
            message: "Error interno del servidor",
            error: error?.message,
        });
    }
};
exports.reactivateProductPcinbox = reactivateProductPcinbox;
const getProductByCategoryIdAndIdProduct = async (req, res) => {
    const { idProduct, categoryId, name, marcaName } = req.body;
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
        const parsedMarcaName = marcaName === "null" ? null : marcaName;
        // Caso: todos los filtros vacíos => retornar array vacío
        if (!parsedIdProduct && !parsedCategoryId && !parsedName && !parsedMarcaName) {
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
            return addReviewMetrics({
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
            });
        });
        let products = [];
        if (parsedIdProduct) {
            // Buscar por ID de producto
            const product = await prismaClient_1.prisma.products.findFirst({
                where: {
                    idProduct: parsedIdProduct,
                    active: 1,
                    stock: { gt: 0 },
                    providerId: { in: [1, 3] },
                    OR: [{ isPC: 0 }, { isPC: null }]
                },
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
            products = await prismaClient_1.prisma.products.findMany({
                where: {
                    categoryId: product.categoryId,
                    active: 1,
                    stock: { gt: 0 },
                    providerId: { in: [1, 3] },
                    OR: [{ isPC: 0 }, { isPC: null }]
                },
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
            const searchTerm = parsedName.trim();
            const tokens = searchTerm.toLowerCase().split(/\s+/).filter(Boolean);
            // Búsqueda difusa en memoria
            const allProducts = await getCachedSearchProducts();
            const rankedIds = allProducts
                .map((product) => ({
                idProduct: product.idProduct,
                _score: scoreSearchProduct(product, parsedName, tokens),
            }))
                .filter((product) => product._score > 0)
                .sort((a, b) => b._score - a._score)
                .map((p) => p.idProduct);
            if (rankedIds.length > 0) {
                products = await prismaClient_1.prisma.products.findMany({
                    where: {
                        idProduct: { in: rankedIds },
                        active: 1,
                        stock: { gt: 0 },
                        providerId: { in: [1, 3] },
                        OR: [{ isPC: 0 }, { isPC: null }]
                    },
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
                // Mantener el orden del ranking
                const productsMap = new Map(products.map(p => [Number(p.idProduct), p]));
                products = rankedIds.map(id => productsMap.get(id)).filter(Boolean);
            }
            else {
                products = [];
            }
        }
        else if (parsedCategoryId) {
            // Buscar por categoría
            products = await prismaClient_1.prisma.products.findMany({
                where: {
                    categoryId: parsedCategoryId,
                    active: 1,
                    stock: { gt: 0 },
                    providerId: { in: [1, 3] },
                    OR: [{ isPC: 0 }, { isPC: null }]
                },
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
        else if (parsedMarcaName) {
            // Buscar por marca (contains)
            products = await prismaClient_1.prisma.products.findMany({
                where: {
                    marca: {
                        name: {
                            contains: parsedMarcaName
                        }
                    },
                    active: 1,
                    providerId: { in: [1, 3] },
                    OR: [{ isPC: 0 }, { isPC: null }]
                },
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
// CACHE PARA BÚSQUEDA DIFUSA EN MEMORIA
let cachedSearchProducts = [];
let lastCacheTime = 0;
const getCachedSearchProducts = async () => {
    const now = Date.now();
    // Recargar caché si está vacío o pasaron más de 30 minutos
    if (cachedSearchProducts.length === 0 || now - lastCacheTime > 1000 * 60 * 30) {
        const products = await prismaClient_1.prisma.products.findMany({
            where: {
                active: 1,
                stock: { gt: 0 },
                providerId: { in: [1, 3] },
                OR: [{ isPC: 0 }, { isPC: null }]
            },
            include: { marca: true, categories: true }
        });
        cachedSearchProducts = bigIntToNumber(products).map((product) => ({
            ...product,
            idProduct: Number(product.idProduct),
            categoryId: product.categoryId ? Number(product.categoryId) : null,
            nameMarca: product.marca?.name ?? null,
            nameCategory: product.categories?.name ?? null,
            searchString: `${product.name} ${product.marca?.name ?? ""} ${product.categories?.name ?? ""} ${product.sku ?? ""} ${product.upc ?? ""} ${product.idProductExt ?? ""}`.toLowerCase()
        }));
        lastCacheTime = now;
    }
    return cachedSearchProducts;
};
const normalizarText = (textProp) => {
    return String(textProp ?? "")
        .toLowerCase()
        .trim()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^\w\s]/g, "")
        .replace(/\s+/g, " ");
};
const scoreSearchProduct = (product, query, tokens) => {
    let score = 0;
    const q = normalizarText(query);
    const name = normalizarText(product.name ?? "");
    const sku = normalizarText(product.sku ?? "");
    const upc = normalizarText(product.upc ?? "");
    const description = normalizarText(product.description ?? "");
    const marcaName = normalizarText(product.marca?.name ?? "");
    const idExt = normalizarText(product.idProductExt ?? "");
    if (sku === q || upc === q)
        score += 200;
    if (name === q)
        score += 150;
    if (name.startsWith(q))
        score += 80;
    if (sku.includes(q) || upc.includes(q))
        score += 70;
    if (marcaName.includes(q))
        score += 40;
    if (description.includes(q))
        score += 15;
    // Calcular la similitud del token con las partes del producto
    tokens.forEach((rawToken) => {
        const token = normalizarText(rawToken);
        if (token.length < 1)
            return; // Permitir buscar letras solas o números cortos si es necesario
        let tokenMatched = false;
        // Si contiene la palabra exacta o parcial, sumar puntos acumulativos
        if (name.includes(token)) {
            score += 30;
            tokenMatched = true;
        }
        if (marcaName.includes(token)) {
            score += 20;
            tokenMatched = true;
        }
        if (sku.includes(token) || upc.includes(token)) {
            score += 35; // Aumentamos peso para SKU/UPC parcial
            tokenMatched = true;
        }
        if (idExt.includes(token)) {
            score += 10;
            tokenMatched = true;
        }
        if (description.includes(token)) {
            score += 8;
            tokenMatched = true;
        }
        // Si no hubo coincidencia exacta del token, o como apoyo, usamos fuzzy (difusa)
        if (!tokenMatched) {
            // Búsqueda difusa (Fuzzy)
            const similarityName = stringSimilarity.compareTwoStrings(token, name);
            const similarityMarca = stringSimilarity.compareTwoStrings(token, marcaName);
            // Si la similitud del token contra el nombre completo es baja, 
            // dividimos el nombre en palabras para comparar token contra cada palabra
            if (similarityName < 0.3) {
                const nameWords = name.split(/\s+/);
                let maxWordSimilarity = 0;
                nameWords.forEach((word) => {
                    if (word.length >= 3) {
                        const sim = stringSimilarity.compareTwoStrings(token, word);
                        if (sim > maxWordSimilarity)
                            maxWordSimilarity = sim;
                    }
                });
                if (maxWordSimilarity > 0.6) {
                    score += 25 * maxWordSimilarity; // Sumar puntos proporcionales
                }
            }
            else {
                score += 30 * similarityName;
            }
            if (similarityMarca > 0.6) {
                score += 25 * similarityMarca;
            }
        }
    });
    return score;
};
const searchProductInput = async (req, res) => {
    try {
        const q = String(req.query.q ?? "").trim();
        if (q.length < 2) {
            return res
                .status(400)
                .json({ ok: false, message: "Mínimo 2 caracteres" });
        }
        const tokens = q.toLowerCase().split(/\s+/).filter(Boolean);
        // Obtener catálogo en caché
        const allProducts = await getCachedSearchProducts();
        // Rankear todos los productos en memoria
        const ranked = allProducts
            .map((product) => ({
            ...product,
            _score: scoreSearchProduct(product, q, tokens),
        }))
            .filter((product) => product._score > 0)
            .sort((a, b) => b._score - a._score)
            .slice(0, 20)
            .map(({ _score, searchString, ...rest }) => rest);
        return res.json({ data: ranked });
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
            const result = await prismaClient_1.prisma.products.findUnique({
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
            const results = await prismaClient_1.prisma.products.findMany({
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
        const dataAllProducts = await prismaClient_1.prisma?.products?.findMany({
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
        const slcIdCategoriaLocal = await prismaClient_1.prisma.categoriamapeo.findFirst({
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
            const nuevaCategoria = await prismaClient_1.prisma.categories.create({
                data: { name: nameExtProp },
            });
            categoriaLocalId = nuevaCategoria.idCategorie;
        }
        // Crear el mapeo
        const insertCategoriaMapeo = await prismaClient_1.prisma.categoriamapeo.create({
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
        const slcMarcaMapeo = await prismaClient_1.prisma.marcamapeo.findFirst({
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
            const newMarca = await prismaClient_1.prisma.marca.create({
                data: { name: nameExtProp },
            });
            marcaLocalId = newMarca.idMarca;
        }
        // Crear el mapeo
        const insertMarcaMapeo = await prismaClient_1.prisma.marcamapeo.create({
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
const findCategoriaSimilar = async (nombreExterno, umbral = 0.6) => {
    // Normalizar el nombre externo
    const nombreNormalizado = normalizarText(nombreExterno);
    // Obtener todas las categorías locales
    const categoriasLocales = await prismaClient_1.prisma.categories.findMany();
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
    const marcasLocales = await prismaClient_1.prisma.marca.findMany();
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
function addReviewMetrics(product) {
    if (!product)
        return null;
    const reviews = product.reviews || [];
    const reviewsCount = reviews.length;
    const totalRating = reviews.reduce((sum, r) => sum + (Number(r.rating) || 0), 0);
    const averageRating = reviewsCount > 0 ? Math.round((totalRating / reviewsCount) * 100) / 100 : 0;
    const starCounts = { "1": 0, "2": 0, "3": 0, "4": 0, "5": 0 };
    const starPercentages = [5, 4, 3, 2, 1].map((star) => {
        const count = reviews.filter((r) => Number(r.rating) === star).length;
        const percentage = reviewsCount > 0 ? Math.round((count / reviewsCount) * 100) : 0;
        starCounts[String(star)] = count;
        return { id: star, rating: star, count, percentage };
    });
    return {
        ...product,
        reviewsCount,
        averageRating,
        starCounts,
        starPercentages,
    };
}
// Convierte recursivamente BigInt a Number
function bigIntToNumber(obj) {
    if (typeof obj === "bigint")
        return Number(obj);
    if (obj instanceof Date)
        return obj;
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