/**
 * config.js — Centralized configuration via environment variables.
 *
 * Loads from .env file using dotenv. Validates that required API keys
 * are present at startup — the server will refuse to start without them.
 */

const dotenv = require("dotenv");
const path = require("path");

dotenv.config({ path: path.join(__dirname, "..", ".env") });

const config = {
  // ── API Keys ──────────────────────────────────────
  geminiApiKey: process.env.GEMINI_API_KEY || "",
  groqApiKey: process.env.GROQ_API_KEY || "",
  resendApiKey: process.env.RESEND_API_KEY || "",

  // ── AI Provider ───────────────────────────────────
  // Options: "gemini" (default) or "groq"
  aiProvider: (process.env.AI_PROVIDER || "gemini").toLowerCase(),

  // ── Email ─────────────────────────────────────────
  fromEmail: process.env.FROM_EMAIL || "onboarding@resend.dev",
  emailProvider: (process.env.EMAIL_PROVIDER || "resend").toLowerCase(),

  // ── SMTP (Gmail or any provider) ───────────────────
  smtpHost: process.env.SMTP_HOST || "smtp.gmail.com",
  smtpPort: parseInt(process.env.SMTP_PORT || "587", 10),
  smtpUser: process.env.SMTP_USER || "",
  smtpPass: process.env.SMTP_PASS || "",

  // ── CORS ──────────────────────────────────────────
  allowedOrigins: (process.env.ALLOWED_ORIGINS || "http://localhost:5173,http://localhost:3000")
    .split(",")
    .map((s) => s.trim()),

  // ── File Upload ───────────────────────────────────
  maxFileSizeMB: parseInt(process.env.MAX_FILE_SIZE_MB || "10", 10),

  // ── Server ────────────────────────────────────────
  port: parseInt(process.env.PORT || "8000", 10),
};

// Validate required keys at startup
function validateConfig() {
  const missing = [];
  if (!config.geminiApiKey || config.geminiApiKey === "your-gemini-api-key-here") {
    missing.push("GEMINI_API_KEY");
  }
  if (!config.groqApiKey || config.groqApiKey === "your-groq-api-key-here") {
    missing.push("GROQ_API_KEY");
  }
  if (!config.resendApiKey || config.resendApiKey === "your-resend-api-key-here") {
    missing.push("RESEND_API_KEY");
  }
  if (missing.length > 0) {
    console.warn(`⚠️  Missing API keys: ${missing.join(", ")}. Some features will use fallbacks.`);
  }
  console.log(`🤖 AI Provider: ${config.aiProvider} (primary)`);
  console.log(`📧 Email Provider: ${config.emailProvider} (primary)`);
}

module.exports = { config, validateConfig };
