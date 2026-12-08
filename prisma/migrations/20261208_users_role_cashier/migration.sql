-- Nuevo rol "cashier" (clientes creados desde pcinbox_admin).
-- Incluye "support" (ya existente en la DB compartida con pcinbox-server) para no perderlo.
ALTER TABLE `users`
  MODIFY COLUMN `role` ENUM('customer', 'provider', 'admin', 'support', 'cashier') NOT NULL DEFAULT 'customer';
