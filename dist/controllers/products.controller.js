"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.newProduct = exports.getAllProduct = void 0;
const prismaInventario_1 = require("../db/prismaInventario");
const prismaPrincipal_1 = require("../db/prismaPrincipal");
const webhook_1 = require("./../services/webhook");
const services_1 = require("./../services/services");
const getAllProduct = async (req, res) => {
    try {
        const product = await prismaInventario_1.prismaInventario.products.findMany({
            include: {
                reviews: true,
            },
        });
        return res.status(200).json({
            ok: true,
            data: product.map((item) => ({
                ...item,
                marcaId: Number(item.marcaId),
                idProduct: Number(item.idProduct.toString()),
                categoryId: Number(item.categoryId.toString()),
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
        const { name, description, price, sku, rating, imageUrl, categoryId, marcaId, categoria1, categoria2, categoria3, codigo, } = req.body;
        if (!name ||
            !price ||
            !imageUrl ||
            !categoria1 ||
            !categoria2 ||
            !categoria3 ||
            !codigo) {
            return res.status(400).json({
                ok: false,
                message: "Faltan campos por enviar en el body",
            });
        }
        const urlZegucom = `https://www.zegucom.com.mx/producto/${categoria1}/${categoria2}/${categoria3}/${codigo}`;
        const stockZegucom = await (0, services_1.getDisponibilidad)(urlZegucom);
        if (stockZegucom == null || stockZegucom == undefined) {
            return res.status(400).json({
                ok: false,
                message: "Producto no localizado en la url de Zegucom",
            });
        }
        await prismaInventario_1.prismaInventario.products.create({
            data: {
                name,
                description,
                stock: stockZegucom,
                price: Number(price),
                rating: Number(rating),
                imageUrl: imageUrl,
                categoryId,
                sku: sku,
                marcaId,
            },
        });
        await prismaPrincipal_1.prismaPrincipal.products.create({
            data: {
                name,
                description,
                stock: stockZegucom ? stockZegucom : 0,
                price: Number(price),
                rating: Number(rating),
                image_url: imageUrl,
                categoryId,
                sku,
                providerId: 1,
            },
        });
        const product = await prismaInventario_1.prismaInventario.products.findMany({
            include: {
                reviews: true,
            },
        });
        (0, webhook_1.processFrontEndData)(product.map((item) => ({
            ...item,
            marcaId: Number(item.marcaId),
            idProduct: Number(item.idProduct.toString()),
            categoryId: Number(item.categoryId.toString()),
        })), "newProduct");
        return res.status(200).json({
            ok: true,
            message: "Producto registrado",
        });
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
// export const asyncProducts = async () => {
//   try {
//     const getProducts = await prismaInventario.products.findMany({
//       include: {
//         categori: true,
//         marca: true,
//       },
//     });
//     if (!getProducts || !Array.isArray(getProducts)) {
//       console.warn("No hay productos válidos en el archivo JSON.");
//       return;
//     }
//     // Acumuladores para emitir al final
//     const updatedProductIds: number[] = [];
//     const newProductIds: number[] = [];
//     for (const product of getProducts) {
//       const {
//         name,
//         description,
//         price,
//         stock,
//         rating,
//         imageUrl,
//         marca,
//         categori,
//         sku,
//       } = product;
//       // 1. Buscar o crear categoría
//       let categoryRecord = await prismaPrincipal.categories.findFirst({
//         where: {
//           name: categori?.name!,
//           // providerId: 1,
//         },
//       });
//       if (!categoryRecord) {
//         categoryRecord = await prismaPrincipal.categories.create({
//           data: {
//             name: categori?.name!,
//             // providerId: 1,
//           },
//         });
//       }
//       let marcaRecord = await prismaPrincipal.marca.findFirst({
//         where: {
//           name: marca?.name!,
//         },
//       });
//       if (!marcaRecord) {
//         marcaRecord = await prismaPrincipal.marca.create({
//           data: {
//             name: marca?.name!,
//             description: marca?.description!,
//           },
//         });
//       }
//       // 2. Buscar si el producto ya existe
//       let productRecord = await prismaPrincipal.products.findFirst({
//         where: {
//           name: name!,
//           // providerId: 1,
//         },
//       });
//       if (productRecord) {
//         // 3.1 Actualizar producto existente
//         //Buscar a la categoria que pertenece
//         let searchCategory = await prismaPrincipal.categories.findFirst({
//           where: {
//             name: categori?.name!,
//           },
//         });
//         productRecord = await prismaPrincipal.products.update({
//           where: {
//             idProduct: productRecord.idProduct,
//           },
//           data: {
//             name: name!,
//             description,
//             price: price!,
//             stock: stock!,
//             rating,
//             sku: sku!,
//             image_url: imageUrl!,
//             // providerId: 1,
//             categoryId: Number(searchCategory?.idCategorie), //Si aparece 0 es porque no se encontro la categoria
//           },
//         });
//         updatedProductIds.push(Number(productRecord.idProduct));
//       } else {
//         // 3.2 Crear producto nuevo
//         let searchCategory = await prismaPrincipal.categories.findFirst({
//           where: {
//             name: categori?.name!,
//           },
//         });
//         productRecord = await prismaPrincipal.products.create({
//           data: {
//             name: name!,
//             description,
//             price: price!,
//             stock: stock!,
//             rating,
//             sku: sku!,
//             image_url: imageUrl!,
//             providerId: 1,
//             categoryId: Number(searchCategory?.idCategorie),
//           },
//         });
//         newProductIds.push(Number(productRecord.idProduct));
//       }
//       // 4. Reseñas: crear o actualizar según date + description + reviewerName
//       // if (Array.isArray(reviews)) {
//       //   for (const review of reviews) {
//       //     const existingReview = await prisma.reviews.findFirst({
//       //       where: {
//       //         productId: productRecord.idProduct,
//       //         reviewerName: review.reviewerName,
//       //       },
//       //     });
//       //     if (!existingReview) {
//       //       await prisma.reviews.create({
//       //         data: {
//       //           productId: productRecord.idProduct,
//       //           date: review.date,
//       //           description: review.comment,
//       //           rating: review.rating,
//       //           reviewerName: review.reviewerName,
//       //         },
//       //       });
//       //     } else {
//       //       // Opcional: actualizar si el contenido cambió
//       //       const needsUpdate =
//       //         existingReview.rating !== review.rating ||
//       //         existingReview.description !== review.comment ||
//       //         existingReview.date!.toISOString() !==
//       //           new Date(review.date).toISOString();
//       //       if (needsUpdate) {
//       //         await prisma.reviews.update({
//       //           where: {
//       //             idReview: existingReview.idReview,
//       //           },
//       //           data: {
//       //             rating: review.rating,
//       //             date: review.date,
//       //             description: review.comment,
//       //             reviewerName: review.reviewerName,
//       //           },
//       //         });
//       //       }
//       //     }
//       //   }
//       // }
//     }
//     // 🔁 Emitir solo una vez por tipo de operación
//     if (updatedProductIds.length > 0) {
//       const updatedProducts = await prismaPrincipal.products.findMany({
//         where: { idProduct: { in: updatedProductIds } },
//         include: {
//           categories: true,
//           //  reviews: true
//         },
//       });
//       const normalized = normalizeProducts(updatedProducts);
//       processFrontEndData(normalized, "updateAllProducts");
//     }
//     if (newProductIds.length > 0) {
//       const newProducts = await prismaPrincipal.products.findMany({
//         where: { idProduct: { in: newProductIds } },
//         include: {
//           categories: true,
//           //  reviews: true
//         },
//       });
//       const normalized = normalizeProducts(newProducts);
//       processFrontEndData(normalized, "newAllProducts");
//     }
//   } catch (error) {
//     console.error("❌ Error al procesar productos:", error);
//   }
// };
// function normalizeProducts(products: any[]): any[] {
//   return products.map((product) => normalizeBigInts(product));
// }
// function normalizeBigInts(obj: any): any {
//   if (Array.isArray(obj)) {
//     return obj.map(normalizeBigInts);
//   } else if (typeof obj === "object" && obj !== null) {
//     const newObj: any = {};
//     for (const key in obj) {
//       const value = obj[key];
//       if (typeof value === "bigint") {
//         newObj[key] = Number(value); // o value.toString() si prefieres string
//       } else {
//         newObj[key] = normalizeBigInts(value);
//       }
//     }
//     return newObj;
//   } else {
//     return obj;
//   }
// }
//# sourceMappingURL=products.controller.js.map