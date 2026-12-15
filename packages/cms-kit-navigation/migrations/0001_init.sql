-- MySQL 8.0.13+ / MariaDB 10.6+ compatible schema for @cms-kit/navigation

SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS `nav_groups` (
  id BIGINT NOT NULL AUTO_INCREMENT,
  `key` VARCHAR(120) NOT NULL,
  label_en text NOT NULL,
  label_bn text NOT NULL,
  sort_order INT DEFAULT 0 NOT NULL,
  site_id BIGINT DEFAULT 1 NOT NULL,
  PRIMARY KEY (`id`),
  CONSTRAINT `nav_groups_site_id_fkey` FOREIGN KEY (`site_id`) REFERENCES `cms_sites` (`id`),
  UNIQUE KEY `nav_groups_key_uq` (`key`),
  KEY `nav_groups_site_id_idx` (`site_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `nav_items` (
  id BIGINT NOT NULL AUTO_INCREMENT,
  group_id BIGINT NOT NULL,
  parent_id BIGINT,
  label_en text NOT NULL,
  label_bn text NOT NULL,
  href text NOT NULL,
  featured TINYINT(1) DEFAULT 0 NOT NULL,
  sort_order INT DEFAULT 0 NOT NULL,
  content_types JSON DEFAULT ('[]') NOT NULL,
  menu_type VARCHAR(20) DEFAULT ('page') NOT NULL,
  section_count INT DEFAULT 1 NOT NULL,
  section_content_type VARCHAR(40) DEFAULT ('richText') NOT NULL,
  section_button_type VARCHAR(20) DEFAULT ('none') NOT NULL,
  is_visible TINYINT(1) DEFAULT 1 NOT NULL,
  typography JSON,
  site_id BIGINT DEFAULT 1 NOT NULL,
  PRIMARY KEY (`id`),
  CONSTRAINT `nav_items_group_id_fkey` FOREIGN KEY (`group_id`) REFERENCES `nav_groups` (`id`) ON DELETE CASCADE,
  CONSTRAINT `nav_items_parent_id_fkey` FOREIGN KEY (`parent_id`) REFERENCES `nav_items` (`id`) ON DELETE CASCADE,
  CONSTRAINT `nav_items_site_id_fkey` FOREIGN KEY (`site_id`) REFERENCES `cms_sites` (`id`),
  KEY `nav_items_site_group_parent_sort_idx` (`site_id`, `group_id`, `parent_id`, `sort_order`),
  KEY `nav_items_site_id_idx` (`site_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
