-- MySQL 8.0.13+ / MariaDB 10.6+ compatible schema for @cms-kit/site-content

SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS `cms_content_field_definitions` (
  id BIGINT NOT NULL AUTO_INCREMENT,
  site_id BIGINT NOT NULL,
  component_key VARCHAR(80) NOT NULL,
  field_key VARCHAR(100) NOT NULL,
  label text NOT NULL,
  field_type VARCHAR(32) NOT NULL,
  localized TINYINT(1) DEFAULT 0 NOT NULL,
  required TINYINT(1) DEFAULT 0 NOT NULL,
  options JSON DEFAULT ('[]') NOT NULL,
  validation JSON DEFAULT ('{}') NOT NULL,
  help_text text,
  sort_order INT DEFAULT 0 NOT NULL,
  created_at DATETIME(3) DEFAULT CURRENT_TIMESTAMP(3) NOT NULL,
  updated_at DATETIME(3) DEFAULT CURRENT_TIMESTAMP(3) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `cms_content_field_site_component_key_uq` (`site_id`, `component_key`, `field_key`),
  CONSTRAINT `cms_content_field_definitions_site_id_fkey` FOREIGN KEY (`site_id`) REFERENCES `cms_sites` (`id`) ON DELETE CASCADE,
  KEY `cms_content_field_definitions_order_idx` (`site_id`, `component_key`, `sort_order`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `cms_content_items` (
  id BIGINT NOT NULL AUTO_INCREMENT,
  component VARCHAR(20) NOT NULL,
  slug VARCHAR(255) NOT NULL,
  title_en text NOT NULL,
  title_bn text DEFAULT ('') NOT NULL,
  summary_en text DEFAULT ('') NOT NULL,
  summary_bn text DEFAULT ('') NOT NULL,
  body_en text DEFAULT ('') NOT NULL,
  body_bn text DEFAULT ('') NOT NULL,
  image_src text,
  published_at date DEFAULT (CURRENT_DATE) NOT NULL,
  status VARCHAR(20) DEFAULT ('published') NOT NULL,
  attributes JSON DEFAULT ('{}') NOT NULL,
  sort_order INT DEFAULT 0 NOT NULL,
  created_at DATETIME(3) DEFAULT CURRENT_TIMESTAMP(3) NOT NULL,
  updated_at DATETIME(3) DEFAULT CURRENT_TIMESTAMP(3) NOT NULL,
  site_id BIGINT DEFAULT 1 NOT NULL,
  route_parent VARCHAR(255) DEFAULT ('/') NOT NULL,
  PRIMARY KEY (`id`),
  CONSTRAINT `cms_content_items_site_id_fkey` FOREIGN KEY (`site_id`) REFERENCES `cms_sites` (`id`),
  KEY `cms_content_items_feed_idx` (`status`, `published_at`),
  UNIQUE KEY `cms_content_items_route_slug_uq` (`site_id`, `route_parent`, `slug`),
  KEY `cms_content_items_site_feed_idx` (`site_id`, `status`, `component`, `published_at`, `sort_order`, `id`),
  KEY `cms_content_items_site_id_idx` (`site_id`),
  KEY `cms_content_items_site_parent_idx` (`site_id`, `route_parent`, `status`, `published_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `cms_content_type_definitions` (
  id BIGINT NOT NULL AUTO_INCREMENT,
  site_id BIGINT NOT NULL,
  component_key VARCHAR(80) NOT NULL,
  label text NOT NULL,
  plural_label text NOT NULL,
  description text DEFAULT ('') NOT NULL,
  collection_path text,
  detail_path_pattern text,
  fields_schema JSON DEFAULT ('[]') NOT NULL,
  capabilities JSON DEFAULT ('{}') NOT NULL,
  enabled TINYINT(1) DEFAULT 1 NOT NULL,
  sort_order INT DEFAULT 0 NOT NULL,
  created_at DATETIME(3) DEFAULT CURRENT_TIMESTAMP(3) NOT NULL,
  updated_at DATETIME(3) DEFAULT CURRENT_TIMESTAMP(3) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `cms_content_type_site_key_uq` (`site_id`, `component_key`),
  CONSTRAINT `cms_content_type_definitions_site_id_fkey` FOREIGN KEY (`site_id`) REFERENCES `cms_sites` (`id`) ON DELETE CASCADE,
  KEY `cms_content_type_definitions_enabled_idx` (`site_id`, `enabled`, `sort_order`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
