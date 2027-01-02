-- Personal Health Care (PHC)
-- MySQL/MariaDB database schema for XAMPP
-- Import this file from http://localhost/phpmyadmin/

CREATE DATABASE IF NOT EXISTS `phc`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `phc`;

SET NAMES utf8mb4;
SET time_zone = '+07:00';

CREATE TABLE `users` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `full_name` VARCHAR(80) NOT NULL,
  `email` VARCHAR(254) NOT NULL,
  `password_hash` VARCHAR(255) NOT NULL,
  `phone` VARCHAR(30) NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_users_email` (`email`)
) ENGINE=InnoDB;

CREATE TABLE `family_groups` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `owner_id` BIGINT UNSIGNED NOT NULL,
  `name` VARCHAR(80) NOT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_family_groups_owner` (`owner_id`),
  CONSTRAINT `fk_family_groups_owner`
    FOREIGN KEY (`owner_id`) REFERENCES `users` (`id`)
    ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE TABLE `family_members` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `family_group_id` BIGINT UNSIGNED NOT NULL,
  `linked_user_id` BIGINT UNSIGNED NULL,
  `name` VARCHAR(80) NOT NULL,
  `relationship` ENUM('Ibu', 'Ayah', 'Pasangan', 'Anak', 'Saudara', 'Kerabat') NOT NULL,
  `birth_date` DATE NULL,
  `blood_type` ENUM('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-') NULL,
  `allergies` VARCHAR(240) NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_family_members_group` (`family_group_id`),
  KEY `idx_family_members_user` (`linked_user_id`),
  CONSTRAINT `fk_family_members_group`
    FOREIGN KEY (`family_group_id`) REFERENCES `family_groups` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_family_members_user`
    FOREIGN KEY (`linked_user_id`) REFERENCES `users` (`id`)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE TABLE `medication_schedules` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `family_group_id` BIGINT UNSIGNED NOT NULL,
  `family_member_id` BIGINT UNSIGNED NULL,
  `name` VARCHAR(80) NOT NULL,
  `dose` VARCHAR(80) NOT NULL,
  `reminder_time` TIME NOT NULL,
  `notes` VARCHAR(240) NULL,
  `is_active` BOOLEAN NOT NULL DEFAULT TRUE,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_medication_schedules_group` (`family_group_id`),
  KEY `idx_medication_schedules_member` (`family_member_id`),
  CONSTRAINT `fk_medication_schedules_group`
    FOREIGN KEY (`family_group_id`) REFERENCES `family_groups` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_medication_schedules_member`
    FOREIGN KEY (`family_member_id`) REFERENCES `family_members` (`id`)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE TABLE `medication_logs` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `schedule_id` BIGINT UNSIGNED NOT NULL,
  `scheduled_at` DATETIME NOT NULL,
  `taken_at` DATETIME NULL,
  `status` ENUM('scheduled', 'taken', 'missed', 'skipped') NOT NULL DEFAULT 'scheduled',
  `notes` VARCHAR(240) NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_medication_logs_schedule_time` (`schedule_id`, `scheduled_at`),
  KEY `idx_medication_logs_status` (`status`),
  CONSTRAINT `fk_medication_logs_schedule`
    FOREIGN KEY (`schedule_id`) REFERENCES `medication_schedules` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE TABLE `medical_documents` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `family_group_id` BIGINT UNSIGNED NOT NULL,
  `family_member_id` BIGINT UNSIGNED NULL,
  `document_type` ENUM('Resep obat', 'Hasil pemeriksaan', 'Dokumen medis lainnya') NOT NULL,
  `file_name` VARCHAR(255) NOT NULL,
  `file_path` VARCHAR(500) NOT NULL,
  `mime_type` VARCHAR(100) NOT NULL,
  `file_size` INT UNSIGNED NOT NULL,
  `notes` VARCHAR(240) NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_medical_documents_group` (`family_group_id`),
  KEY `idx_medical_documents_member` (`family_member_id`),
  CONSTRAINT `fk_medical_documents_group`
    FOREIGN KEY (`family_group_id`) REFERENCES `family_groups` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_medical_documents_member`
    FOREIGN KEY (`family_member_id`) REFERENCES `family_members` (`id`)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE TABLE `immunizations` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `family_member_id` BIGINT UNSIGNED NOT NULL,
  `vaccine_code` VARCHAR(30) NOT NULL,
  `vaccine_name` VARCHAR(100) NOT NULL,
  `scheduled_date` DATE NOT NULL,
  `completed_at` DATETIME NULL,
  `notes` VARCHAR(240) NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_immunizations_member_date` (`family_member_id`, `scheduled_date`),
  CONSTRAINT `fk_immunizations_member`
    FOREIGN KEY (`family_member_id`) REFERENCES `family_members` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE TABLE `emergency_qr_profiles` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `family_member_id` BIGINT UNSIGNED NULL,
  `family_group_id` BIGINT UNSIGNED NOT NULL,
  `full_name` VARCHAR(80) NOT NULL,
  `blood_type` ENUM('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-') NULL,
  `emergency_contact` VARCHAR(30) NULL,
  `allergies` VARCHAR(240) NULL,
  `consent_acknowledged` BOOLEAN NOT NULL DEFAULT FALSE,
  `qr_token` CHAR(64) NOT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_emergency_qr_profiles_token` (`qr_token`),
  KEY `idx_emergency_qr_profiles_member` (`family_member_id`),
  CONSTRAINT `fk_emergency_qr_profiles_member`
    FOREIGN KEY (`family_member_id`) REFERENCES `family_members` (`id`)
    ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_emergency_qr_profiles_group`
    FOREIGN KEY (`family_group_id`) REFERENCES `family_groups` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE TABLE `consultation_requests` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `family_group_id` BIGINT UNSIGNED NOT NULL,
  `family_member_id` BIGINT UNSIGNED NULL,
  `requester_name` VARCHAR(80) NOT NULL,
  `specialty` ENUM('umum', 'anak', 'jantung', 'kulit', 'mata', 'gizi', 'jiwa') NOT NULL,
  `complaint` VARCHAR(500) NOT NULL,
  `method` ENUM('chat', 'video', 'voice') NOT NULL,
  `status` ENUM('pending', 'accepted', 'completed', 'cancelled') NOT NULL DEFAULT 'pending',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_consultation_requests_group_status` (`family_group_id`, `status`),
  KEY `idx_consultation_requests_member` (`family_member_id`),
  CONSTRAINT `fk_consultation_requests_group`
    FOREIGN KEY (`family_group_id`) REFERENCES `family_groups` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_consultation_requests_member`
    FOREIGN KEY (`family_member_id`) REFERENCES `family_members` (`id`)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE TABLE `medicines` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(120) NOT NULL,
  `category` VARCHAR(80) NOT NULL,
  `description` TEXT NULL,
  `usage_reference` TEXT NULL,
  `is_active` BOOLEAN NOT NULL DEFAULT TRUE,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_medicines_category` (`category`)
) ENGINE=InnoDB;

CREATE TABLE `pharmacies` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(120) NOT NULL,
  `type` ENUM('Apotek Umum', 'Apotek Klinik', 'Apotek 24 Jam') NOT NULL,
  `city` VARCHAR(80) NOT NULL,
  `district` VARCHAR(80) NULL,
  `address` VARCHAR(255) NOT NULL,
  `phone` VARCHAR(30) NULL,
  `latitude` DECIMAL(10,7) NULL,
  `longitude` DECIMAL(10,7) NULL,
  `is_active` BOOLEAN NOT NULL DEFAULT TRUE,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_pharmacies_location` (`city`, `district`)
) ENGINE=InnoDB;

