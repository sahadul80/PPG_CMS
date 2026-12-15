-- Add optimistic concurrency metadata to navigation rows.
ALTER TABLE `nav_items`
  ADD COLUMN `version` BIGINT NOT NULL DEFAULT 1,
  ADD COLUMN `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3);
