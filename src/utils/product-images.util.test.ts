import assert from "node:assert/strict";
import test from "node:test";
import {
  normalizeKeptImageUrls,
  parseMaybeJson,
  productImagesFolder,
  shouldUpdateProductImages,
} from "./product-images.util";

test("parseMaybeJson acepta objeto, string JSON y fallback", () => {
  assert.deepEqual(parseMaybeJson('["a"]', []), ["a"]);
  assert.deepEqual(parseMaybeJson(["b"], []), ["b"]);
  assert.deepEqual(parseMaybeJson("no-json", ["x"]), ["x"]);
  assert.deepEqual(parseMaybeJson(undefined, ["y"]), ["y"]);
});

test("normalizeKeptImageUrls descarta blobs y limita a 5", () => {
  assert.deepEqual(
    normalizeKeptImageUrls([
      "https://cdn.example/1.jpg",
      "blob:http://local/1",
      "",
      123,
      "https://cdn.example/2.jpg",
    ]),
    ["https://cdn.example/1.jpg", "https://cdn.example/2.jpg"],
  );
});

test("shouldUpdateProductImages solo si hay payload de imágenes", () => {
  assert.equal(shouldUpdateProductImages(undefined, 0), false);
  assert.equal(shouldUpdateProductImages([], 0), true);
  assert.equal(shouldUpdateProductImages(undefined, 1), true);
});

test("productImagesFolder usa entorno local/prod", () => {
  const previous = process.env.NODE_ENV;
  process.env.NODE_ENV = "local";
  assert.equal(productImagesFolder(1, 99), "/local/proveedores/1/productos/99");
  process.env.NODE_ENV = "production";
  assert.equal(productImagesFolder(1, 99), "/prod/proveedores/1/productos/99");
  process.env.NODE_ENV = previous;
});
