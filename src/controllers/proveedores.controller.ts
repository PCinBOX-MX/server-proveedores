import { Request, Response } from "express";
import { prisma } from "./../db/prismaClient";
import "../config/loadEnv";
import {
  ProductsDicoTechI,
  ProductsTechSmartI,
} from "../interfaces/providers/products.interface";
import { getUsdToMxnRate } from "../services/exchange-rate.service";
import {
  calculateRetailPrice,
  isUsdMoneda,
  resolveOriginPriceMxn,
} from "../services/techsmart/techsmart-pricing.util";
import {
  buildPaginationMeta,
  parsePaginationQuery,
} from "../utils/pagination.util";
import {
  getDicotechFtpCatalogCached,
  getTechSmartFtpCatalogCached,
} from "../services/ftp-catalog-cache.service";

const PRODUCT_LOOKUP_SELECT = {
  idProduct: true,
  idProductExt: true,
  name: true,
  caracteristicas: true,
  price: true,
  stock: true,
  sku: true,
  image_url: true,
  categoryId: true,
  marcaId: true,
  providerId: true,
  createdAt: true,
  active: true,
  upc: true,
} as const;

type LeanProduct = {
  idProduct: bigint | number;
  idProductExt: string | null;
  name: string;
  caracteristicas: unknown;
  price: unknown;
  stock: number;
  sku: string | null;
  image_url: unknown;
  categoryId: bigint | number | null;
  marcaId: bigint | number | null;
  providerId: bigint | number;
  createdAt: Date | null;
  active: number | null;
  upc: string | null;
};

type CatalogIndexItem =
  | {
      kind: "ftp-techsmart";
      searchBlob: string;
      item: ProductsTechSmartI;
    }
  | {
      kind: "ftp-dicotech";
      searchBlob: string;
      item: ProductsDicoTechI;
    }
  | {
      kind: "db-only";
      searchBlob: string;
      product: LeanProduct;
    };

function buildProductLookupMaps(products: LeanProduct[]) {
  const byExt = new Map<string, LeanProduct>();
  const bySku = new Map<string, LeanProduct>();
  for (const product of products) {
    if (product.idProductExt != null && String(product.idProductExt) !== "") {
      byExt.set(String(product.idProductExt), product);
    }
    if (product.sku != null && String(product.sku) !== "") {
      bySku.set(String(product.sku), product);
    }
  }
  return { byExt, bySku };
}

async function loadProviderProducts(providerId: number) {
  return prisma.products.findMany({
    where: { providerId },
    select: PRODUCT_LOOKUP_SELECT,
  }) as Promise<LeanProduct[]>;
}

async function loadMarginsForKeys(providerId: number, keys: string[]) {
  const unique = [...new Set(keys.filter(Boolean))];
  if (unique.length === 0) return new Map<string, number>();

  const rows = await prisma.products_providers.findMany({
    where: {
      providerId,
      idProductExt: { in: unique },
    },
    select: { idProductExt: true, profitMargin: true },
  });

  const byExt = new Map<string, number>();
  for (const row of rows) {
    if (row.idProductExt != null && String(row.idProductExt) !== "") {
      byExt.set(String(row.idProductExt), Number(row.profitMargin ?? 0));
    }
  }
  return byExt;
}

function matchesSearch(searchBlob: string, search: string): boolean {
  const q = search.trim().toLowerCase();
  if (!q) return true;
  return searchBlob.includes(q);
}

function toSearchBlob(parts: unknown[]): string {
  return parts
    .map((p) => String(p ?? "").toLowerCase())
    .filter(Boolean)
    .join(" ");
}

function mapDbOnlyProduct(product: LeanProduct, providerId: number) {
  return {
    idProduct: Number(product.idProduct),
    idProductExt: product.idProductExt,
    name: product.name,
    description: "",
    caracteristicas: product.caracteristicas || [],
    price: product.price,
    stock: product.stock,
    sku: product.sku || "",
    rating: 0,
    image_url: product.image_url ?? [],
    categoryId: product.categoryId ? Number(product.categoryId) : null,
    marcaId: product.marcaId ? Number(product.marcaId) : null,
    providerId,
    isPC: 0,
    isPc: 0,
    createdAt: product.createdAt ?? new Date(),
    active: Number(product.active ?? 0),
    upc: product.upc,
    isManual: false,
    profitMargin: null,
    branches: [],
  };
}

