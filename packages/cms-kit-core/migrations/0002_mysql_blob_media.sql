CREATE TABLE IF NOT EXISTS `media_blobs` (
  `media_id` BIGINT NOT NULL,
  `blob_data` LONGBLOB NOT NULL,
  `sha256` CHAR(64) NOT NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`media_id`),
  CONSTRAINT `media_blobs_media_id_fkey` FOREIGN KEY (`media_id`) REFERENCES `media_items` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
