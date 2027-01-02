USE `phc`;

CREATE TABLE IF NOT EXISTS `payments` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `family_group_id` BIGINT UNSIGNED NOT NULL,
  `plan_id` BIGINT UNSIGNED NOT NULL,
  `reference` VARCHAR(40) NOT NULL,
  `amount` DECIMAL(12,2) UNSIGNED NOT NULL,
  `method` ENUM('BCA', 'Mandiri', 'BNI', 'BRI', 'QRIS') NOT NULL,
  `status` ENUM('pending', 'verified', 'failed', 'expired') NOT NULL DEFAULT 'pending',
  `instructions` TEXT NOT NULL,
  `proof_path` VARCHAR(500) NULL,
  `verified_at` DATETIME NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_payments_reference` (`reference`),
  KEY `idx_payments_family_status` (`family_group_id`, `status`),
  CONSTRAINT `fk_payments_family_group`
    FOREIGN KEY (`family_group_id`) REFERENCES `family_groups` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_payments_plan`
    FOREIGN KEY (`plan_id`) REFERENCES `subscription_plans` (`id`)
    ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB;