function mapTechSmartItem(
  item: ProductsTechSmartI,
  byExt: Map<string, LeanProduct>,
  bySku: Map<string, LeanProduct>,
  marginByExt: Map<string, number>,
  usdToMxn: number,
) {
  const fabricanteCode = item?.codigo_fabricante || "";
  const findProduct =
    byExt.get(String(item.clave ?? "")) ||
    (fabricanteCode ? bySku.get(String(fabricanteCode)) : undefined) ||
    (fabricanteCode ? byExt.get(String(fabricanteCode)) : undefined);

  const margin = marginByExt.get(String(item?.clave ?? "")) ?? 0;
  const originPriceMxn = resolveOriginPriceMxn({
    precio: Number(item?.precio),
    moneda: item?.moneda,
    usdToMxn,
  });
  const catalogPrice = findProduct?.idProduct
    ? calculateRetailPrice(originPriceMxn, margin)
    : originPriceMxn;

  return {
    idProduct: findProduct?.idProduct ? Number(findProduct.idProduct) : 0,
    idProductExt: item.clave,
    name: findProduct?.name ? findProduct.name : item.descripcion,
    description: "",
    caracteristicas: findProduct?.caracteristicas || [],
    price: catalogPrice,
    originPriceMxn,
    precioOriginal: Number(item?.precio),
    moneda: item?.moneda,
    isDolares: isUsdMoneda(item?.moneda),
    tipoCambio: usdToMxn > 0 ? usdToMxn : null,
    stock: item?.disponible,
    sku: item?.codigo_fabricante || "",
    rating: 0,
    image_url: findProduct?.image_url ?? [],
    categoryId: findProduct?.categoryId
      ? Number(findProduct.categoryId)
      : null,
    marcaId: findProduct?.marcaId ? Number(findProduct.marcaId) : null,
    providerId: 2,
    isPC: 0,
    isPc: 0,
    createdAt: findProduct?.createdAt ?? new Date(),
    active: findProduct ? Number(findProduct.active) : 0,
    upc: item?.codigoUPC,
    isManual: false,
    nameMarca: item?.marca,
    nameCategory: item?.categoria,
    width: item?.ancho,
    height: item?.alto,
    largo: item?.largo,
    peso: item?.peso,
    profitMargin: margin || null,
    branches: Object.entries(item?.stock || {}).map(
      ([nombre, valor], index: number) => ({
        tienda: nombre,
        stock: Number(valor),
        id_store: index,
      }),
    ),
  };
}

function mapDicotechItem(
  product: ProductsDicoTechI,
  byExt: Map<string, LeanProduct>,
  marginByExt: Map<string, number>,
) {
  const findProduct = byExt.get(String(product?.Clave ?? ""));
  const margin = marginByExt.get(String(product?.Clave ?? "")) ?? 0;

  return {
    idProduct: findProduct?.idProduct ? Number(findProduct.idProduct) : 0,
    idProductExt: findProduct?.idProductExt ?? product.Clave,
    name: findProduct?.name ? findProduct.name : product.Descripcion,
    description: "",
    caracteristicas: findProduct?.caracteristicas || [],
    price: findProduct?.price ? findProduct.price : product?.Precio,
    stock: findProduct?.stock
      ? findProduct.stock
      : Number(product?.Disponibilidad?.leon2._) +
        Number(product?.Disponibilidad?.santafe?._),
    sku: findProduct?.sku ? findProduct.sku : product?.UPC,
    rating: 0,
    image_url: findProduct?.image_url ?? [],
    categoryId: findProduct?.categoryId
      ? Number(findProduct.categoryId)
      : null,
    marcaId: findProduct?.marcaId ? Number(findProduct.marcaId) : null,
    providerId: 3,
    isPC: 0,
    isPc: 0,
    createdAt: findProduct?.createdAt ?? new Date(),
    active: findProduct ? Number(findProduct.active) : 0,
    upc: product?.UPC,
    isManual: false,
    nameMarca: product?.Marca,
    nameCategory: product?.Familia,
    width: product?.width,
    height: product?.height,
    largo: product?.length,
    profitMargin: margin || null,
    branches: Object.entries(product?.Disponibilidad || {}).map(
      ([nombre, data]) => ({
        tienda: nombre,
        stock: Number((data as any)._),
        id_store: (data as any).$?.id_store,
      }),
    ),
  };
}

