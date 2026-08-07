import assert from "node:assert/strict";
import test from "node:test";
import {
  buildSoftwareLicenseOrder,
  buildSoftwareLicenseWhere,
  isLicenseType,
  LICENSE_TYPES,
  parseSoftwareLicenseFilters,
  SOFTWARE_CATEGORY_NAME,
  SoftwareCategoryMissingError,
} from "./software-category.service";

test("normaliza el contrato de categoría y tipos de licencia", () => {
  assert.equal(SOFTWARE_CATEGORY_NAME, "SOFTWARE");
  assert.deepEqual(LICENSE_TYPES, ["windows", "antivirus", "office"]);
  assert.equal(isLicenseType("WINDOWS"), true);
  assert.equal(isLicenseType("antivirus"), true);
  assert.equal(isLicenseType("office"), true);
  assert.equal(isLicenseType("hardware"), false);
  const missing = new SoftwareCategoryMissingError();
  assert.equal(missing.name, "SoftwareCategoryMissingError");
  assert.match(missing.message, /SOFTWARE/);
});

test("normaliza búsqueda, marca y orden de precio", () => {
  assert.deepEqual(
    parseSoftwareLicenseFilters({
      search: "  Microsoft 365 ",
      marcaId: "12",
      order: "2",
    }),
    {
      search: "Microsoft 365",
      marcaId: 12,
      order: "price-asc",
    },
  );
  assert.deepEqual(parseSoftwareLicenseFilters({ search: "ab", order: "1" }), {
    order: "price-desc",
  });
  assert.throws(
    () => parseSoftwareLicenseFilters({ marcaId: "invalid" }),
    /marca solicitada es inválida/,
  );
});

test("construye filtros base y orden determinista para licencias", () => {
  const where = buildSoftwareLicenseWhere({
    categoryId: 9n,
    providerId: 1n,
    type: "windows",
    filters: { search: "Pro", marcaId: 5 },
  });
  assert.equal(where.categoryId, 9n);
  assert.equal(where.providerId, 1n);
  assert.equal(where.licenseType, "windows");
  assert.equal(where.marcaId, 5n);
  assert.ok(Array.isArray(where.AND));
  assert.deepEqual(buildSoftwareLicenseOrder("price-desc"), [
    { price: "desc" },
    { idProduct: "desc" },
  ]);
  assert.deepEqual(buildSoftwareLicenseOrder("price-asc"), [
    { price: "asc" },
    { idProduct: "desc" },
  ]);
});
