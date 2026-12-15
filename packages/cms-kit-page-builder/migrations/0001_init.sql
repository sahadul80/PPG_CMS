-- MySQL 8.0.13+ / MariaDB 10.6+ compatible schema for @cms-kit/page-builder

SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS `pages` (
  id BIGINT NOT NULL AUTO_INCREMENT,
  slug VARCHAR(255) NOT NULL,
  title_en text NOT NULL,
  title_bn text NOT NULL,
  subtitle_en text,
  subtitle_bn text,
  hero_image_id BIGINT,
  hero_tone VARCHAR(20),
  meta_description_en text,
  meta_description_bn text,
  render_cache JSON,
  status VARCHAR(20) DEFAULT ('published') NOT NULL,
  sort_order INT DEFAULT 0 NOT NULL,
  created_at DATETIME(3) DEFAULT CURRENT_TIMESTAMP(3) NOT NULL,
  updated_at DATETIME(3) DEFAULT CURRENT_TIMESTAMP(3) NOT NULL,
  site_id BIGINT DEFAULT 1 NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `pages_slug_key` (`slug`),
  CONSTRAINT `pages_hero_image_id_fkey` FOREIGN KEY (`hero_image_id`) REFERENCES `media_items` (`id`) ON DELETE SET NULL,
  CONSTRAINT `pages_site_id_fkey` FOREIGN KEY (`site_id`) REFERENCES `cms_sites` (`id`),
  KEY `pages_site_id_idx` (`site_id`),
  KEY `pages_sort_order_idx` (`sort_order`),
  KEY `pages_status_idx` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `site_global_state` (
  id SMALLINT NOT NULL AUTO_INCREMENT,
  value JSON NOT NULL,
  updated_at DATETIME(3) DEFAULT CURRENT_TIMESTAMP(3) NOT NULL,
  site_id BIGINT DEFAULT 1 NOT NULL,
  PRIMARY KEY (`id`),
  CONSTRAINT `site_global_state_site_id_fkey` FOREIGN KEY (`site_id`) REFERENCES `cms_sites` (`id`),
  KEY `site_global_state_site_id_idx` (`site_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `page_revisions` (
  id BIGINT NOT NULL AUTO_INCREMENT,
  page_id BIGINT NOT NULL,
  version INT NOT NULL,
  content JSON NOT NULL,
  created_by VARCHAR(254),
  created_at DATETIME(3) DEFAULT CURRENT_TIMESTAMP(3) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `page_revisions_page_id_version_key` (`page_id`, `version`),
  CONSTRAINT `page_revisions_page_id_fkey` FOREIGN KEY (`page_id`) REFERENCES `pages` (`id`) ON DELETE CASCADE,
  KEY `page_revisions_page_created_idx` (`page_id`, `created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `ui_content` (
  id BIGINT NOT NULL AUTO_INCREMENT,
  `key` VARCHAR(255) NOT NULL,
  value_en text DEFAULT ('') NOT NULL,
  value_bn text DEFAULT ('') NOT NULL,
  updated_at DATETIME(3) DEFAULT CURRENT_TIMESTAMP(3) NOT NULL,
  site_id BIGINT DEFAULT 1 NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `ui_content_key_key` (`key`),
  CONSTRAINT `ui_content_site_id_fkey` FOREIGN KEY (`site_id`) REFERENCES `cms_sites` (`id`),
  KEY `ui_content_site_id_idx` (`site_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
