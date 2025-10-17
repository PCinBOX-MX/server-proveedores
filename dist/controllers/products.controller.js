"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getProduct = exports.newProduct = exports.getAllProduct = void 0;
const prismaPrincipal_1 = require("../db/prismaPrincipal");
const getAllProduct = async (req, res) => {
    try {
        const product = await prismaPrincipal_1.prismaPrincipal.products.findMany({
            include: {
                reviews: true,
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
const newProduct = async (req, res) => {
    try {
        const { name, description, price, sku, rating, categoryId, marcaId, providerId, 
        // urlLocation,
        stock, id, } = req.body;
        if (!name || !price) {
            return res.status(400).json({
                ok: false,
                message: "Faltan campos por enviar en el body",
            });
        }
        const files = req.files;
        if (!files || files.length === 0) {
            return res.status(400).json({ message: "No se enviaron imágenes." });
        }
        // //Verificar si ya existe el producto
        // const isExistProduct = await prismaPrincipal.products.findFirst({
        //   where: {
        //     idProductExt: id,
        //   },
        // });
        // if (isExistProduct) {
        //   return res.status(400).json({
        //     ok: false,
        //     message: "Ya existe el producto " + name + " en el sistema",
        //   });
        // }
        // //Verificar si ya existe la categoria
        // const isExisteCategory = await prismaPrincipal.categories.findFirst({
        //   where: {
        //     idCategorie: categoryId, //Debe cambiarse al idCategorieExt,
        //     providerId: providerId,
        //   },
        // });
        // if (!isExisteCategory) {
        //   //en caso de que no exista insertar la categoria
        // }
        // //Verificar si existe la marca
        // const isExisteMarca = await prismaPrincipal.marca.findFirst({
        //   where: {
        //     idMarca: marcaId, //Debe cambiarse al idMarcaExt.
        //     //Agregar columna de providerId en la tabla marca
        //   },
        // });
        // if (isExistProduct) {
        //   //En caso de que no exista se debe de insertar
        // }
        await prismaPrincipal_1.prismaPrincipal.products.create({
            data: {
                name,
                price,
                stock: Number(stock),
                categoryId: Number(categoryId),
                //  image_url: files,
                idProductExt: id,
                rating,
                sku,
                description,
                image_url: [],
                providerId,
            },
        });
        //Mandar socket global con el evento newProduct
        //Responder con res.json(200)
    }
    catch (error) {
        return res.status(500).json({
            ok: true,
            message: "Error interno del servidor",
            error: error.message,
        });
    }
};
exports.newProduct = newProduct;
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
            include: {
                reviews: true,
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
                        ...review,
                        productId: Number(review.productId),
                        idReview: Number(review.idReview),
                        userId: Number(review.productId),
                    })),
                    imageUrl: findProduct?.image_url,
                    price: findProduct?.price,
                    stock: findProduct?.stock,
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
//# sourceMappingURL=products.controller.js.map