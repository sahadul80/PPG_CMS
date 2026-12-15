-- MySQL 8.0.13+ / MariaDB 10.6+ compatible schema for @cms-kit/settings

SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS `cms_data_pipelines` (
  id BIGINT NOT NULL AUTO_INCREMENT,
  site_id BIGINT NOT NULL,
  domain_key VARCHAR(100) NOT NULL,
  source_table VARCHAR(63) NOT NULL,
  primary_key_column VARCHAR(63) DEFAULT ('id') NOT NULL,
  read_enabled TINYINT(1) DEFAULT 1 NOT NULL,
  write_enabled TINYINT(1) DEFAULT 1 NOT NULL,
  read_strategy VARCHAR(32) DEFAULT ('relational') NOT NULL,
  write_strategy VARCHAR(32) DEFAULT ('relational') NOT NULL,
  fallback_strategy VARCHAR(32) DEFAULT ('none') NOT NULL,
  field_mapping JSON DEFAULT ('{}') NOT NULL,
  validation_rules JSON DEFAULT ('{}') NOT NULL,
  pipeline_options JSON DEFAULT ('{}') NOT NULL,
  enabled TINYINT(1) DEFAULT 1 NOT NULL,
  created_at DATETIME(3) DEFAULT CURRENT_TIMESTAMP(3) NOT NULL,
  updated_at DATETIME(3) DEFAULT CURRENT_TIMESTAMP(3) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `cms_data_pipeline_site_domain_uq` (`site_id`, `domain_key`),
  CONSTRAINT `cms_data_pipelines_site_id_fkey` FOREIGN KEY (`site_id`) REFERENCES `cms_sites` (`id`) ON DELETE CASCADE,
  KEY `cms_data_pipelines_enabled_idx` (`site_id`, `enabled`, `domain_key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `cms_site_config` (
  id BIGINT NOT NULL AUTO_INCREMENT,
  site_id BIGINT NOT NULL,
  config_key VARCHAR(160) NOT NULL,
  config_value JSON NOT NULL,
  is_secret TINYINT(1) DEFAULT 0 NOT NULL,
  updated_by VARCHAR(254),
  created_at DATETIME(3) DEFAULT CURRENT_TIMESTAMP(3) NOT NULL,
  updated_at DATETIME(3) DEFAULT CURRENT_TIMESTAMP(3) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `cms_site_config_site_key_uq` (`site_id`, `config_key`),
  CONSTRAINT `cms_site_config_site_id_fkey` FOREIGN KEY (`site_id`) REFERENCES `cms_sites` (`id`) ON DELETE CASCADE,
  KEY `cms_site_config_site_idx` (`site_id`, `config_key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
