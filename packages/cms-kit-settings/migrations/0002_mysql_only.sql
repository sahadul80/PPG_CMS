-- The CMS is MySQL-backed. Do not configure a Drive or snapshot recovery path.
ALTER TABLE `cms_data_pipelines`
  MODIFY COLUMN `fallback_strategy` VARCHAR(32) NOT NULL DEFAULT 'none';

UPDATE `cms_data_pipelines`
SET `fallback_strategy` = 'none'
WHERE `fallback_strategy` <> 'none';
