import { Request, Response } from "express";
import { prisma } from "../db/prismaClient";
import { Prisma } from "../../generated/prisma";
import { processFrontEndData } from "./../services/webhook";
import * as stringSimilarity from "string-similarity";
import jwt from "jsonwebtoken";
import { enrichProductWithTechSmartWs } from "../services/techsmart/techsmart.service";
import { TECHSMART_PROVIDER_ID } from "../constants/techsmart.constants";
import { DICOTECH_PROVIDER_ID } from "../constants/branches.constants";
import { PCINBOX_PROVIDER_ID } from "@pcinbox/core";
import { resolveCatalogWarrantyFromBody } from "../services/catalogWarranty.service";
import {
  mapProductStockForResponse,
  reconcileProductBranchStock,
} from "../services/branch-stock.service";
import { getUsdToMxnRate } from "../services/exchange-rate.service";
import { calculateRetailPrice, roundMoney } from "../services/techsmart/techsmart-pricing.util";
import {
  buildSoftwareLicenseOrder,
  buildSoftwareLicenseWhere,
  getSoftwareCategory,
  isLicenseType,
  parseSoftwareLicenseFilters,
  SoftwareCategoryMissingError,
} from "../services/software-category.service";
import {
  buildPaginationMeta,
  parsePaginationQuery,
} from "../utils/pagination.util";
import {
  normalizeKeptImageUrls,
  parseMaybeJson,
  resolveEditedProductImages,
  resolveProductImagesForAlta,
} from "../utils/product-images.util";
import {
  findCatalogProductsForClient,
  loadProfitMarginByExtId,
} from "../utils/catalog-product-query";
import {
  CACHE_KEYS,
  CATALOG_VISIBLE_PROVIDER_IDS,
  getCatalogSearchIndex,
  getSharedCatalogJson,
  invalidateCatalogCache,
} from "../services/catalog-cache.service";
import {
  SEARCH_RESULTS_LIMIT,
  SEARCH_SUGGEST_LIMIT,
  searchInvertedIndex,
} from "../services/inverted-index.service";
import {
  buildCacheKey,
  productDetailCacheTtlSec,
  reviewsCacheTtlSec,
} from "../infra/redis/cache.util";

