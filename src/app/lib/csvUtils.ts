import "server-only";
import nodemailer from "nodemailer";
import { sql } from "drizzle-orm";
import { db } from "@cms-kit/core/server/db";

function database() {
  if (!db) throw new Error("The newsletter service is not configured. Set DATABASE_URL.");
  return db;
}

export async function addSubscriber(email: string) {
  const normalized = email.trim().toLowerCase();
  if (normalized.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(normalized)) {
    throw new Error("A valid email address is required");
  }

  const existing = await database().execute(sql`SELECT email FROM ppg_subscribers WHERE email = ${normalized} LIMIT 1`);
  if (existing.rows.length) throw new Error("Email is already registered");
  await database().execute(sql`INSERT INTO ppg_subscribers (email) VALUES (${normalized})`);

  // The subscription is stored even when optional confirmation email is unavailable.
  if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASSWORD) {
    try {
      const transport = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT || 587),
        secure: process.env.SMTP_SECURE === "true",
        auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD },
      });
      try {
        await transport.sendMail({
          from: process.env.SMTP_FROM || process.env.SMTP_USER,
          to: normalized,
          subject: "People Pulse Global updates",
          text: "Thank you for subscribing to People Pulse Global updates.",
        });
      } finally {
        transport.close();
      }
    } catch (error) {
      console.warn("Subscriber confirmation email could not be sent:", error);
    }
  }
  return { email: normalized };
}