async function getPagedFtpProviderCatalog(params: {
  providerId: 2 | 3;
  search: string;
  skip: number;
  take: number;
  usdToMxn: number;
}) {
  const { providerId, search, skip, take, usdToMxn } = params;

  const [ftpItems, providerProducts] = await Promise.all([
    providerId === 2
      ? getTechSmartFtpCatalogCached()
      : getDicotechFtpCatalogCached(),
    loadProviderProducts(providerId),
  ]);

  const ftpKeys = new Set<string>();
  const index: CatalogIndexItem[] = [];

  if (providerId === 2) {
    for (const item of ftpItems as ProductsTechSmartI[]) {
      const clave = String(item?.clave ?? "");
      const sku = String(item?.codigo_fabricante ?? "");
      if (clave) ftpKeys.add(clave);
      if (sku) ftpKeys.add(sku);
      index.push({
        kind: "ftp-techsmart",
        item,
        searchBlob: toSearchBlob([
          item?.descripcion,
          item?.clave,
          item?.codigo_fabricante,
          item?.codigoUPC,
          item?.marca,
          item?.categoria,
        ]),
      });
    }
  } else {
    for (const item of ftpItems as ProductsDicoTechI[]) {
      const clave = String(item?.Clave ?? "");
      if (clave) ftpKeys.add(clave);
      index.push({
        kind: "ftp-dicotech",
        item,
        searchBlob: toSearchBlob([
          item?.Descripcion,
          item?.Clave,
          item?.UPC,
          item?.Marca,
          item?.Familia,
        ]),
      });
    }
  }

  // Productos solo en BD (no aparecen en el FTP actual).
  for (const product of providerProducts) {
    const ext =
      product.idProductExt != null ? String(product.idProductExt) : "";
    const sku = product.sku != null ? String(product.sku) : "";
    if ((ext && ftpKeys.has(ext)) || (sku && ftpKeys.has(sku))) continue;
    index.push({
      kind: "db-only",
      product,
      searchBlob: toSearchBlob([
        product.name,
        product.idProductExt,
        product.sku,
        product.upc,
      ]),
    });
  }

  const filtered = index.filter((row) => matchesSearch(row.searchBlob, search));
  const totalRows = filtered.length;
  const pageRows = filtered.slice(skip, skip + take);

  const pageKeys: string[] = [];
  for (const row of pageRows) {
    if (row.kind === "ftp-techsmart") {
      pageKeys.push(String(row.item?.clave ?? ""));
      pageKeys.push(String(row.item?.codigo_fabricante ?? ""));
    } else if (row.kind === "ftp-dicotech") {
      pageKeys.push(String(row.item?.Clave ?? ""));
    } else {
      if (row.product.idProductExt) pageKeys.push(String(row.product.idProductExt));
      if (row.product.sku) pageKeys.push(String(row.product.sku));
    }
  }

  const uniqueKeys = [...new Set(pageKeys.filter(Boolean))];
  const pageProducts =
    uniqueKeys.length > 0
      ? await prisma.products.findMany({
          where: {
            providerId,
            OR: [
              { idProductExt: { in: uniqueKeys } },
              { sku: { in: uniqueKeys } },
            ],
          },
          select: PRODUCT_LOOKUP_SELECT,
        })
      : [];
  const { byExt, bySku } = buildProductLookupMaps(pageProducts as LeanProduct[]);
  const marginByExt = await loadMarginsForKeys(providerId, uniqueKeys);

  const data = pageRows.map((row) => {
    if (row.kind === "ftp-techsmart") {
      return mapTechSmartItem(
        row.item,
        byExt,
        bySku,
        marginByExt,
        usdToMxn,
      );
    }
    if (row.kind === "ftp-dicotech") {
      return mapDicotechItem(row.item, byExt, marginByExt);
    }
    return mapDbOnlyProduct(row.product, providerId);
  });

  return { data, totalRows };
}