export const getAllProduct = async (req: Request, res: Response) => {
  try {
    const { isPc, tipo, page } = req.query;
    const isPcFiltered =
      isPc === "1" ||
      isPc === "true" ||
      (typeof tipo === "string" && tipo.trim() !== "");
    const whereCondition: any = {
      active: 1,
      providerId: { in: [...CATALOG_VISIBLE_PROVIDER_IDS] },
    };

    if (isPcFiltered) {
      whereCondition.isPC = 1;
    }

    if (page != null && String(page).trim() !== "") {
      const { page: pageNumber, pageSize, skip, take } = parsePaginationQuery(
        req.query as { page?: unknown; limit?: unknown },
      );
      const pageKey = `${CACHE_KEYS.allProductsPrefix}page:${isPcFiltered ? "pc" : "all"}:${pageNumber}:${pageSize}`;
      const pagePayload = await getSharedCatalogJson(pageKey, async () => {
        const [totalRows, products] = await prisma.$transaction([
          prisma.products.count({ where: whereCondition }),
          prisma.products.findMany({
            where: whereCondition,
            include: {
              reviews: { select: { rating: true } },
              product_stock: { include: { branches: true } },
            },
            orderBy: { idProduct: "desc" },
            skip,
            take,
          }),
        ]);
        const profitByExtId = await loadProfitMarginByExtId(
          products.map((item) => item.idProductExt),
        );
        const pagination = buildPaginationMeta(pageNumber, pageSize, totalRows);
        return {
          ok: true as const,
          data: bigIntToNumber(
            products.map((item) =>
              addReviewMetrics({
                ...item,
                imageUrl: item.image_url,
                providerId: Number(item.providerId),
                idProduct: Number(item.idProduct),
                marcaId: item.marcaId ? Number(item.marcaId) : null,
                categoryId: item.categoryId ? Number(item.categoryId) : null,
                profitMargin:
                  profitByExtId.get(String(item.idProductExt ?? "").trim()) ?? 0,
                product_stock: item.product_stock.map((productStock) => ({
                  ...productStock,
                  idProductStock: Number(productStock.idProductStock),
                  branchId: Number(productStock.branchId),
                  productId: Number(productStock.productId),
                  stock: Number(productStock.stock),
                })),
              }),
            ),
          ),
          page: pagination.page,
          limit: pagination.pageSize,
          totalPages: pagination.totalPages,
        };
      });
      return res.status(200).json(pagePayload);
    }

    const cacheKey = `${CACHE_KEYS.allProductsPrefix}${isPcFiltered ? "pc" : "all"}:${String(tipo ?? "").trim()}`;
    const payload = await getSharedCatalogJson(cacheKey, async () => {
      const products = await findCatalogProductsForClient(whereCondition);
      const profitByExtId = await loadProfitMarginByExtId(
        products.map((item) => item.idProductExt),
      );

      return {
        ok: true as const,
        data: bigIntToNumber(
          products.map(
            (item: any) =>
              addReviewMetrics({
                ...item,
                product_stock: (item.product_stock ?? []).map((productStock: any) => ({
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
                profitMargin: profitByExtId.get(String(item.idProductExt ?? "").trim()) ?? 0,
                reviews: (item.reviews ?? []).map((review: any) => ({
                  rating: Number(review.rating) || 0,
                })),
              }) as any,
          ),
        ),
      };
    });

    return res.status(200).json(payload);
  } catch (error: any) {
    console.log(error);
    return res.status(500).json({
      ok: false,
      message: "Error interno del servidor",
    });
  }
};

/** "Conoce más" es opcional y solo aplica a Dicotech; vacío => null. */
const resolveConoceMas = (providerId: unknown, raw: unknown): string | null => {
  if (Number(providerId) !== DICOTECH_PROVIDER_ID) return null;
  const text = typeof raw === "string" ? raw.trim() : "";
  return text === "" ? null : text;
};

export const newProductPcinbox = async (req: Request, res: Response) => {
  try {
    const {
      idProductExt,
      name,
      description,
      newPrice,
      originPrice,
      sku,
      stock,
      upc,
      providerId,
      nameMarca,
      nameCategory,
      isPc,
      caracteristicas,
      conoceMas,
      clave,
      categoryId,
      marcaId,
      width,
      height,
      length,
      branches,
      profitMargin,
      peso,
      isDolares,
      originPriceMxn: originPriceMxnFlag,
      licenseType,
      warrantyMode,
      warrantyMonths,
      warrantyUnit,
    } = req.body;

    const r = (n: number) => Math.round(n * 100) / 100;

    if (!name || !sku || !stock || !providerId) {
      return res.status(400).json({
        ok: false,
        message: "Faltan campos por enviar en el body",
      });
    }

    const isPcFlag = isPc == "1" || isPc == "true";
    const resolvedWarranty = resolveCatalogWarrantyFromBody({
      providerId: Number(providerId),
      isPC: isPcFlag,
      warrantyMode,
      warrantyMonths,
      warrantyUnit,
    });
    const needsWarrantyPick =
      Number(providerId) === DICOTECH_PROVIDER_ID ||
      (Number(providerId) === PCINBOX_PROVIDER_ID && !isPcFlag);
    if (
      needsWarrantyPick &&
      resolvedWarranty.warrantyMode == null &&
      resolvedWarranty.warrantyMonths == null
    ) {
      return res.status(400).json({
        ok: false,
        message:
          "Elige la garantía (meses, años, no aplica o centro de servicio)",
      });
    }

    const files = req.files as Express.Multer.File[];
    const remoteImageUrls = normalizeKeptImageUrls(
      parseMaybeJson(req.body.imageUrls, []),
    );

    if ((!files || files.length === 0) && remoteImageUrls.length === 0) {
      return res.status(400).json({ message: "No se enviaron imágenes." });
    }

    const normalizedLicenseType = licenseType
      ? String(licenseType).toLowerCase()
      : null;
    if (normalizedLicenseType && !isLicenseType(normalizedLicenseType)) {
      return res.status(400).json({
        ok: false,
        message: "El tipo de licencia es inválido",
      });
    }
    if (
      normalizedLicenseType &&
      (Number(providerId) !== PCINBOX_PROVIDER_ID ||
        isPc == "1" ||
        isPc == "true")
    ) {
      return res.status(400).json({
        ok: false,
        message: "Las licencias solo pueden registrarse para PCInBOX",
      });
    }

    const productKey = clave || idProductExt;

    if (productKey) {
      const existProductActive = await prisma.products.findFirst({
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

      const existProductInactive = await prisma.products.findFirst({
        where: {
          idProductExt: productKey,
          providerId: Number(providerId),
          active: 0,
        },
      });

      // Reactivar registro dado de baja (no crear duplicado)
      if (existProductInactive) {
        const parsedCaracteristicas = parseMaybeJson(
          caracteristicas,
          caracteristicas,
        );
        const imageUrls = await resolveProductImagesForAlta({
          files,
          imageUrlsBody: req.body.imageUrls,
          providerId,
          productId: existProductInactive.idProduct,
        });

        let originMxn = Number(originPrice);
        const productInUsd =
          isDolares == "true" || isDolares == true || isDolares == 1;
        const alreadyConverted =
          originPriceMxnFlag == "true" ||
          originPriceMxnFlag === true ||
          originPriceMxnFlag == 1;

        if (
          Number(providerId) !== PCINBOX_PROVIDER_ID &&
          productInUsd &&
          !alreadyConverted
        ) {
          const tipoCambio = await getUsdToMxnRate();
          if (tipoCambio <= 0) {
            return res.status(503).json({
              ok: false,
              message:
                "No se pudo obtener el tipo de cambio BBVA (Venta + 0.20). Configura BBVA_USD_MXN_FALLBACK.",
            });
          }
          originMxn = Number(originPrice) * tipoCambio;
        }

        const precioFinalRedondeado =
          Number(providerId) !== PCINBOX_PROVIDER_ID
            ? calculateRetailPrice(originMxn, Number(profitMargin))
            : Number(newPrice);

        let marcaIdVar = marcaId ?? existProductInactive.marcaId;
        let categoryIdVar = categoryId ?? existProductInactive.categoryId;

        if (normalizedLicenseType) {
          const softwareCategory = await getSoftwareCategory();
          categoryIdVar = softwareCategory.idCategorie;
        } else if (isPc != "1" && isPc != "true") {
          if (!marcaIdVar && nameMarca) {
            marcaIdVar = await getOrCreateMarcaId(nameMarca, providerId, res);
          }
          if (!categoryIdVar && nameCategory) {
            categoryIdVar = await getOrCreateCategoryId(
              nameCategory,
              providerId,
              res,
            );
          }
        }

        if (Number(providerId) !== PCINBOX_PROVIDER_ID) {
          const existingProviderRow =
            await prisma.products_providers.findFirst({
              where: {
                idProductExt: productKey,
                providerId: Number(providerId),
              },
            });

          if (existingProviderRow) {
            await prisma.products_providers.update({
              where: {
                idProductProvider: existingProviderRow.idProductProvider,
              },
              data: {
                active: 1,
                name,
                description: description || "",
                price: roundMoney(originMxn || Number(originPrice) || 0),
                stock: Number(stock),
                sku,
                upc,
                image_url: imageUrls,
                profitMargin: Number(profitMargin),
                peso: peso == "null" || peso == null ? null : Number(peso),
              },
            });
          } else {
            await prisma.products_providers.create({
              data: {
                idProductExt: productKey,
                providerId: Number(providerId),
                name,
                description: description || "",
                price: roundMoney(originMxn || Number(originPrice) || 0),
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

        const updateProduct = await prisma.products.update({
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
            conoceMas: resolveConoceMas(providerId, conoceMas),
            licenseType: normalizedLicenseType,
            isPC: isPc == "1" || isPc == "true" ? 1 : 0,
            warrantyMonths: resolvedWarranty.warrantyMonths,
            warrantyMode: resolvedWarranty.warrantyMode,
            ...(categoryIdVar != null
              ? { categoryId: Number(categoryIdVar) }
              : {}),
            ...(marcaIdVar != null ? { marcaId: Number(marcaIdVar) } : {}),
            peso: peso == "null" || peso == null ? null : Number(peso),
          },
        });

        processFrontEndData(
          {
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
          },
          isPc == null || isPc == "0" || isPc == "false"
            ? "newProductComponent"
            : "newProduct",
        );

        void invalidateCatalogCache({
          productId: Number(updateProduct.idProduct),
        });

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
      const insertProduct = await prisma.products.create({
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
          warrantyMonths: resolvedWarranty.warrantyMonths,
          warrantyMode: resolvedWarranty.warrantyMode,
        },
      });

      if (insertProduct) {
        const imageUrls = await resolveProductImagesForAlta({
          files,
          imageUrlsBody: req.body.imageUrls,
          providerId,
          productId: insertProduct.idProduct,
        });
        await prisma.products.update({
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
            upc: insertProduct.upc,
            createdAt: insertProduct.createdAt,
            categoryId: Number(insertProduct.categoryId),
            providerId: Number(insertProduct.providerId),
            caracteristicas: insertProduct.caracteristicas,
          },
          isPc == null || isPc == "0" || isPc == "false"
            ? "newProductComponent"
            : "newProduct",
        );

        void invalidateCatalogCache({
          productId: Number(insertProduct.idProduct),
        });

        return res.status(200).json({
          ok: true,
          message: "OK!",
          data: {
            data: bigIntToNumber(insertProduct),
          },
        });
      }
    } else {
      let marcaIdVar = marcaId ?? null;
      let categoryIdVar = categoryId ?? null;

      if (normalizedLicenseType) {
        const softwareCategory = await getSoftwareCategory();
        categoryIdVar = softwareCategory.idCategorie;
      }

      if (!marcaIdVar && nameMarca) {
        marcaIdVar = await getOrCreateMarcaId(nameMarca, providerId, res);
      }

      if (!categoryIdVar && nameCategory) {
        categoryIdVar = await getOrCreateCategoryId(
          nameCategory,
          providerId,
          res,
        );
      }

      if (marcaIdVar && categoryIdVar) {
        let originMxn = Number(originPrice);
        const productInUsd =
          isDolares == "true" || isDolares == true || isDolares == 1;
        const alreadyConverted =
          originPriceMxnFlag == "true" ||
          originPriceMxnFlag === true ||
          originPriceMxnFlag == 1;

        if (Number(providerId) !== PCINBOX_PROVIDER_ID) {
          let findIdProductExt =
            await prisma?.products_providers?.findFirst({
              where: {
                idProductExt:
                  Number(providerId) === DICOTECH_PROVIDER_ID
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

          if (
            Number(providerId) !== PCINBOX_PROVIDER_ID &&
            productInUsd &&
            !alreadyConverted
          ) {
            const tipoCambio = await getUsdToMxnRate();
            if (tipoCambio <= 0) {
              return res.status(503).json({
                ok: false,
                message:
                  "No se pudo obtener el tipo de cambio BBVA (Venta + 0.20). Configura BBVA_USD_MXN_FALLBACK.",
              });
            }
            originMxn = Number(originPrice) * tipoCambio;
          }

          await prisma?.products_providers.create({
            data: {
              idProductExt:
                Number(providerId) === DICOTECH_PROVIDER_ID
                  ? clave
                  : idProductExt || clave,
              providerId: Number(providerId),
              name: name,
              description: description || "",
              price: roundMoney(originMxn),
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

        const precioFinalRedondeado =
          Number(providerId) !== PCINBOX_PROVIDER_ID
            ? calculateRetailPrice(
                originMxn,
                Number(profitMargin),
              )
            : Number(newPrice);

        const insertProduct = await prisma.products.create({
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
            idProductExt:
              Number(providerId) === DICOTECH_PROVIDER_ID
                ? clave
                : idProductExt || clave,
            caracteristicas: caracteristicas,
            conoceMas: resolveConoceMas(providerId, conoceMas),
            isPC: 0,
            licenseType: normalizedLicenseType,
            upc: upc,
            width: Number(width),
            height: Number(height),
            largo: Number(length),
            peso: peso == "null" || peso == null ? null : Number(peso),
            warrantyMonths: resolvedWarranty.warrantyMonths,
            warrantyMode: resolvedWarranty.warrantyMode,
          },
        });

        if (insertProduct) {
          const imageUrls = await resolveProductImagesForAlta({
            files,
            imageUrlsBody: req.body.imageUrls,
            providerId,
            productId: insertProduct.idProduct,
          });
          await prisma.products.update({
            where: {
              idProduct: insertProduct.idProduct,
            },
            data: {
              image_url: imageUrls,
            },
          });

          //Insertar sucursales de los proveedores Dico y Tech
          let parsedBranches: any[] = [];

          if (branches) {
            parsedBranches =
              typeof branches === "string" ? JSON.parse(branches) : branches;
            for (const branche of JSON.parse(branches)) {
              let branch = await prisma.branches.findFirst({
                where: { name: branche.tienda, providerId: Number(providerId) },
              });

              if (!branch) {
                branch = await prisma.branches.create({
                  data: {
                    name: branche.tienda,
                    providerId: Number(providerId),
                  },
                });
              }

              // 2️⃣ Buscar producto
              const product = await prisma.products.findFirst({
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
              const stock = await prisma.product_stock.findFirst({
                where: {
                  productId: Number(product.idProduct),
                  branchId: Number(branch.idBranche),
                },
              });

              // 4️⃣ Crear o actualizar stock
              if (stock) {
                await prisma.product_stock.update({
                  where: { idProductStock: stock.idProductStock },
                  data: { stock: Number(branche.stock) },
                });
              } else {
                await prisma.product_stock.create({
                  data: {
                    productId: Number(product.idProduct),
                    branchId: Number(branch.idBranche),
                    stock: Number(branche.stock),
                  },
                });
              }
            }
          }

          processFrontEndData(
            {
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
            },
            isPc == null || isPc == "0" || isPc == "false"
              ? "newProductComponent"
              : "newProduct",
          );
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
          void invalidateCatalogCache({
            productId: Number(insertProduct.idProduct),
          });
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
  } catch (error: any) {
    if (error instanceof SoftwareCategoryMissingError) {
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

export const getProductReviews = async (req: Request, res: Response) => {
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
    const reviewsCacheKey = `${CACHE_KEYS.productReviewsPrefix}${idProduct}:${page}:${limit}:${sort}`;

    let orderBy: { date?: "asc" | "desc"; rating?: "asc" | "desc" } = {
      date: "desc",
    };
    if (sort === "2") orderBy = { date: "asc" };
    else if (sort === "3") orderBy = { rating: "desc" };
    else if (sort === "4") orderBy = { rating: "asc" };

    const where: any = { productId: Number(idProduct) };

    if (search) {
      where.OR = [
        { title: { contains: search } },
        { description: { contains: search } }
      ];
    }

    const loadReviews = async () => {
      const [reviews, total] = await Promise.all([
        prisma.reviews.findMany({
          where,
          orderBy,
          skip: (page - 1) * limit,
          take: limit,
        }),
        prisma.reviews.count({ where }),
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

      return {
        ok: true as const,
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
      };
    };

    const responsePayload = search
      ? await loadReviews()
      : await getSharedCatalogJson(
          reviewsCacheKey,
          loadReviews,
          reviewsCacheTtlSec(),
        );

    return res.status(200).json(responsePayload);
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

    const productCacheKey = `${CACHE_KEYS.productPrefix}${idProduct}`;
    const responsePayload = await getSharedCatalogJson(
      productCacheKey,
      async () => {
    const findProduct = await prisma.products.findFirst({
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
    const productReviewsGroupBy = await prisma.reviews.groupBy({
      by: ['rating'],
      _count: { rating: true },
      where: { productId: Number(idProduct) }
    });

    let reviewsCount = 0;
    let totalRating = 0;
    const starCounts: Record<string, number> = { "1": 0, "2": 0, "3": 0, "4": 0, "5": 0 };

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
      const percentage = reviewsCount > 0 ? Math.round((count! / reviewsCount) * 100) : 0;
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

    if (
      productData &&
      Number(findProduct?.providerId) === TECHSMART_PROVIDER_ID
    ) {
      const providerRow = await prisma.products_providers.findFirst({
        where: {
          idProductExt: findProduct?.idProductExt ?? "",
          providerId: TECHSMART_PROVIDER_ID,
        },
        select: { profitMargin: true },
      });

      const techSmartWs = await enrichProductWithTechSmartWs({
        idProductExt: findProduct?.idProductExt || null,
        providerId: findProduct?.providerId || 0,
        profitMargin:
          providerRow?.profitMargin != null
            ? Number(providerRow.profitMargin)
            : 0,
      });

      // Precio siempre desde products.price (BD). WS solo enriquece stock/existencia.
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

    if (
      productData &&
      (Number(findProduct?.providerId) === TECHSMART_PROVIDER_ID ||
        Number(findProduct?.providerId) === DICOTECH_PROVIDER_ID)
    ) {
      const branchStockHint =
        Number(findProduct?.providerId) === TECHSMART_PROVIDER_ID &&
          findProduct?.product_stock?.length
          ? Object.fromEntries(
            findProduct.product_stock
              .filter((row) => row.branches?.name)
              .map((row) => [
                String(row.branches?.name),
                Number(row.stock ?? 0),
              ]),
          )
          : undefined;

      const reconciledRows = await reconcileProductBranchStock(
        Number(findProduct!.idProduct),
        Number(findProduct!.providerId),
        Number(productData.stock ?? 0),
        branchStockHint,
      );

      productData.product_stock = mapProductStockForResponse(
        reconciledRows,
        Number(findProduct!.providerId),
      );

      const branchTotal = productData.product_stock.reduce(
        (sum: number, row: { stock: number }) => sum + Number(row.stock ?? 0),
        0,
      );
      if (branchTotal > 0) {
        productData.stock = branchTotal;
      }
    }

    return {
      ok: true as const,
      message: "Data de producto",
      data: {
        data: productData,
      },
    };
      },
      productDetailCacheTtlSec(),
    );

    return res.status(200).json(responsePayload);
  } catch (error: any) {
    return res.status(500).json({
      ok: false,
      message: "Error interno del servidor",
      error: error.message,
    });
  }
};

export const getSoftwareLicenses = async (req: Request, res: Response) => {
  try {
    const type = String(req.query.type || "").toLowerCase();
    if (!isLicenseType(type)) {
      return res.status(400).json({
        ok: false,
        message: "El bloque de licencias solicitado es inválido",
      });
    }
    const { page, pageSize, skip, take } = parsePaginationQuery(req.query);
    let filters;
    try {
      filters = parseSoftwareLicenseFilters(req.query);
    } catch (error) {
      return res.status(400).json({
        ok: false,
        message:
          error instanceof Error ? error.message : "Los filtros son inválidos",
      });
    }
    const softwareCategory = await getSoftwareCategory();
    const where = buildSoftwareLicenseWhere({
      categoryId: softwareCategory.idCategorie,
      providerId: BigInt(PCINBOX_PROVIDER_ID),
      type,
      filters: {
        ...(filters.marcaId ? { marcaId: filters.marcaId } : {}),
      },
    });
    if (filters.search) {
      const index = await getCatalogSearchIndex();
      const categoryId = Number(softwareCategory.idCategorie);
      const providerId = Number(PCINBOX_PROVIDER_ID);
      const licenseIds = searchInvertedIndex(
        index,
        filters.search,
        SEARCH_RESULTS_LIMIT,
        (product) => {
          if (Number(product.categoryId) !== categoryId) return false;
          if (Number(product.providerId) !== providerId) return false;
          const license = String(
            (product as { licenseType?: string | null }).licenseType ?? "",
          ).toLowerCase();
          if (license !== type) return false;
          if (filters.marcaId && Number(product.marcaId) !== filters.marcaId) {
            return false;
          }
          return Number((product as { isPC?: number | null }).isPC) !== 1;
        },
      ).map((product) => BigInt(product.idProduct));
      if (licenseIds.length === 0) {
        return res.status(200).json({
          ok: true,
          data: [],
          pagination: buildPaginationMeta(page, pageSize, 0),
        });
      }
      where.AND = [
        ...(Array.isArray(where.AND) ? where.AND : []),
        { idProduct: { in: licenseIds } },
      ];
    }

    const softwareCacheKey = `${CACHE_KEYS.softwareLicensesPrefix}${buildCacheKey([
      type,
      page,
      pageSize,
      filters.search,
      filters.marcaId,
      filters.order,
    ])}`;
    const responsePayload = await getSharedCatalogJson(softwareCacheKey, async () => {
      const [records, totalRows] = await prisma.$transaction([
        prisma.products.findMany({
          where,
          include: {
            reviews: { select: { rating: true } },
            marca: true,
            categories: true,
            product_stock: { include: { branches: true } },
          },
          orderBy: buildSoftwareLicenseOrder(filters.order),
          skip,
          take,
        }),
        prisma.products.count({ where }),
      ]);

      const data = records.map((item) =>
        addReviewMetrics(
          bigIntToNumber({
            ...item,
            imageUrl: item.image_url,
            nameCategoria: item.categories?.name,
            nameMarca: item.marca?.name,
            isFavorite: false,
            reviews: (item.reviews ?? []).map((review) => ({
              rating: Number(review.rating) || 0,
            })),
          }),
        ),
      );
      return {
        ok: true as const,
        data,
        pagination: buildPaginationMeta(page, pageSize, totalRows),
      };
    });
    return res.status(200).json(responsePayload);
  } catch (error: any) {
    if (error instanceof SoftwareCategoryMissingError) {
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

export const getSoftwareLicenseFilters = async (
  _req: Request,
  res: Response,
) => {
  try {
    const softwareCategory = await getSoftwareCategory();
    const where = buildSoftwareLicenseWhere({
      categoryId: softwareCategory.idCategorie,
      providerId: BigInt(PCINBOX_PROVIDER_ID),
    });
    const brands = await prisma.marca.findMany({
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
  } catch (error: any) {
    if (error instanceof SoftwareCategoryMissingError) {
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
      isPc,
      caracteristicas,
      conoceMas,
      upc,
      providerId,
      image_url,
      categoryId,
      marcaId,
      profitMargin,
      licenseType,
      warrantyMode,
      warrantyMonths,
      warrantyUnit,
    } = req.body;

    const recordProduct = await prisma.products.findFirst({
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

    const resolvedProviderId = Number(providerId ?? recordProduct.providerId);
    const resolvedIsPc =
      isPc == "1" || isPc == "true"
        ? true
        : isPc == "0" || isPc == "false"
          ? false
          : Number(recordProduct.isPC) === 1;
    const resolvedWarranty = resolveCatalogWarrantyFromBody({
      providerId: resolvedProviderId,
      isPC: resolvedIsPc,
      warrantyMode,
      warrantyMonths,
      warrantyUnit,
    });
    const needsWarrantyPick =
      resolvedProviderId === DICOTECH_PROVIDER_ID ||
      (resolvedProviderId === PCINBOX_PROVIDER_ID && !resolvedIsPc);
    if (
      needsWarrantyPick &&
      warrantyMode !== undefined &&
      resolvedWarranty.warrantyMode == null &&
      resolvedWarranty.warrantyMonths == null &&
      String(warrantyMode || "").trim() === ""
    ) {
      return res.status(400).json({
        ok: false,
        message:
          "Elige la garantía (meses, años, no aplica o centro de servicio)",
      });
    }

    const parsedCaracteristicas = parseMaybeJson(
      caracteristicas,
      caracteristicas,
    );
    const files = (req.files as Express.Multer.File[] | undefined) || [];
    const finalImageUrls = await resolveEditedProductImages({
      imageUrl: image_url,
      files,
      providerId: providerId ?? recordProduct.providerId,
      productId: idProduct,
    });

    const normalizedLicenseType =
      licenseType === null || licenseType === ""
        ? null
        : licenseType
          ? String(licenseType).toLowerCase()
          : recordProduct.licenseType;
    if (normalizedLicenseType && !isLicenseType(normalizedLicenseType)) {
      return res.status(400).json({
        ok: false,
        message: "El tipo de licencia es inválido",
      });
    }
    if (
      normalizedLicenseType &&
      Number(providerId ?? recordProduct.providerId) !== PCINBOX_PROVIDER_ID
    ) {
      return res.status(400).json({
        ok: false,
        message: "Las licencias solo pueden pertenecer a PCInBOX",
      });
    }

    if (profitMargin != null && idProductExt && providerId) {
      await prisma.products_providers.updateMany({
        where: {
          idProductExt: idProductExt,
          providerId: Number(providerId),
        },
        data: {
          profitMargin: Number(profitMargin),
        },
      });
    }

    const updateData: any = {
      name,
      description,
      price: Number(price),
      sku,
      stock: Number(stock),
      caracteristicas: parsedCaracteristicas,
      ...(conoceMas !== undefined || resolvedProviderId !== DICOTECH_PROVIDER_ID
        ? { conoceMas: resolveConoceMas(resolvedProviderId, conoceMas) }
        : {}),
      upc,
      providerId: Number(providerId),
      licenseType: normalizedLicenseType,
    };

    if (
      warrantyMode !== undefined ||
      warrantyMonths !== undefined ||
      resolvedProviderId === TECHSMART_PROVIDER_ID ||
      (resolvedProviderId === PCINBOX_PROVIDER_ID && resolvedIsPc)
    ) {
      updateData.warrantyMonths = resolvedWarranty.warrantyMonths;
      updateData.warrantyMode = resolvedWarranty.warrantyMode;
    }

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
      const softwareCategory = await getSoftwareCategory();
      updateData.categoryId = softwareCategory.idCategorie;
      updateData.isPC = 0;
    }

    const updateProduct = await prisma.products.update({
      where: {
        idProduct: Number(idProduct),
      },
      data: updateData,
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
          upc: updateProduct.upc,
          imageUrl: updateProduct.image_url,
          categoryId: Number(updateProduct.categoryId),
          providerId: Number(updateProduct.providerId),
          createdAt: updateProduct.createdAt,
          active: updateProduct.active,
        },
        isPc == null || isPc == 0 || isPc == "0" || isPc == "false"
          ? "updateProductComponent"
          : "updateProduct",
      );

      processFrontEndData(
        {
          idProduct: Number(updateProduct.idProduct),
          price: updateProduct.price,
          stock: updateProduct.stock,
        },
        "updateCart",
      );
      void invalidateCatalogCache({
        productId: Number(updateProduct.idProduct),
      });
      return res.status(200).json({
        ok: true,
        message: "Producto actualizado correctamente",
        data: {
          data: bigIntToNumber(updateProduct),
        },
      });
    }
  } catch (error: any) {
    if (error instanceof SoftwareCategoryMissingError) {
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

export const removeProductPcinbox = async (req: Request, res: Response) => {
  try {
    const { idProduct } = req.body;

    if (!idProduct) {
      return res.status(400).json({
        ok: false,
        message: "Faltan campos por enviar",
      });
    }

    const slcProduct = await prisma.products.findFirst({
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

    await prisma.products.updateMany({
      data: {
        active: 0,
      },
      where: {
        idProduct: Number(idProduct),
      },
    });

    void invalidateCatalogCache({ productId: Number(idProduct) });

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

/** Reactiva un producto ya existente (solo active = 1). No pide imágenes ni datos de alta. */
export const reactivateProductPcinbox = async (req: Request, res: Response) => {
  try {
    const { idProduct } = req.body;

    if (!idProduct) {
      return res.status(400).json({
        ok: false,
        message: "Faltan campos por enviar",
      });
    }

    const slcProduct = await prisma.products.findFirst({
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

    await prisma.products.update({
      where: {
        idProduct: Number(idProduct),
      },
      data: {
        active: 1,
      },
    });

    if (slcProduct.idProductExt && slcProduct.providerId) {
      await prisma.products_providers.updateMany({
        where: {
          idProductExt: slcProduct.idProductExt,
          providerId: slcProduct.providerId,
        },
        data: {
          active: 1,
        },
      });
    }

    void invalidateCatalogCache({ productId: Number(idProduct) });

    return res.status(200).json({
      ok: true,
      message: "Producto dado de alta correctamente",
    });
  } catch (error: any) {
    return res.status(500).json({
      ok: false,
      message: "Error interno del servidor",
      error: error?.message,
    });
  }
};

export const getProductByCategoryIdAndIdProduct = async (
  req: Request,
  res: Response,
) => {
  const { idProduct, categoryId, name, marcaName } = req.body;
  const authHeader = req.headers.authorization;

  let decoded: any = null;

  if (authHeader && authHeader.startsWith("Bearer ")) {
    try {
      const token = authHeader.split(" ")[1];

      if (token) {
        decoded = jwt.verify(token, process.env.KEY_JWT || "");
      }
    } catch (error) {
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

    let favoriteIds = new Set<number>();

    // Función para mapear productos de forma consistente
    const formatProducts = (products: any[]) =>
      products.map((item) => {
        const isFavorite = favoriteIds.has(Number(item.idProduct));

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
          reviews: item.reviews?.map((r: any) => ({
            rating: Number(r.rating) || 0,
          })),
          isFavorite,
          product_stock: item.product_stock.map((productStock: any) => ({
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

    let products: any[] = [];

    if (parsedIdProduct) {
      // Buscar por ID de producto
      const product = await prisma.products.findFirst({
        where: { 
          idProduct: parsedIdProduct, 
          active: 1,
          providerId: { in: [...CATALOG_VISIBLE_PROVIDER_IDS] },
          OR: [
            { stock: { gt: 0 } },
            { product_stock: { some: { stock: { gt: 0 } } } },
          ],
        },
        include: {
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
        products = await prisma.products.findMany({
          where: { 
            categoryId: product.categoryId, 
            active: 1,
            providerId: { in: [...CATALOG_VISIBLE_PROVIDER_IDS] },
          OR: [
            { stock: { gt: 0 } },
            { product_stock: { some: { stock: { gt: 0 } } } },
          ],
          },
          include: {
            reviews: { select: { rating: true } },
            marca: true,
            categories: true,
            product_stock: {
              include: {
                branches: true,
              },
            },
          },
        });
    } else if (parsedName) {
      const index = await getCatalogSearchIndex();
      const rankedIds = searchInvertedIndex(
        index,
        String(parsedName),
        SEARCH_RESULTS_LIMIT,
      ).map((product) => Number(product.idProduct));

      if (rankedIds.length > 0) {
        products = await prisma.products.findMany({
          where: {
            idProduct: { in: rankedIds },
            active: 1,
            providerId: { in: [...CATALOG_VISIBLE_PROVIDER_IDS] },
          OR: [
            { stock: { gt: 0 } },
            { product_stock: { some: { stock: { gt: 0 } } } },
          ],
          },
          include: {
            reviews: { select: { rating: true } },
            marca: true,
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
      } else {
        products = [];
      }
    } else if (parsedCategoryId) {
      const categoryCacheKey = `${CACHE_KEYS.categoryProductsPrefix}${parsedCategoryId}`;
      products = await getSharedCatalogJson(categoryCacheKey, async () => {
        const rows = await prisma.products.findMany({
          where: {
            categoryId: parsedCategoryId,
            active: 1,
            providerId: { in: [...CATALOG_VISIBLE_PROVIDER_IDS] },
            OR: [
              { stock: { gt: 0 } },
              { product_stock: { some: { stock: { gt: 0 } } } },
            ],
          },
          include: {
            reviews: { select: { rating: true } },
            marca: true,
            categories: true,
            product_stock: {
              include: {
                branches: true,
              },
            },
          },
        });
        return bigIntToNumber(rows) as any[];
      });
    } else if (parsedMarcaName) {
      // Buscar por marca (contains)
      products = await prisma.products.findMany({
        where: { 
          marca: {
            name: {
              contains: parsedMarcaName
            }
          },
          active: 1,
          providerId: { in: [...CATALOG_VISIBLE_PROVIDER_IDS] },
          OR: [
            { stock: { gt: 0 } },
            { product_stock: { some: { stock: { gt: 0 } } } },
          ],
        },
        include: {
          reviews: { select: { rating: true } },
          marca: true,
          categories: true,
          product_stock: {
            include: {
              branches: true,
            },
          },
        },
      });
    }

    const viewerId = Number(decoded?.idUser);
    if (Number.isInteger(viewerId) && viewerId > 0 && products.length > 0) {
      const productIds = products
        .map((item: { idProduct?: unknown }) => Number(item.idProduct))
        .filter((id: number) => Number.isInteger(id) && id > 0);
      if (productIds.length > 0) {
        const favs = await prisma.favorites.findMany({
          where: {
            userId: viewerId,
            active: 1,
            productId: { in: productIds },
          },
          select: { productId: true },
        });
        favoriteIds = new Set(favs.map((row) => Number(row.productId)));
      }
    }

    const sortedProducts = bigIntToNumber(formatProducts(products)).sort(
      (a: any, b: any) => {
        if (parsedIdProduct) {
          if (a.idProduct === parsedIdProduct) return -1;
          if (b.idProduct === parsedIdProduct) return 1;
        }
        return 0;
      },
    );

    const marcas = Array.from(
      new Map(
        sortedProducts.map((p: any) => [
          p.marca.idMarca,
          { idMarca: p.marca.idMarca, name: p.marca.name },
        ]),
      ).values(),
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
    console.log(error.message);
    return res.status(500).json({
      ok: false,
      message: "Ocurrió un error inesperado",
    });
  }
};

const normalizarText = (textProp: any): string => {
  return String(textProp ?? "")
    .toLowerCase()
    .trim()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\w\s]/g, "")
    .replace(/\s+/g, " ");
};

export const searchProductInput = async (req: Request, res: Response) => {
  try {
    const q = String(req.query.q ?? "").trim();

    if (q.length < 2) {
      return res
        .status(400)
        .json({ ok: false, message: "Mínimo 2 caracteres" });
    }

    const index = await getCatalogSearchIndex();
    const ranked = searchInvertedIndex(index, q, SEARCH_SUGGEST_LIMIT).map(
      (product) => {
        const { product_stock: _stock, ...rest } = product as typeof product & {
          product_stock?: unknown;
        };
        return {
          ...rest,
          imageUrl: rest.imageUrl ?? (rest as { image_url?: unknown }).image_url ?? [],
          active: Number(rest.active ?? 1),
        };
      },
    );

    return res.json({ data: ranked });
  } catch (error: any) {
    return res.status(500).json({
      ok: false,
      message: "Error interno del servidor",
    });
  }
};

export const getProductGoogleSearchConsole = async (
  req: Request,
  res: Response,
) => {
  try {
    const { identifier } = req.params;

    let product = [];

    // Buscar por idProduct si es numérico
    if (!isNaN(Number(identifier))) {
      const result = await prisma.products.findFirst({
        where: {
          idProduct: Number(identifier),
          active: 1,
          providerId: { in: [...CATALOG_VISIBLE_PROVIDER_IDS] },
        },
        include: {
          reviews: true,
          product_stock: {
            include: { branches: true },
          },
        },
      });
      if (result) product.push(result);
    }

    // Si no encontró por id, buscar por coincidencia parcial
    if (product.length === 0) {
      const results = await prisma.products.findMany({
        where: {
          active: 1,
          OR: [
            { name: { contains: identifier!.toLowerCase() } },
            { description: { contains: identifier!.toLowerCase() } },
            { sku: { contains: identifier!.toLowerCase() } },
            { upc: { contains: identifier!.toLowerCase() } },
            { idProductExt: { contains: identifier!.toLowerCase() } },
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
      if (results.length > 0) product = results;
    }

    if (product.length === 0) {
      return res
        .status(404)
        .json({ ok: false, data: [], message: "Producto no encontrado" });
    }

    // Formatear datos igual que antes
    const formattedProducts = product.map((prod) =>
      bigIntToNumber({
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
      }),
    );

    return res.status(200).json({
      ok: true,
      data: { data: formattedProducts },
    });
  } catch (error: any) {
    console.log(error);
    return res.status(500).json({
      ok: false,
      message: "Error interno del servidor",
    });
  }
};

export const getAllProductsForSitemap = async (req: Request, res: Response) => {
  try {
    const dataAllProducts = await prisma?.products?.findMany({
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
  } catch (error: any) {
    return res.status(500).json({
      ok: false,
      message: "Error interno del servidor",
    });
  }
};

const getOrCreateCategoryId = async (
  nameExtProp: string,
  proveedorIdProp: number,
  res: Response,
) => {
  try {
    // Buscar mapeo existente
    const slcIdCategoriaLocal = await prisma.categoriamapeo.findFirst({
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
      const nuevaCategoria = await prisma.categories.create({
        data: { name: nameExtProp },
      });
      categoriaLocalId = nuevaCategoria.idCategorie;
    }

    // Crear el mapeo
    const insertCategoriaMapeo = await prisma.categoriamapeo.create({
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
  res: Response,
) => {
  try {
    // Buscar mapeo existente
    const slcMarcaMapeo = await prisma.marcamapeo.findFirst({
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
      const newMarca = await prisma.marca.create({
        data: { name: nameExtProp },
      });
      marcaLocalId = newMarca.idMarca;
    }

    // Crear el mapeo
    const insertMarcaMapeo = await prisma.marcamapeo.create({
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



const findCategoriaSimilar = async (
  nombreExterno: string,
  umbral: number = 0.6,
) => {
  // Normalizar el nombre externo
  const nombreNormalizado = normalizarText(nombreExterno);

  // Obtener todas las categorías locales
  const categoriasLocales = await prisma.categories.findMany();

  for (const categoria of categoriasLocales) {
    // Normalizar el nombre local también
    const nombreLocalNormalizado = normalizarText(categoria.name);

    // Calcular similitud entre ambos
    const similitud = stringSimilarity.compareTwoStrings(
      nombreNormalizado,
      nombreLocalNormalizado,
    );

    if (similitud >= umbral) {
      return categoria.idCategorie;
    }
  }

  return null;
};

const findMarcaSimilar = async (
  nombreExterno: string,
  umbral: number = 0.6,
) => {
  // Normalizar el nombre externo
  const nombreNormalizado = normalizarText(nombreExterno);

  // Obtener todas las categorías locales
  const marcasLocales = await prisma.marca.findMany();

  for (const marca of marcasLocales) {
    // Normalizar el nombre local también
    if (marca.name) {
      const nombreLocalNormalizado = normalizarText(marca.name);
      // Calcular similitud entre ambos
      const similitud = stringSimilarity.compareTwoStrings(
        nombreNormalizado,
        nombreLocalNormalizado,
      );

      if (similitud >= umbral) {
        return marca.idMarca;
      }
    }
  }

  return null;
};

function addReviewMetrics(product: any): any {
  if (!product) return null;
  const reviews = product.reviews || [];
  const reviewsCount = reviews.length;
  const totalRating = reviews.reduce((sum: number, r: any) => sum + (Number(r.rating) || 0), 0);
  const averageRating = reviewsCount > 0 ? Math.round((totalRating / reviewsCount) * 100) / 100 : 0;

  const starCounts: Record<string, number> = { "1": 0, "2": 0, "3": 0, "4": 0, "5": 0 };
  const starPercentages = [5, 4, 3, 2, 1].map((star) => {
    const count = reviews.filter((r: any) => Number(r.rating) === star).length;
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

// Convierte recursivamente BigInt / Decimal a Number
function bigIntToNumber(obj: any): any {
  if (typeof obj === "bigint") return Number(obj);
  if (obj instanceof Date) return obj;
  if (obj instanceof Prisma.Decimal) return obj.toNumber();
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
