import { Request, Response } from "express";
import { prismaPrincipal } from "../db/prismaPrincipal";
import { processFrontEndData } from "./../services/webhook";
import imageKit from "./../services/imagekit.service";

export const getAllProduct = async (req: Request, res: Response) => {
  try {
    const product = await prismaPrincipal.products.findMany({
      include: {
        reviews: true,
      },
      where: {
        active: 1,
      },
    });

    return res.status(200).json({
      ok: true,
      data: product.map(
        (item) =>
          ({
            ...item,
            // marcaId: Number(item.marcaId),
            imageUrl: item.image_url,
            providerId: Number(item.providerId),
            idProduct: Number(item.idProduct.toString()),
            categoryId: Number(item.categoryId!.toString()),
            reviews: item.reviews.map((review) => ({
              ...review,
              idReview: Number(review.idReview),
              userId: Number(review.userId),
              productId: Number(review.productId),
            })),
          } as any)
      ),
    });
  } catch (error: any) {
    return res.status(500).json({
      ok: false,
      message: "Error interno del servidor",
      error: error.message,
    });
  }
};

export const newProductPcinbox = async (req: Request, res: Response) => {
  try {
    const {
      name,
      description,
      price,
      sku,
      rating,
      // categoryId,
      // marcaId,
      stock,
      caracteristicas,
    } = req.body;

    if (
      !name ||
      // !description ||
      !price ||
      !sku ||
      // !rating ||
      // !categoryId ||
      // !marcaId ||
      !stock
    ) {
      return res.status(400).json({
        ok: false,
        message: "Faltan campos por enviar en el body",
      });
    }

    const files = req.files as Express.Multer.File[];

    if (!files || files.length === 0) {
      return res.status(400).json({ message: "No se enviaron imágenes." });
    }

    const insertProduct = await prismaPrincipal.products.create({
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
      const uploadPromises = files.map((file) =>
        imageKit.upload({
          file: file.buffer,
          fileName: file.originalname,
          folder: `/prod/proveedores/1/productos/${insertProduct.idProduct}`, // ruta en ImageKit
        })
      );

      const results = await Promise.all(uploadPromises);

      const imageUrls = results.map((img) => img.url);

      await prismaPrincipal.products.update({
        where: {
          idProduct: insertProduct.idProduct,
        },
        data: {
          image_url: imageUrls,
        },
      });

      //Mandar socket global con el evento newProduct
      processFrontEndData(
        {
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
        },
        "newProduct"
      );

      //Consultar API del proveedor correspondiente en vez de la base de datos de PCInbox
      const recordProductsProveedor = await prismaPrincipal.products.findMany({
        where: {
          providerId: Number(1),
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
  } catch (error: any) {
    return res.status(500).json({
      ok: true,
      message: "Error interno del servidor",
      error: error.message,
    });
  }
};

export const getProduct = async (req: Request, res: Response) => {
  try {
    const { idProduct } = req.params;

    if (!idProduct) {
      return res.status(400).json({
        ok: false,
        message: "Parametro idProduct no encontrado",
      });
    }

    const findProduct = await prismaPrincipal.products.findFirst({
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
  } catch (error: any) {
    return res.status(500).json({
      ok: false,
      message: "Error interno del servidor",
      error: error.message,
    });
  }
};
