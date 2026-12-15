-- MySQL 8.0.13+ / MariaDB 10.6+ compatible schema for @cms-kit/recruitment

SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS `job_applications` (
  id BIGINT NOT NULL AUTO_INCREMENT,
  job_id BIGINT NOT NULL,
  name text NOT NULL,
  email VARCHAR(254) NOT NULL,
  phone text,
  cover_letter text,
  resume_url text,
  status VARCHAR(20) DEFAULT ('new') NOT NULL,
  created_at DATETIME(3) DEFAULT CURRENT_TIMESTAMP(3) NOT NULL,
  custom_fields JSON DEFAULT ('{}') NOT NULL,
  status_changed_at DATETIME(3) DEFAULT CURRENT_TIMESTAMP(3) NOT NULL,
  site_id BIGINT DEFAULT 1 NOT NULL,
  PRIMARY KEY (`id`),
  CONSTRAINT `job_applications_job_id_fkey` FOREIGN KEY (`job_id`) REFERENCES `cms_content_items` (`id`) ON DELETE CASCADE,
  CONSTRAINT `job_applications_site_id_fkey` FOREIGN KEY (`site_id`) REFERENCES `cms_sites` (`id`),
  KEY `job_applications_created_idx` (`created_at`),
  KEY `job_applications_job_idx` (`job_id`, `created_at`),
  KEY `job_applications_site_id_idx` (`site_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `job_vacancy_interviews` (
  id BIGINT NOT NULL AUTO_INCREMENT,
  job_id BIGINT NOT NULL,
  starts_at DATETIME(3) NOT NULL,
  ends_at DATETIME(3) NOT NULL,
  minutes_per_applicant INT NOT NULL,
  status VARCHAR(20) DEFAULT ('scheduled') NOT NULL,
  revision INT DEFAULT 1 NOT NULL,
  closed_at DATETIME(3),
  created_at DATETIME(3) DEFAULT CURRENT_TIMESTAMP(3) NOT NULL,
  updated_at DATETIME(3) DEFAULT CURRENT_TIMESTAMP(3) NOT NULL,
  site_id BIGINT DEFAULT 1 NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `job_vacancy_interviews_job_id_key` (`job_id`),
  CONSTRAINT `job_vacancy_interviews_job_id_fkey` FOREIGN KEY (`job_id`) REFERENCES `cms_content_items` (`id`) ON DELETE CASCADE,
  CONSTRAINT `job_vacancy_interviews_site_id_fkey` FOREIGN KEY (`site_id`) REFERENCES `cms_sites` (`id`),
  KEY `job_vacancy_interviews_site_id_idx` (`site_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `job_application_interviews` (
  id BIGINT NOT NULL AUTO_INCREMENT,
  interview_id BIGINT NOT NULL,
  application_id BIGINT NOT NULL,
  starts_at DATETIME(3) NOT NULL,
  ends_at DATETIME(3) NOT NULL,
  created_at DATETIME(3) DEFAULT CURRENT_TIMESTAMP(3) NOT NULL,
  site_id BIGINT DEFAULT 1 NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `job_application_interviews_application_id_key` (`application_id`),
  CONSTRAINT `job_application_interviews_application_id_fkey` FOREIGN KEY (`application_id`) REFERENCES `job_applications` (`id`) ON DELETE CASCADE,
  CONSTRAINT `job_application_interviews_interview_id_fkey` FOREIGN KEY (`interview_id`) REFERENCES `job_vacancy_interviews` (`id`) ON DELETE CASCADE,
  CONSTRAINT `job_application_interviews_site_id_fkey` FOREIGN KEY (`site_id`) REFERENCES `cms_sites` (`id`),
  KEY `job_application_interviews_schedule_idx` (`interview_id`, `starts_at`),
  KEY `job_application_interviews_site_id_idx` (`site_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `job_email_outbox` (
  id BIGINT NOT NULL AUTO_INCREMENT,
  event_key VARCHAR(240) NOT NULL,
  application_id BIGINT,
  recipient_email VARCHAR(254) NOT NULL,
  subject text NOT NULL,
  text_body text NOT NULL,
  html_body text NOT NULL,
  status VARCHAR(20) DEFAULT ('pending') NOT NULL,
  attempts INT DEFAULT 0 NOT NULL,
  next_attempt_at DATETIME(3) DEFAULT CURRENT_TIMESTAMP(3) NOT NULL,
  last_error text,
  provider_message_id text,
  created_at DATETIME(3) DEFAULT CURRENT_TIMESTAMP(3) NOT NULL,
  updated_at DATETIME(3) DEFAULT CURRENT_TIMESTAMP(3) NOT NULL,
  sent_at DATETIME(3),
  site_id BIGINT DEFAULT 1 NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `job_email_outbox_event_key_key` (`event_key`),
  CONSTRAINT `job_email_outbox_application_id_fkey` FOREIGN KEY (`application_id`) REFERENCES `job_applications` (`id`) ON DELETE SET NULL,
  CONSTRAINT `job_email_outbox_site_id_fkey` FOREIGN KEY (`site_id`) REFERENCES `cms_sites` (`id`),
  KEY `job_email_outbox_delivery_idx` (`status`, `next_attempt_at`, `created_at`),
  KEY `job_email_outbox_site_id_idx` (`site_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `job_public_rate_limits` (
  rate_key VARCHAR(100) NOT NULL,
  window_started_at DATETIME(3) DEFAULT CURRENT_TIMESTAMP(3) NOT NULL,
  attempts INT DEFAULT 0 NOT NULL,
  PRIMARY KEY (`rate_key`),
  KEY `job_public_rate_limits_window_idx` (`window_started_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `job_resume_uploads` (
  token_hash CHAR(64) NOT NULL,
  media_id BIGINT NOT NULL,
  expires_at DATETIME(3) NOT NULL,
  consumed_at DATETIME(3),
  created_at DATETIME(3) DEFAULT CURRENT_TIMESTAMP(3) NOT NULL,
  site_id BIGINT DEFAULT 1 NOT NULL,
  PRIMARY KEY (`token_hash`),
  CONSTRAINT `job_resume_uploads_media_id_fkey` FOREIGN KEY (`media_id`) REFERENCES `media_items` (`id`) ON DELETE CASCADE,
  CONSTRAINT `job_resume_uploads_site_id_fkey` FOREIGN KEY (`site_id`) REFERENCES `cms_sites` (`id`),
  KEY `job_resume_uploads_expiry_idx` (`expires_at`),
  KEY `job_resume_uploads_site_id_idx` (`site_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
