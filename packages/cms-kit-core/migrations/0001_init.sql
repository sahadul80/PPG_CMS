-- MySQL 8.0.13+ / MariaDB 10.6+ compatible schema for @cms-kit/core

SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS `admin_audit_log` (
  id BIGINT NOT NULL AUTO_INCREMENT,
  actor_email VARCHAR(254) NOT NULL,
  action VARCHAR(80) NOT NULL,
  entity VARCHAR(120),
  entity_id VARCHAR(255),
  metadata JSON,
  ip_address VARCHAR(64),
  user_agent text,
  created_at DATETIME(3) DEFAULT CURRENT_TIMESTAMP(3) NOT NULL,
  PRIMARY KEY (`id`),
  KEY `admin_audit_log_actor_created_idx` (`actor_email`, `created_at`),
  KEY `admin_audit_log_created_idx` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `admin_login_attempts` (
  `key` VARCHAR(255) NOT NULL,
  attempts INT DEFAULT 0 NOT NULL,
  first_attempt_at DATETIME(3) DEFAULT CURRENT_TIMESTAMP(3) NOT NULL,
  locked_until DATETIME(3),
  updated_at DATETIME(3) DEFAULT CURRENT_TIMESTAMP(3) NOT NULL,
  PRIMARY KEY (`key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `cms_sites` (
  id BIGINT NOT NULL AUTO_INCREMENT,
  site_key VARCHAR(120) NOT NULL,
  name text DEFAULT ('') NOT NULL,
  primary_domain VARCHAR(255),
  base_url text,
  default_locale VARCHAR(16) DEFAULT ('en') NOT NULL,
  supported_locales JSON DEFAULT ('["en"]') NOT NULL,
  identity JSON DEFAULT ('{}') NOT NULL,
  settings JSON DEFAULT ('{}') NOT NULL,
  status VARCHAR(20) DEFAULT ('active') NOT NULL,
  created_at DATETIME(3) DEFAULT CURRENT_TIMESTAMP(3) NOT NULL,
  updated_at DATETIME(3) DEFAULT CURRENT_TIMESTAMP(3) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `cms_sites_site_key_key` (`site_key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO `cms_sites` (id, site_key, name, default_locale, supported_locales, identity, settings, status)
VALUES (1, 'default', 'Website', 'en', JSON_ARRAY('en'), JSON_OBJECT(), JSON_OBJECT(), 'active');

CREATE TABLE IF NOT EXISTS `cms_users` (
  id INT NOT NULL AUTO_INCREMENT,
  email VARCHAR(254) NOT NULL,
  password_hash text NOT NULL,
  role VARCHAR(20) DEFAULT ('editor') NOT NULL,
  status VARCHAR(20) DEFAULT ('active') NOT NULL,
  created_by VARCHAR(254),
  last_login_at DATETIME(3),
  created_at DATETIME(3) DEFAULT CURRENT_TIMESTAMP(3) NOT NULL,
  updated_at DATETIME(3) DEFAULT CURRENT_TIMESTAMP(3) NOT NULL,
  session_version INT DEFAULT 1 NOT NULL,
  site_id BIGINT DEFAULT 1 NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `cms_users_email_key` (`email`),
  CONSTRAINT `cms_users_site_id_fkey` FOREIGN KEY (`site_id`) REFERENCES `cms_sites` (`id`),
  KEY `cms_users_site_id_idx` (`site_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `media_items` (
  id BIGINT NOT NULL AUTO_INCREMENT,
  src text NOT NULL,
  alt_en text DEFAULT ('') NOT NULL,
  alt_bn text DEFAULT ('') NOT NULL,
  caption_en text,
  caption_bn text,
  kind VARCHAR(20) DEFAULT ('image') NOT NULL,
  hover_src text,
  created_at DATETIME(3) DEFAULT CURRENT_TIMESTAMP(3) NOT NULL,
  updated_at DATETIME(3) DEFAULT CURRENT_TIMESTAMP(3) NOT NULL,
  storage_key VARCHAR(700),
  content_type VARCHAR(120),
  size_bytes BIGINT,
  is_public TINYINT(1) DEFAULT 0 NOT NULL,
  status VARCHAR(20) DEFAULT ('ready') NOT NULL,
  uploaded_by VARCHAR(254),
  storage_bucket VARCHAR(64) DEFAULT ('uploads') NOT NULL,
  site_id BIGINT DEFAULT 1 NOT NULL,
  PRIMARY KEY (`id`),
  CONSTRAINT `media_items_site_id_fkey` FOREIGN KEY (`site_id`) REFERENCES `cms_sites` (`id`),
  KEY `media_items_site_id_idx` (`site_id`),
  KEY `media_items_storage_bucket_key_idx` (`storage_bucket`, `storage_key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `public_api_rate_limits` (
  scope VARCHAR(60) NOT NULL,
  subject_hash CHAR(64) NOT NULL,
  window_started_at DATETIME(3) DEFAULT CURRENT_TIMESTAMP(3) NOT NULL,
  attempts INT DEFAULT 0 NOT NULL,
  updated_at DATETIME(3) DEFAULT CURRENT_TIMESTAMP(3) NOT NULL,
  PRIMARY KEY (`scope`, `subject_hash`),
  KEY `public_api_rate_limits_updated_idx` (`updated_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `site_settings` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `key` VARCHAR(100) NOT NULL,
  value JSON NOT NULL,
  updated_at DATETIME(3) DEFAULT CURRENT_TIMESTAMP(3) NOT NULL,
  site_id BIGINT DEFAULT 1 NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `site_settings_key_unique` (`key`),
  CONSTRAINT `site_settings_site_id_fkey` FOREIGN KEY (`site_id`) REFERENCES `cms_sites` (`id`),
  KEY `site_settings_site_id_idx` (`site_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
