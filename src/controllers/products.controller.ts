import { Request, Response } from "express";
import { prismaPrincipal } from "../db/prismaPrincipal";
import { processFrontEndData } from "./../services/webhook";
import * as stringSimilarity from "string-similarity";
import imageKit from "../services/imagekit.service";
import { parseBigInts } from "../services/services";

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
            marcaId: item?.marcaId ? Number(item.marcaId) : null,
            categoryId: item?.categoryId ? Number(item.categoryId) : null,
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

// export const newProductPcinbox = async (req: Request, res: Response) => {
//   try {
//     const {
//       idProductExt,
//       name,
//       description,
//       price,
//       sku,
//       stock,
//       caracteristicas,
//       providerId,
//       categoryId,
//       marcaId,
//       isPc,
//       isManual,
//     } = req.body;

//     if (
//       !name ||
//       // !description ||
//       !price ||
//       !sku ||
//       // !rating ||
//       // !categoryId ||
//       // !marcaId ||
//       !stock ||
//       !providerId ||
//       !idProductExt
//     ) {
//       return res.status(400).json({
//         ok: false,
//         message: "Faltan campos por enviar en el body",
//       });
//     }

//     const files = req.files as Express.Multer.File[];

//     if (!files || files.length === 0) {
//       return res.status(400).json({ message: "No se enviaron imágenes." });
//     }

//     if (isManual == false) {
//       let categoriaMaestraId = null;

//       if (categoryId) {
//         const mapeoCategoria = await prismaPrincipal.categoriamapeo.findFirst({
//           where: {
//             categoriaProviderId: Number(categoryId),
//             providerId: Number(providerId),
//           },
//         });

//         if (!mapeoCategoria) {
//           const categoriaProv = await prismaPrincipal.categories.findFirst({
//             where: { idCategorie: Number(categoryId) },
//           });

//           const nuevaCategoria = await prismaPrincipal.categoriasmaestra.create(
//             {
//               data: {
//                 name: categoriaProv?.name ?? "Sin nombre",
//               },
//             }
//           );

//           await prismaPrincipal.categoriamapeo.create({
//             data: {
//               providerId: Number(providerId),
//               categoriaProviderId: Number(categoryId),
//               categoriaMaestraId: nuevaCategoria.idCategoryMaestra,
//             },
//           });

//           categoriaMaestraId = nuevaCategoria.idCategoryMaestra;
//         }
//         categoriaMaestraId = mapeoCategoria!.categoriaMaestraId;
//       }

//       let marcaMaestraId = null;

//       if (marcaId) {
//         const mapeoMarca = await prismaPrincipal.marcamapeo.findFirst({
//           where: {
//             marcaProviderId: Number(marcaId),
//             providerId: Number(providerId),
//           },
//         });

//         if (!mapeoMarca) {
//           const marcaProv = await prismaPrincipal.marca.findFirst({
//             where: { idMarca: Number(marcaId) },
//           });

//           const nuevaMarca = await prismaPrincipal.marcamaestra.create({
//             data: {
//               name: marcaProv?.name ?? "Sin nombre",
//             },
//           });

//           await prismaPrincipal.marcamapeo.create({
//             data: {
//               providerId: Number(providerId),
//               marcaProviderId: Number(marcaId),
//               marcaMaestraId: nuevaMarca.idMarcaMaestra,
//             },
//           });

//           marcaMaestraId = nuevaMarca.idMarcaMaestra;
//         }

//         marcaMaestraId = mapeoMarca?.marcaMaestraId;
//       }

//       const insertProduct = await prismaPrincipal.products.create({
//         data: {
//           name,
//           price: Number(price),
//           stock: Number(stock),
//           categoryId: Number(categoriaMaestraId),
//           marcaId: Number(marcaMaestraId),
//           rating: 0,
//           sku,
//           description,
//           image_url: [],
//           providerId: providerId,
//           idProductExt,
//           caracteristicas: [],
//         },
//       });

