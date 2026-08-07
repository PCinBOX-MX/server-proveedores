INSERT INTO `categories` (`name`)
SELECT 'SOFTWARE'
WHERE NOT EXISTS (
  SELECT 1 FROM `categories` WHERE UPPER(TRIM(`name`)) = 'SOFTWARE'
);

ALTER TABLE `products`
  ADD COLUMN `licenseType` VARCHAR(20) NULL AFTER `isPC`;

CREATE INDEX `products_software_license_idx`
  ON `products`(`categoryId`, `providerId`, `licenseType`, `active`);
