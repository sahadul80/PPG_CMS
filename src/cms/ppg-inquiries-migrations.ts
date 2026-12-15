import type { Migration } from '@cms-kit/core/plugin'

// Kept separate from the plugin registration so the standalone migration CLI
// can load this SQL without importing the plugin's React admin components.
export const ppgInquiriesMigrations: Migration[] = [
  {
    id: '0001_ppg_inquiries',
    sql: `
      CREATE TABLE IF NOT EXISTS ppg_inquiries (
        id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(120) NOT NULL,
        company VARCHAR(160) NOT NULL DEFAULT '',
        email VARCHAR(254) NOT NULL,
        phone VARCHAR(50) NOT NULL DEFAULT '',
        interest VARCHAR(160) NOT NULL,
        message TEXT NOT NULL,
        status VARCHAR(20) NOT NULL DEFAULT 'new',
        created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        KEY ppg_inquiries_created_at_idx (created_at)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

      CREATE TABLE IF NOT EXISTS ppg_subscribers (
        id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
        email VARCHAR(254) NOT NULL UNIQUE,
        subscribed_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        KEY ppg_subscribers_subscribed_at_idx (subscribed_at)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `,
  },
]
