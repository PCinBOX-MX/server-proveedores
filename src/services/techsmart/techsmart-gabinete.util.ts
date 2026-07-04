import { TECHSMART_PROVIDER_ID } from "../../constants/techsmart.constants";

type ProductLike = {
  name: string;
  sku?: string | null;
  description?: string | null;
  providerId?: bigint | number | null;
  categories?: { name?: string | null } | null;
};

export function isGabineteByCatalog(product: ProductLike): boolean {
  const categoryName = String(product.categories?.name || "").toLowerCase();
  if (categoryName.includes("gabinete")) {
    return true;
  }

  const haystack = `${product.name} ${product.sku || ""} ${product.description || ""}`.toLowerCase();
  return haystack.includes("gabinete");
}

/** Solo gabinetes del proveedor TechSmart (providerId 2). */
export function isTechSmartGabineteProduct(product: ProductLike): boolean {
  if (Number(product.providerId) !== TECHSMART_PROVIDER_ID) {
    return false;
  }
  return isGabineteByCatalog(product);
}

export function countTechSmartGabineteUnits(
  products: ReadonlyArray<ProductLike & { quantity?: number | null }>,
): number {
  return products.reduce((sum, product) => {
    if (!isTechSmartGabineteProduct(product)) {
      return sum;
    }
    return sum + Math.max(1, Number(product.quantity || 1));
  }, 0);
}