//       const uploadPromises = files.map((file) =>
//         imageKit.upload({
//           file: file.buffer,
//           fileName: file.originalname,
//           folder: `/local/proveedores/${providerId}/productos/${insertProduct.idProduct}`,
//         })
//       );

//       const results = await Promise.all(uploadPromises);
//       const imageUrls = results.map((i) => i.url);

//       await prismaPrincipal.products.update({
//         where: { idProduct: insertProduct.idProduct },
//         data: {
//           image_url: imageUrls,
//         },
//       });

//       processFrontEndData(
//         {
//           ...insertProduct,
//           imageUrl: imageUrls,
//         },
//         "newProduct"
//       );

//       return res.status(200).json({
//         ok: true,
//         message: "Producto creado correctamente",
//         product: insertProduct,
//       });

//       // let insertProduct = await prismaPrincipal.products.create({
//       //   data: {
//       //     name,
//       //     price: Number(price),
//       //     stock: Number(stock),
//       //     categoryId: 1,
//       //     marcaId: 1,
//       //     rating: Number(0),
//       //     sku,
//       //     description,
//       //     image_url: [],
//       //     providerId: providerId,
//       //     caracteristicas: caracteristicas,
//       //   },
//       // });

//       // if (insertProduct) {
//       //   const uploadPromises = files.map((file) =>
//       //     imageKit.upload({
//       //       file: file.buffer,
//       //       fileName: file.originalname,
//       //       folder: `/local/proveedores/${
//       //         providerId != 1 ? providerId : 1
//       //       }/productos/${insertProduct.idProduct}`, // ruta en ImageKit
//       //     })
//       //   );

//       //   const results = await Promise.all(uploadPromises);

//       //   const imageUrls = results.map((img) => img.url);

//       //   await prismaPrincipal.products.update({
//       //     where: {
//       //       idProduct: insertProduct.idProduct,
//       //     },
//       //     data: {
//       //       image_url: imageUrls,
//       //     },
//       //   });

//       //   //Mandar socket global con el evento newProduct
//       //   processFrontEndData(
//       //     {
//       //       idProduct: Number(insertProduct.idProduct),
//       //       idProductExt: insertProduct.idProductExt,
//       //       name: insertProduct.name,
//       //       description: insertProduct.description,
//       //       price: insertProduct.price,
//       //       stock: insertProduct.stock,
//       //       sku: insertProduct.sku,
//       //       rating: insertProduct.rating,
//       //       imageUrl: imageUrls,
//       //       createdAt: insertProduct.createdAt,
//       //       categoryId: Number(insertProduct.categoryId),
//       //       providerId: Number(insertProduct.providerId),
//       //       caracteristicas: insertProduct.caracteristicas,
//       //     },
//       //     "newProduct"
//       //   );

//       //   //Consultar API del proveedor correspondiente en vez de la base de datos de PCInbox
//       //   const recordProductsProveedor = await prismaPrincipal.products.findMany(
//       //     {
//       //       where: {
//       //         providerId: Number(1),
//       //         active: 1,
//       //       },
//       //       orderBy: {
//       //         idProduct: "desc",
//       //       },
//       //     }
//       //   );

//       //   return res.status(200).json({
//       //     ok: true,
//       //     message: "OK!",
//       //     data: {
//       //       data: recordProductsProveedor.map((product) => ({
//       //         ...product,
//       //         categoryId: Number(product.categoryId),
//       //         idProduct: Number(product.idProduct),
//       //         providerId: Number(product.providerId),
//       //       })),
//       //     },
//       //   });
//       // }
//     }
//   } catch (error: any) {
//     return res.status(500).json({
//       ok: true,
//       message: "Error interno del servidor",
//       error: error.message,
//     });
//   }
// };

