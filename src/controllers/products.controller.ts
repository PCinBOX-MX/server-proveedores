import { Request, Response } from "express";
import { prisma } from "./../db/prismaClient";
import path from "path";
import fs from "fs/promises";
import { processFrontEndData } from "./../services/webhook";

export const getAllProduct = async (req: Request, res: Response) => {
  try {
    const product = await prisma.products.findMany({
      where: {
        providerId: 1,
      },
      include: {
        reviews: true,
      },
    });

    return res.status(200).json({
      ok: true,
      data: product.map((item: any) => ({
        ...item,
        idProduct: Number(item.idProduct.toString()),
        categoryId: Number(item.categoryId.toString()),
        providerId: Number(item.providerId.toString()),
      })),
    });
  } catch (error: any) {
    return res.status(500).json({
      ok: false,
      message: "Error interno del servidor",
      error: error.message,
    });
  }
};

export const getProduct = async (req: Request, res: Response) => {
  try {
    const { idProduct } = req.query;

    if (!idProduct) {
      return res.status(400).json({
        ok: false,
        message: "Parametro idProduct no encontrado",
      });
    }

    const findProduct = await prisma.products.findFirst({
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
          reviews: findProduct?.reviews,
          image_url: findProduct?.image_url,
          price: findProduct?.price,
          stock: findProduct?.stock,
        },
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

export const newProduct = async (req: Request, res: Response) => {
  try {
    const {
      name,
      description,
      price,
      stock,
      rating,
      image_url,
      categoryId,
      providerId,
    } = req.body;

    const isExistProduct = await prisma.products.findFirst({
      where: {
        name: {
          contains: name.toLowerCase(),
        },
      },
      select: {
        name: true,
      },
    });

    if (isExistProduct) {
      return res.status(202).json({
        ok: true,
        message: `Ya existe un producto registrado llamado ${isExistProduct.name}`,
      });
    }

    const insertProduct = await prisma.products.create({
      data: {
        name,
        description,
        stock: Number(stock),
        price: Number(price),
        rating: Number(rating),
        image_url,
        categoryId,
        providerId,
      },
    });

    processFrontEndData(insertProduct, "newProduct");

    return res.status(200).json({
      ok: true,
      message: "Producto registrado",
    });
  } catch (error: any) {
    return res.status(500).json({
      ok: true,
      message: "Error interno del servidor",
      error: error.message,
    });
  }
};

export const asyncProducts = async () => {
  try {
    const filePath = path.join(__dirname, "..", "json", "products.json");
    const file = await fs.readFile(filePath, "utf-8");
    const data = JSON.parse(file);

    if (!data?.products || !Array.isArray(data.products)) {
      console.warn("No hay productos válidos en el archivo JSON.");
      return;
    }

    // Acumuladores para emitir al final
    const updatedProductIds: number[] = [];
    const newProductIds: number[] = [];

    for (const product of data.products) {
      const {
        title,
        description,
        price,
        stock,
        rating,
        images,
        category,
        reviews,
      } = product;

      // 1. Buscar o crear categoría
      let categoryRecord = await prisma.categories.findFirst({
        where: {
          name: category,
          providerId: 1,
        },
      });

      if (!categoryRecord) {
        categoryRecord = await prisma.categories.create({
          data: {
            name: category,
            providerId: 1,
          },
        });
      }

      // 2. Buscar si el producto ya existe
      let productRecord = await prisma.products.findFirst({
        where: {
          name: title,
          providerId: 1,
        },
      });

      if (productRecord) {
        // 3.1 Actualizar producto existente

        //Buscar a la categoria que pertenece

        let searchCategory = await prisma.categories.findFirst({
          where: {
            name: product.category,
          },
        });

        productRecord = await prisma.products.update({
          where: {
            idProduct: productRecord.idProduct,
          },
          data: {
            name: title,
            description,
            price,
            stock,
            rating,
            image_url: images[0],
            providerId: 1,
            categoryId: Number(searchCategory?.idCategorie), //Si aparece 0 es porque no se encontro la categoria
          },
        });

        updatedProductIds.push(Number(productRecord.idProduct));
      } else {
        // 3.2 Crear producto nuevo

        let searchCategory = await prisma.categories.findFirst({
          where: {
            name: product.category,
          },
        });
        productRecord = await prisma.products.create({
          data: {
            name: title,
            description,
            price,
            stock,
            rating,
            image_url: images[0],
            providerId: 1,
            categoryId: Number(searchCategory?.idCategorie),
          },
        });

        newProductIds.push(Number(productRecord.idProduct));
      }

      // 4. Reseñas: crear o actualizar según date + description + reviewerName
      if (Array.isArray(reviews)) {
        for (const review of reviews) {
          const existingReview = await prisma.reviews.findFirst({
            where: {
              productId: productRecord.idProduct,
              reviewerName: review.reviewerName,
            },
          });

          if (!existingReview) {
            await prisma.reviews.create({
              data: {
                productId: productRecord.idProduct,
                date: review.date,
                description: review.comment,
                rating: review.rating,
                reviewerName: review.reviewerName,
              },
            });
          } else {
            // Opcional: actualizar si el contenido cambió
            const needsUpdate =
              existingReview.rating !== review.rating ||
              existingReview.description !== review.comment ||
              existingReview.date!.toISOString() !==
                new Date(review.date).toISOString();

            if (needsUpdate) {
              await prisma.reviews.update({
                where: {
                  idReview: existingReview.idReview,
                },
                data: {
                  rating: review.rating,
                  date: review.date,
                  description: review.comment,
                  reviewerName: review.reviewerName,
                },
              });
            }
          }
        }
      }
    }

    // 🔁 Emitir solo una vez por tipo de operación

    if (updatedProductIds.length > 0) {
      const updatedProducts = await prisma.products.findMany({
        where: { idProduct: { in: updatedProductIds } },
        include: { categories: true, reviews: true },
      });

      const normalized = normalizeProducts(updatedProducts);
      processFrontEndData(normalized, "updateAllProducts");
    }

    if (newProductIds.length > 0) {
      const newProducts = await prisma.products.findMany({
        where: { idProduct: { in: newProductIds } },
        include: { categories: true, reviews: true },
      });

      const normalized = normalizeProducts(newProducts);
      processFrontEndData(normalized, "newAllProducts");
    }
  } catch (error) {
    console.error("❌ Error al procesar productos:", error);
  }
};

// 🔧 Función auxiliar para normalizar productos
function normalizeProducts(products: any[]) {
  return products.map((item) => ({
    ...item,
    idProduct: Number(item.idProduct),
    providerId: Number(item.providerId),
    categoryId: Number(item.categoryId),
  }));
}
