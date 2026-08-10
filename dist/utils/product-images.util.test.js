"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const strict_1 = __importDefault(require("node:assert/strict"));
const node_test_1 = __importDefault(require("node:test"));
const product_images_util_1 = require("./product-images.util");
(0, node_test_1.default)("parseMaybeJson acepta objeto, string JSON y fallback", () => {
    strict_1.default.deepEqual((0, product_images_util_1.parseMaybeJson)('["a"]', []), ["a"]);
    strict_1.default.deepEqual((0, product_images_util_1.parseMaybeJson)(["b"], []), ["b"]);
    strict_1.default.deepEqual((0, product_images_util_1.parseMaybeJson)("no-json", ["x"]), ["x"]);
    strict_1.default.deepEqual((0, product_images_util_1.parseMaybeJson)(undefined, ["y"]), ["y"]);
});
(0, node_test_1.default)("normalizeKeptImageUrls descarta blobs y limita a 5", () => {
    strict_1.default.deepEqual((0, product_images_util_1.normalizeKeptImageUrls)([
        "https://cdn.example/1.jpg",
        "blob:http://local/1",
        "",
        123,
        "https://cdn.example/2.jpg",
    ]), ["https://cdn.example/1.jpg", "https://cdn.example/2.jpg"]);
});
(0, node_test_1.default)("shouldUpdateProductImages solo si hay payload de imágenes", () => {
    strict_1.default.equal((0, product_images_util_1.shouldUpdateProductImages)(undefined, 0), false);
    strict_1.default.equal((0, product_images_util_1.shouldUpdateProductImages)([], 0), true);
    strict_1.default.equal((0, product_images_util_1.shouldUpdateProductImages)(undefined, 1), true);
});
(0, node_test_1.default)("productImagesFolder usa entorno local/prod", () => {
    const previous = process.env.NODE_ENV;
    process.env.NODE_ENV = "local";
    strict_1.default.equal((0, product_images_util_1.productImagesFolder)(1, 99), "/local/proveedores/1/productos/99");
    process.env.NODE_ENV = "production";
    strict_1.default.equal((0, product_images_util_1.productImagesFolder)(1, 99), "/prod/proveedores/1/productos/99");
    process.env.NODE_ENV = previous;
});
//# sourceMappingURL=product-images.util.test.js.map