export const getAllProveedores = async (req: Request, res: Response) => {
  try {
    const recordProveedores = await prisma.providers.findMany();

    return res.status(200).json({
      ok: true,
      message: "OK!",
      data: {
        data:
          recordProveedores.length > 0
            ? recordProveedores.map((pr) => ({
                ...pr,
                idProvider: Number(pr.idProvider),
              }))
            : [],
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

export const getProductsByProveedor = async (req: Request, res: Response) => {
  try {
    const { idProveedor, search: searchRaw } = req.body;
    const { page, pageSize, skip, take } = parsePaginationQuery({
      page: req.body.page,
      pageSize: req.body.pageSize ?? req.body.limit,
    });
    const search = String(searchRaw ?? "").trim();

    if (!idProveedor) {
      return res.status(400).json({
        ok: false,
        message: "Faltan el campo idProveedor en el body",
      });
    }

    const getIdProvider = await prisma.providers.findUnique({
      where: {
        idProvider: Number(idProveedor),
      },
    });

    if (!getIdProvider) {
      return res.status(400).json({
        ok: false,
        message: `Proveedor ${idProveedor} no existe en la interfaz`,
      });
    }

    const providerId = Number(getIdProvider.idProvider);

    // PCInbox: paginación SQL nativa.
    if (providerId === 1) {
      const where: Record<string, unknown> = {
        providerId: 1,
        active: 1,
      };
      if (search) {
        where.OR = [
          { name: { contains: search } },
          { description: { contains: search } },
          { upc: { contains: search } },
          { idProductExt: { contains: search } },
          { sku: { contains: search } },
        ];
      }

      const [totalRows, recordProducts] = await Promise.all([
        prisma.products.count({ where: where as any }),
        prisma.products.findMany({
          where: where as any,
          skip,
          take,
          orderBy: [{ createdAt: "desc" }, { idProduct: "desc" }],
        }),
      ]);

      const mapped = recordProducts.map((product) => ({
        ...product,
        categoryId: Number(product.categoryId),
        idProduct: Number(product.idProduct),
        providerId: Number(product.providerId),
        active: Number(product.active),
      }));

      return res.status(200).json({
        ok: true,
        message: "OK!",
        data: {
          data: bigIntToNumber(mapped),
          dataExist: [],
          totalRows,
          pagination: buildPaginationMeta(page, pageSize, totalRows),
        },
      });
    }

    // TechSmart / Dicotech: índice cacheado + page hydrate (sin mapear todo el catálogo).
    if (providerId === 2 || providerId === 3) {
      const valueDolartoMxn = await getUsdToMxnRate();
      const { data, totalRows } = await getPagedFtpProviderCatalog({
        providerId,
        search,
        skip,
        take,
        usdToMxn: valueDolartoMxn,
      });

      return res.status(200).json({
        ok: true,
        message: "OK!",
        data: {
          data: bigIntToNumber(data),
          dataExist: [],
          totalRows,
          pagination: buildPaginationMeta(page, pageSize, totalRows),
        },
      });
    }

    return res.status(400).json({
      ok: false,
      message: `Proveedor ${providerId} no soportado para listado paginado`,
    });
  } catch (error: any) {
    console.log(error);

    return res.status(500).json({
      ok: false,
      message: "Error interno del servidor",
      error: error.message,
    });
  }
};

export const registerProveedor = async (req: Request, res: Response) => {
  try {
    const { companyName, contactEmail, phone, address } = req.body;

    if (!companyName) {
      return res.status(400).json({
        ok: false,
        message: "Falta el campo companyName en el body",
      });
    }

    const slcProveedor = await prisma.providers.findFirst({
      where: {
        companyName: {
          contains: companyName,
        },
      },
    });

    if (slcProveedor) {
      return res.status(400).json({
        ok: false,
        message: `Ya existe un nombre similar de ${slcProveedor.companyName} en el sistema`,
      });
    }

    await prisma.providers.create({
      data: {
        companyName,
        address,
        contactEmail,
        phone,
      },
    });

    const getProveedores = await prisma.providers.findMany();

    return res.status(200).json({
      ok: true,
      message: "Proveedor " + companyName + " registrado correctamente",
      data: {
        data: getProveedores.map((p) => ({
          ...p,
          idProvider: Number(p.idProvider),
        })),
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
