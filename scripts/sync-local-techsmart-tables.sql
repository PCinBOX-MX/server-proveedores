-- Tablas TechSmart para desarrollo local (pcinbox_db).
-- Seguro de re-ejecutar: solo crea si no existen.

CREATE TABLE IF NOT EXISTS `techsmart_orders` (
  `idTechsmartOrder` BIGINT NOT NULL AUTO_INCREMENT,
  `idOrder` BIGINT NOT NULL,
  `numOrdenCompra` VARCHAR(50) NULL,
  `folioPedido` VARCHAR(100) NULL,
  `xmlPedido` LONGTEXT NULL,
  `guiaPedido` VARCHAR(255) NULL,
  `nombrePaqueteria` VARCHAR(100) NULL,
  `folioFactura` VARCHAR(100) NULL,
  `fechaFactura` VARCHAR(50) NULL,
  `plazoFactura` VARCHAR(50) NULL,
  `status` ENUM('pending', 'sent', 'guide_linked', 'invoiced', 'failed') NOT NULL DEFAULT 'pending',
  `wsError` TEXT NULL,
  `createdAt` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
  `updatedAt` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0) ON UPDATE CURRENT_TIMESTAMP(0),
  UNIQUE INDEX `techsmart_orders_idOrder_key`(`idOrder`),
  INDEX `fk_techsmart_orders_idOrder_idx`(`idOrder`),
  PRIMARY KEY (`idTechsmartOrder`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `techsmart_guides` (
  `idTechsmartGuide` BIGINT NOT NULL AUTO_INCREMENT,
  `idTechsmartOrder` BIGINT NOT NULL,
  `idOrder` BIGINT NOT NULL,
  `idSale` BIGINT NOT NULL,
  `idProduct` BIGINT NOT NULL,
  `unitIndex` INT NOT NULL DEFAULT 1,
  `productName` VARCHAR(150) NOT NULL,
  `requiresOwnGuide` TINYINT NOT NULL DEFAULT 0,
  `techsmartReference` VARCHAR(100) NULL,
  `internalGuideNumber` VARCHAR(50) NOT NULL,
  `guiaPedido` VARCHAR(255) NULL,
  `nombrePaqueteria` VARCHAR(100) NULL,
  `status` ENUM('pending', 'linked', 'failed') NOT NULL DEFAULT 'pending',
  `wsError` TEXT NULL,
  `linkedAt` DATETIME(0) NULL,
  `createdAt` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
  `updatedAt` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0) ON UPDATE CURRENT_TIMESTAMP(0),
  UNIQUE INDEX `uk_techsmart_guides_sale_unit`(`idSale`, `unitIndex`),
  INDEX `fk_techsmart_guides_idTechsmartOrder_idx`(`idTechsmartOrder`),
  INDEX `fk_techsmart_guides_idOrder_idx`(`idOrder`),
  INDEX `fk_techsmart_guides_idSale_idx`(`idSale`),
  PRIMARY KEY (`idTechsmartGuide`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