CREATE TABLE `pharmacy_stock` (
  `pharmacy_id` BIGINT UNSIGNED NOT NULL,
  `medicine_id` BIGINT UNSIGNED NOT NULL,
  `quantity` INT UNSIGNED NOT NULL DEFAULT 0,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`pharmacy_id`, `medicine_id`),
  CONSTRAINT `fk_pharmacy_stock_pharmacy`
    FOREIGN KEY (`pharmacy_id`) REFERENCES `pharmacies` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_pharmacy_stock_medicine`
    FOREIGN KEY (`medicine_id`) REFERENCES `medicines` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE TABLE `subscription_plans` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(80) NOT NULL,
  `price_monthly` DECIMAL(12,2) UNSIGNED NOT NULL,
  `max_family_members` SMALLINT UNSIGNED NOT NULL,
  `description` TEXT NULL,
  `is_active` BOOLEAN NOT NULL DEFAULT TRUE,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB;

CREATE TABLE `family_subscriptions` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `family_group_id` BIGINT UNSIGNED NOT NULL,
  `plan_id` BIGINT UNSIGNED NOT NULL,
  `status` ENUM('active', 'expired', 'cancelled') NOT NULL DEFAULT 'active',
  `started_at` DATE NOT NULL,
  `ends_at` DATE NOT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_family_subscriptions_group_status` (`family_group_id`, `status`),
  CONSTRAINT `fk_family_subscriptions_group`
    FOREIGN KEY (`family_group_id`) REFERENCES `family_groups` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_family_subscriptions_plan`
    FOREIGN KEY (`plan_id`) REFERENCES `subscription_plans` (`id`)
    ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE TABLE `payments` (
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

CREATE TABLE `articles` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `title` VARCHAR(160) NOT NULL,
  `category` VARCHAR(80) NOT NULL,
  `summary` VARCHAR(500) NOT NULL,
  `content` TEXT NOT NULL,
  `is_published` BOOLEAN NOT NULL DEFAULT FALSE,
  `published_at` DATETIME NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_articles_category_published` (`category`, `is_published`)
) ENGINE=InnoDB;

INSERT INTO `subscription_plans`
  (`name`, `price_monthly`, `max_family_members`, `description`)
VALUES
  ('Keluarga', 29000.00, 6, 'Profil keluarga, jadwal obat, Emergency QR, imunisasi, konsultasi, dan riwayat medis.');
