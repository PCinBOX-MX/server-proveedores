import { Request, Response } from "express";
import { prismaInventario } from "../db/prismaInventario";
import { prismaPrincipal } from "../db/prismaPrincipal";
import { processFrontEndData } from "./../services/webhook";
import { getDisponibilidad } from "./../services/services";
import imageKit from "./../services/imagekit.service";

export const getAllProduct = async (req: Request, res: Response) => {
  try {
    const product = await prismaInventario.products.findMany({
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
        categoryId: Number(item.categoryId!.toString()),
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

export const newProduct = async (req: Request, res: Response) => {
  try {
    const {
      name,
      description,
      price,
      sku,
      rating,
      categoryId,
      marcaId,
      urlLocation,
    } = req.body;

    if (!name || !price || !urlLocation) {
      return res.status(400).json({
        ok: false,
        message: "Faltan campos por enviar en el body",
      });
    }

    const files = req.files as Express.Multer.File[];

    if (!files || files.length === 0) {
      return res.status(400).json({ message: "No se enviaron imágenes." });
    }

    const urlZegucom = `https://www.zegucom.com.mx/producto/${urlLocation}`;

    const stockZegucom = await getDisponibilidad(urlZegucom);

    if (stockZegucom == null || stockZegucom == undefined) {
      return res.status(400).json({
        ok: false,
        message: "Producto no localizado en la url de Zegucom",
      });
    }

    const slcProductInventario = await prismaInventario.products.findFirst({
      where: {
        urlLocation: urlLocation,
      },
    });

    if (slcProductInventario) {
      return res.status(400).json({
        ok: false,
        message: `El producto ${name} ya está registrado`,
      });
    }

    const normalizedFolder = urlLocation.replace(/^\/+|\/+$/g, "");

    // Subir todas las imágenes a ImageKit dentro de esa carpeta
    const uploadPromises = files.map((file, index) => {
      const fileName = `${file.originalname}`;

      return imageKit.upload({
        file: file.buffer, // buffer del archivo
        fileName: fileName,
        folder: normalizedFolder, // folder como "categoria1/categoria2"
        useUniqueFileName: true,
      });
    });

    const uploadResults = await Promise.all(uploadPromises);

    const imageUrls = uploadResults.map((result) => result.url);

    const createProductInventario = await prismaInventario.products.create({
      data: {
        name,
        description,
        stock: stockZegucom!,
        price: Number(price),
        rating: Number(rating),
        imageUrl: imageUrls,
        categoryId,
        sku: sku,
        marcaId,
        urlLocation,
      },
    });

    if (createProductInventario) {
      await prismaPrincipal.products.create({
        data: {
          name,
          description,
          stock: stockZegucom ? stockZegucom : 0,
          price: Number(price),
          rating: Number(rating),
          image_url: imageUrls,
          categoryId,
          sku,
          idProductExt:
            typeof createProductInventario.idProduct == "bigint" ||
            typeof createProductInventario.idProduct == "number"
              ? createProductInventario.idProduct.toString()
              : createProductInventario.idProduct,
          providerId: 1,
        },
      });

      const product = await prismaInventario.products.findMany({
        include: {
          reviews: true,
        },
      });

      processFrontEndData(
        product.map((item) => ({
          ...item,
          marcaId: Number(item.marcaId),
          idProduct: Number(item.idProduct.toString()),
          categoryId: Number(item.categoryId!.toString()),
        })),
        "newProduct"
      );

      return res.status(200).json({
        ok: true,
        message: "Producto registrado",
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

export const asyncProducts = async () => {
  try {
    const slcProducts = await prismaInventario.products.findMany();

    if (!slcProducts) {
      console.log("No hay productos disponibles en el inventario");
      return;
    }

    for (let product of slcProducts) {
      const urlZegucom = `https://www.zegucom.com.mx/producto/${product.urlLocation}`;

      const stockZegucom = await getDisponibilidad(urlZegucom);

      if (stockZegucom == null || stockZegucom == undefined) {
        console.log("Producto no localizado en la url de Zegucom");
        return;
      }

      const isEqualsStockProduct = await prismaInventario.products.findFirst({
        where: {
          idProduct: product.idProduct,
        },
      });

      if (isEqualsStockProduct?.stock == stockZegucom) {
        console.log(
          "Tienen el mismo stock zegucom e inventario pcinbox el producto " +
            product.name
        );
        return;
      }

      await prismaInventario.products.update({
        data: {
          stock: stockZegucom,
        },
        where: {
          idProduct: product.idProduct,
        },
      });

      const getAllProduct = await prismaInventario.products.findMany({
        include: {
          reviews: true,
        },
      });

      processFrontEndData(
        getAllProduct.map((item) => ({
          ...item,
          marcaId: Number(item.marcaId),
          idProduct: Number(item.idProduct.toString()),
          categoryId: Number(item.categoryId!.toString()),
        })),
        "newProduct"
      );
    }
  } catch (error: any) {}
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

    const findProduct = await prismaInventario.products.findFirst({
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
          imageUrl: findProduct?.imageUrl,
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
