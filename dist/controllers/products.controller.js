"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.editProductPcinbox = exports.getProduct = exports.newProductPcinbox = exports.getAllProduct = void 0;
const prismaPrincipal_1 = require("../db/prismaPrincipal");
const webhook_1 = require("./../services/webhook");
const imagekit_service_1 = __importDefault(require("./../services/imagekit.service"));
const getAllProduct = async (req, res) => {
    try {
        const product = await prismaPrincipal_1.prismaPrincipal.products.findMany({
            include: {
                reviews: true,
            },
            where: {
                active: 1,
            },
        });
        return res.status(200).json({
            ok: true,
            data: product.map((item) => ({
                ...item,
                // marcaId: Number(item.marcaId),
                imageUrl: item.image_url,
                providerId: Number(item.providerId),
                idProduct: Number(item.idProduct.toString()),
                categoryId: Number(item.categoryId.toString()),
                reviews: item.reviews.map((review) => ({
                    ...review,
                    idReview: Number(review.idReview),
                    userId: Number(review.userId),
                    productId: Number(review.productId),
                })),
            })),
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
exports.getAllProduct = getAllProduct;
const newProductPcinbox = async (req, res) => {
    try {
        const { name, description, price, sku, rating, 
        // categoryId,
        // marcaId,
        stock, caracteristicas, } = req.body;
        if (!name ||
            // !description ||
            !price ||
            !sku ||
            // !rating ||
            // !categoryId ||
            // !marcaId ||
            !stock) {
            return res.status(400).json({
                ok: false,
                message: "Faltan campos por enviar en el body",
            });
        }
        const files = req.files;
        if (!files || files.length === 0) {
            return res.status(400).json({ message: "No se enviaron imágenes." });
        }
        const insertProduct = await prismaPrincipal_1.prismaPrincipal.products.create({
            data: {
                name,
                price: Number(price),
                stock: Number(stock),
                categoryId: Number(1),
                rating: Number(0),
                sku,
                description,
                image_url: [],
                providerId: 1,
                caracteristicas: caracteristicas,
            },
        });
        if (insertProduct) {
            const uploadPromises = files.map((file) => imagekit_service_1.default.upload({
                file: file.buffer,
                fileName: file.originalname,
                folder: `/local/proveedores/1/productos/${insertProduct.idProduct}`, // ruta en ImageKit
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
            //Mandar socket global con el evento newProduct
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
                createdAt: insertProduct.createdAt,
                categoryId: Number(insertProduct.categoryId),
                providerId: Number(insertProduct.providerId),
                caracteristicas: insertProduct.caracteristicas,
            }, "newProduct");
            //Consultar API del proveedor correspondiente en vez de la base de datos de PCInbox
            const recordProductsProveedor = await prismaPrincipal_1.prismaPrincipal.products.findMany({
                where: {
                    providerId: Number(1),
                    active: 1,
                },
                orderBy: {
                    idProduct: "desc",
                },
            });
            return res.status(200).json({
                ok: true,
                message: "OK!",
                data: {
                    data: recordProductsProveedor.map((product) => ({
                        ...product,
                        categoryId: Number(product.categoryId),
                        idProduct: Number(product.idProduct),
                        providerId: Number(product.providerId),
                    })),
                },
            });
        }
    }
    catch (error) {
        return res.status(500).json({
            ok: true,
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
            },
            select: {
                createdAt: true,
                idProduct: true,
                description: true,
                name: true,
                rating: true,
                image_url: true,
                price: true,
                stock: true,
                reviews: {
                    select: {
                        idReview: true,
                        productId: true,
                        rating: true,
                        title: true,
                        description: true,
                        date: true,
                        reviewerName: true,
                        userId: true,
                    },
                },
                caracteristicas: true,
            },
        });
        return res.status(200).json({
            ok: true,
            message: "Data de producto",
            data: {
                data: {
                    createdAt: findProduct?.createdAt,
                    idProduct: Number(findProduct?.idProduct),
                    description: findProduct?.description,
                    name: findProduct?.name,
                    rating: findProduct?.rating,
                    reviews: findProduct?.reviews.map((review) => ({
                        idReview: Number(review.idReview),
                        productId: Number(review.productId),
                        rating: review.rating ?? null,
                        title: review.title ?? null,
                        description: review.description ?? null,
                        date: review.date ?? null,
                        reviewerName: review.reviewerName ?? null,
                        userId: review.userId ? Number(review.userId) : null,
                    })),
                    imageUrl: findProduct?.image_url,
                    price: findProduct?.price,
                    stock: findProduct?.stock,
                    caracteristicas: findProduct?.caracteristicas,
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
exports.getProduct = getProduct;
const editProductPcinbox = async (req, res) => {
    try {
        const { idProduct, stock } = req.body;
        if (!idProduct || !stock) {
            return res.status(400).json({
                ok: false,
                message: "Faltan campos por enviar en el body json",
            });
        }
        const recordProduct = await prismaPrincipal_1.prismaPrincipal.products.findFirst({
            where: {
                idProduct: Number(idProduct),
            },
        });
        if (!recordProduct) {
            return res.status(400).json({
                ok: false,
                message: "Producto no encontrado con el id " + idProduct,
            });
        }
        const updateProduct = await prismaPrincipal_1.prismaPrincipal.products.update({
            where: {
                idProduct: Number(idProduct),
            },
            data: {
                stock: Number(stock),
            },
        });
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
            image_url: updateProduct.image_url,
            categoryId: Number(updateProduct.categoryId),
            providerId: Number(updateProduct.providerId),
            createdAt: updateProduct.createdAt,
            active: updateProduct.active,
        }, "updateProduct");
        return res.status(200).json({
            ok: true,
            message: "Producto actualizado correctamente",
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
exports.editProductPcinbox = editProductPcinbox;
//# sourceMappingURL=products.controller.js.map