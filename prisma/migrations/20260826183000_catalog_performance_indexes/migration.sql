-- Índices de performance para catálogo y lookups frecuentes.
-- Ejecutar UNA sola vez en la BD compartida (QA/Prod).

CREATE INDEX `products_catalog_list_idx` ON `products`(`categoryId`, `active`, `providerId`);
CREATE INDEX `products_active_provider_idx` ON `products`(`active`, `providerId`);
CREATE INDEX `products_sku_idx` ON `products`(`sku`);
CREATE INDEX `products_upc_idx` ON `products`(`upc`);
CREATE INDEX `favorites_user_product_idx` ON `favorites`(`userId`, `productId`);
