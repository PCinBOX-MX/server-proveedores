-- AlterTable
ALTER TABLE `sales` ADD COLUMN `techsmartReference` VARCHAR(100) NULL;

-- AlterTable
ALTER TABLE `techsmart_orders` ADD COLUMN `numOrdenCompra` VARCHAR(50) NULL;

-- CreateTable
CREATE TABLE `payment_webhook_events` (
    `idWebhookEvent` BIGINT NOT NULL AUTO_INCREMENT,
    `gateway` VARCHAR(32) NOT NULL,
    `eventId` VARCHAR(255) NOT NULL,
    `orderId` BIGINT NULL,
    `processedAt` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    INDEX `idx_payment_webhook_order`(`orderId`),
    UNIQUE INDEX `uk_payment_webhook_gateway_event`(`gateway`, `eventId`),
    PRIMARY KEY (`idWebhookEvent`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `techsmart_guides` (
    `idTechsmartGuide` BIGINT NOT NULL AUTO_INCREMENT,
    `idTechsmartOrder` BIGINT NOT NULL,
    `idOrder` BIGINT NOT NULL,
    `idSale` BIGINT NOT NULL,
    `idProduct` BIGINT NOT NULL,
    `unitIndex` INTEGER NOT NULL DEFAULT 1,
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
    `updatedAt` DATETIME(0) NOT NULL,

    INDEX `fk_techsmart_guides_idTechsmartOrder_idx`(`idTechsmartOrder`),
    INDEX `fk_techsmart_guides_idOrder_idx`(`idOrder`),
    INDEX `fk_techsmart_guides_idSale_idx`(`idSale`),
    UNIQUE INDEX `uk_techsmart_guides_sale_unit`(`idSale`, `unitIndex`),
    PRIMARY KEY (`idTechsmartGuide`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE INDEX `idx_order_active_idOrder` ON `order`(`active`, `idOrder`);

-- AddForeignKey
ALTER TABLE `techsmart_guides` ADD CONSTRAINT `fk_techsmart_guides_idTechsmartOrder` FOREIGN KEY (`idTechsmartOrder`) REFERENCES `techsmart_orders`(`idTechsmartOrder`) ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `techsmart_guides` ADD CONSTRAINT `fk_techsmart_guides_idSale` FOREIGN KEY (`idSale`) REFERENCES `sales`(`idSale`) ON DELETE NO ACTION ON UPDATE NO ACTION;