export const newProductPcinbox = async (req: Request, res: Response) => {
  try {
    const {
      idProductExt,
      name,
      description,
      price,
      sku,
      stock,
      upc,
      width,
      height,
      largo,
      peso,
      providerId,
      nameMarca,
      nameCategory,
      isPc,
      caracteristicas,
      stockBranches,
    } = req.body;

    if (!name || !price || !sku || !stock || !providerId) {
      return res.status(400).json({
        ok: false,
        message: "Faltan campos por enviar en el body",
      });
    }

    const files = req.files as Express.Multer.File[];

    if (!files || files.length === 0) {
      return res.status(400).json({ message: "No se enviaron imágenes." });
    }

    // if (isManual == false || isManual == "false") {
    if (idProductExt) {
      const existProductIdExt = await prismaPrincipal.products.findFirst({
        where: {
          idProductExt,
          active: 1,
        },
      });

      if (existProductIdExt) {
        return res.status(400).json({
          ok: false,
          message: `El producto ${existProductIdExt?.name} ya existe`,
        });
      }
    }

    if (isPc == true || isPc == "true") {
      const insertProduct = await prismaPrincipal.products.create({
        data: {
          name,
          price: Number(price),
          stock: Number(stock),
          categoryId: null,
          marcaId: null,
          rating: 0,
          sku,
          description,
          width: Number(width) || 0,
          height: Number(height) || 0,
          largo: Number(largo) || 0,
          peso: Number(peso) || 0,
          image_url: [],
          providerId: Number(providerId),
          idProductExt,
          caracteristicas: caracteristicas,
          isPC: 1,
        },
      });

      if (insertProduct) {
        const uploadPromises = files.map((file) =>
          imageKit.upload({
            file: file.buffer,
            fileName: file.originalname,
            folder: `/local/proveedores/${providerId}/productos/${insertProduct.idProduct}`,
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
            caracteristicas: insertProduct.caracteristicas,
          },
          "newProduct"
        );
        const recordProductsProveedor = await prismaPrincipal.products.findMany(
          {
            where: {
              providerId: Number(providerId),
              active: 1,
            },
            orderBy: {
              idProduct: "desc",
            },
          }
        );
        return res.status(200).json({
          ok: true,
          message: "OK!",
          data: {
            data: recordProductsProveedor.map((product) => ({
              ...product,
              categoryId: Number(product.categoryId),
              idProduct: Number(product.idProduct),
              providerId: Number(product.providerId),
              marcaId: Number(product.marcaId),
            })),
          },
        });
      }
    } else {
      const marcaId = await getOrCreateMarcaId(nameMarca, providerId, res);
      const categoryId = await getOrCreateCategoryId(
        nameCategory,
        providerId,
        res
      );

      if (marcaId && categoryId) {
        const insertProduct = await prismaPrincipal.products.create({
          data: {
            name,
            price: Number(price),
            stock: Number(stock),
            categoryId: Number(categoryId),
            marcaId: Number(marcaId),
            rating: 0,
            sku,
            description,
            image_url: [],
            providerId: Number(providerId),
            idProductExt,
            caracteristicas: caracteristicas,
            isPC: 0,
            upc: upc,
            width: Number(width) || 0,
            height: Number(height) || 0,
            largo: Number(largo) || 0,
            peso: Number(peso) || 0,
          },
        });

        if (insertProduct) {
          //Registrar sucursales del provedor id = 2

          let KeysBranches = Object.keys(JSON.parse(stockBranches));
          let ValuesBranches = Object.values(JSON.parse(stockBranches));

          if (KeysBranches.length > 0) {
            for (let i = 0; i < KeysBranches.length; i++) {
              let isExistBranch = await prismaPrincipal.branches.findFirst({
                where: {
                  name: KeysBranches[i]!,
                  providerId: Number(providerId),
                },
              });

              if (!isExistBranch) {
                let createBranch = await prismaPrincipal.branches.create({
                  data: {
                    name: KeysBranches[i]!,
                    providerId: Number(providerId),
                  },
                });

                for (let j = 0; j < ValuesBranches.length; j++) {
                  let isExistIdBranch =
                    await prismaPrincipal.product_stock.findFirst({
                      where: {
                        branchId: createBranch.idBranche,
                      },
                    });

                  if (!isExistIdBranch) {
                    await prismaPrincipal.product_stock.create({
                      data: {
                        productId: insertProduct.idProduct,
                        branchId: createBranch.idBranche,
                        stock: Number(ValuesBranches[i]!),
                      },
                    });
                  }
                }
              }
            }
          }

          const uploadPromises = files.map((file) =>
            imageKit.upload({
              file: file.buffer,
              fileName: file.originalname,
              folder: `/local/proveedores/${providerId}/productos/${insertProduct.idProduct}`,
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
              caracteristicas: insertProduct.caracteristicas,
            },
            "newProduct"
          );
          const recordProductsProveedor =
            await prismaPrincipal.products.findMany({
              where: {
                providerId: Number(providerId),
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
                marcaId: Number(product.marcaId),
              })),
            },
          });
        }
      }
    }

    //}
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
        data: {
          createdAt: findProduct?.createdAt,
          idProduct: Number(findProduct?.idProduct),
          description: findProduct?.description,
          name: findProduct?.name,
          rating: findProduct?.rating,
          idProductExt: findProduct?.idProductExt,
          upc: findProduct?.upc,
          sku: findProduct?.sku,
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
          price: Number(findProduct?.price), // <-- convertir si es BigInt
          stock: Number(findProduct?.stock), // <-- convertir si es BigInt
          caracteristicas: findProduct?.caracteristicas,
          stockBranches: findProduct?.product_stock.map((pStock) => ({
            ...pStock,
            branchId: Number(pStock.branchId),
            idProductStock: Number(pStock.idProductStock),
            productId: Number(pStock.productId),
            stock: Number(pStock.stock),
            branches: {
              name: pStock.branches.name,
              city: pStock.branches.city,
              idBranche: Number(pStock.branches.idBranche),
              providerId: Number(pStock.branches.providerId),
            },
          })),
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

export const editProductPcinbox = async (req: Request, res: Response) => {
  try {
    const {
      idProduct,
      idProductExt,
      name,
      description,
      stock,
      price,
      sku,
      marcaId,
      categoryId,
      isPC,
    } = req.body;

    // if (!idProduct || !name || !description || !stock || !price || !sku) {
    //   return res.status(400).json({
    //     ok: false,
    //     message: "Faltan campos por enviar en el body json",
    //   });
    // }

    const recordProduct = await prismaPrincipal.products.findFirst({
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

    const updateProduct = await prismaPrincipal.products.update({
      where: {
        idProduct: Number(idProduct),
      },
      data: {
        // name,
        // description,
        price: Number(price),
        // sku,
        stock: Number(stock),
        // categoryId,
        // marcaId,
      },
    });

    if (updateProduct) {
      processFrontEndData(
        {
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
        },
        isPC == null || isPC == 0 ? "updateProductComponent" : "updateProduct"
      );

      processFrontEndData(
        {
          idProduct: Number(updateProduct.idProduct),
          price: updateProduct.price,
          stock: updateProduct.stock,
        },
        "updateCart"
      );

      return res.status(200).json({
        ok: true,
        message: "Producto actualizado correctamente",
      });
    }
  } catch (error: any) {
    return res.status(500).json({
      ok: false,
      message: "Error interno del servidor",
      error: error.message,
    });
  }
};

export const removeProductPcinbox = async (req: Request, res: Response) => {
  try {
    const { idProduct } = req.body;

    if (!idProduct) {
      return res.status(400).json({
        ok: false,
        message: "Faltan campos por enviar",
      });
    }

    const slcProduct = await prismaPrincipal.products.findFirst({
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

    await prismaPrincipal.products.updateMany({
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
  } catch (error: any) {
    return res.status(500).json({
      ok: false,
      message: "Error interno del servidor",
    });
  }
};

export const getProductByCategoryIdAndIdProduct = async (
  req: Request,
  res: Response
) => {
  const { idProduct, categoryId, name } = req.body;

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
    const formatProducts = (products: any[]) =>
      products.map((item) => ({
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
        stockBranches: item.product_stock.map((product_stock: any) => ({
          ...product_stock,
          name: product_stock?.branches?.name,
          stock: product_stock?.stock,
          providerId: product_stock?.branches?.providerId,
        })),
        reviews: item.reviews?.map((r: any) => ({
          ...r,
          idReview: Number(r.idReview), // convertir BigInt
          idProduct: Number(r.idProduct),
          rating: r.rating, // si es BigInt
        })),
      }));

    let products: any[] = [];

    if (parsedIdProduct) {
      // Buscar por ID de producto
      const product = await prismaPrincipal.products.findFirst({
        where: { idProduct: parsedIdProduct, active: 1 },
      });

      if (!product) {
        return res
          .status(200)
          .json({ ok: true, message: "OK!", data: { data: [] } });
      }

      // Traer todos los productos de la misma categoría
      products = await prismaPrincipal.products.findMany({
        where: { categoryId: product.categoryId, active: 1 },
        include: {
          reviews: true,
          marca: { select: { idMarca: true, name: true } },
          categories: { select: { idCategorie: true, name: true } },
          product_stock: {
            include: {
              branches: true,
            },
          },
        },
      });
    } else if (parsedName) {
      // Buscar por nombre (contiene)
      const product = await prismaPrincipal.products.findFirst({
        where: { name: { contains: parsedName }, active: 1 },
      });

      if (!product) {
        return res
          .status(200)
          .json({ ok: true, message: "OK!", data: { data: [] } });
      }

      products = await prismaPrincipal.products.findMany({
        where: { categoryId: product.categoryId, active: 1 },
        include: {
          reviews: true,
          marca: { select: { idMarca: true, name: true } },
          categories: { select: { idCategorie: true, name: true } },
          product_stock: {
            include: {
              branches: true,
            },
          },
        },
      });
    } else if (parsedCategoryId) {
      // Buscar por categoría
      products = await prismaPrincipal.products.findMany({
        where: { categoryId: parsedCategoryId, active: 1 },
        include: {
          reviews: true,
          marca: { select: { idMarca: true, name: true } },
          categories: { select: { idCategorie: true, name: true } },
          product_stock: {
            include: {
              branches: true,
            },
          },
        },
      });
    }

    // // Traer todas las marcas
    // const allMarcas = await prismaPrincipal.marca.findMany();

    // Ordenamos para que el idProduct buscado aparezca primero si aplica

    const sortedProducts = bigIntToNumber(formatProducts(products)).sort(
      (a: any, b: any) => {
        if (parsedIdProduct) {
          if (a.idProduct === parsedIdProduct) return -1;
          if (b.idProduct === parsedIdProduct) return 1;
        }
        return 0;
      }
    );

    // const marcas = bigIntToNumber(
    //   allMarcas.map((marca) => ({
    //     ...marca,
    //     description: marca.description,
    //     name: marca.name,
    //   }))
    // );

    // Obtener marcas únicas de estos productos
    const marcas = Array.from(
      new Map(
        sortedProducts.map((p: any) => [
          p.marca.idMarca,
          { idMarca: p.marca.idMarca, name: p.marca.name },
        ])
      ).values()
    );

    return res.status(200).json({
      ok: true,
      message: "OK!",
      data: {
        data: sortedProducts,
        marcas: marcas,
      },
    });
  } catch (error: any) {
    return res.status(500).json({
      ok: false,
      message: "Ocurrió un error inesperado",
    });
  }
};

const getOrCreateCategoryId = async (
  nameExtProp: string,
  proveedorIdProp: number,
  res: Response
) => {
  try {
    // Buscar mapeo existente
    const slcIdCategoriaLocal = await prismaPrincipal.categoriamapeo.findFirst({
      where: {
        nameExt: nameExtProp,
        providerId: proveedorIdProp,
      },
    });

    if (slcIdCategoriaLocal) return slcIdCategoriaLocal.categoriaLocalId;

    // Buscar categoría local similar
    let categoriaLocalId = await findCategoriaSimilar(nameExtProp);

    // Si no hay categoría similar, crear una nueva
    if (!categoriaLocalId) {
      const nuevaCategoria = await prismaPrincipal.categories.create({
        data: { name: nameExtProp },
      });
      categoriaLocalId = nuevaCategoria.idCategorie;
    }

    // Crear el mapeo
    const insertCategoriaMapeo = await prismaPrincipal.categoriamapeo.create({
      data: {
        nameExt: nameExtProp,
        providerId: proveedorIdProp,
        categoriaLocalId,
      },
    });

    return insertCategoriaMapeo.categoriaLocalId;
  } catch (error: any) {
    return res.status(500).json({
      ok: false,
      message: "Error al insertar o consultar categoriaId",
      error: error.message,
    });
  }
};

const getOrCreateMarcaId = async (
  nameExtProp: string,
  proveedorIdProp: number,
  res: Response
) => {
  try {
    // Buscar mapeo existente
    const slcMarcaMapeo = await prismaPrincipal.marcamapeo.findFirst({
      where: {
        nameExt: nameExtProp,
        providerId: proveedorIdProp,
      },
    });
    if (slcMarcaMapeo) return slcMarcaMapeo.marcaLocalId;

    // Buscar marca local similar
    let marcaLocalId = await findMarcaSimilar(nameExtProp);

    // Si no hay marca similar, crear una nueva
    if (!marcaLocalId) {
      const newMarca = await prismaPrincipal.marca.create({
        data: { name: nameExtProp },
      });
      marcaLocalId = newMarca.idMarca;
    }

    // Crear el mapeo
    const insertMarcaMapeo = await prismaPrincipal.marcamapeo.create({
      data: {
        nameExt: nameExtProp,
        providerId: proveedorIdProp,
        marcaLocalId,
      },
    });

    return insertMarcaMapeo.marcaLocalId;
  } catch (error: any) {
    return res.status(500).json({
      ok: false,
      message: "Error al insertar o consultar la marcaId",
      error: error.message,
    });
  }
};

const normalizarText = (textProp: string): string => {
  return textProp
    .toLowerCase()
    .trim()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\w\s]/g, "")
    .replace(/\s+/g, " ");
};

const findCategoriaSimilar = async (
  nombreExterno: string,
  umbral: number = 0.6
) => {
  // Normalizar el nombre externo
  const nombreNormalizado = normalizarText(nombreExterno);

  // Obtener todas las categorías locales
  const categoriasLocales = await prismaPrincipal.categories.findMany();

  for (const categoria of categoriasLocales) {
    // Normalizar el nombre local también
    const nombreLocalNormalizado = normalizarText(categoria.name);

    // Calcular similitud entre ambos
    const similitud = stringSimilarity.compareTwoStrings(
      nombreNormalizado,
      nombreLocalNormalizado
    );

    if (similitud >= umbral) {
      return categoria.idCategorie;
    }
  }

  return null;
};

const findMarcaSimilar = async (
  nombreExterno: string,
  umbral: number = 0.6
) => {
  // Normalizar el nombre externo
  const nombreNormalizado = normalizarText(nombreExterno);

  // Obtener todas las categorías locales
  const marcasLocales = await prismaPrincipal.marca.findMany();

  for (const marca of marcasLocales) {
    // Normalizar el nombre local también
    if (marca.name) {
      const nombreLocalNormalizado = normalizarText(marca.name);
      // Calcular similitud entre ambos
      const similitud = stringSimilarity.compareTwoStrings(
        nombreNormalizado,
        nombreLocalNormalizado
      );

      if (similitud >= umbral) {
        return marca.idMarca;
      }
    }
  }

  return null;
};

// Convierte recursivamente BigInt a Number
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
