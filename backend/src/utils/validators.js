/**
 * validators.js — Input validation utilities for file uploads.
 *
 * Validates:
 *   • File extension (CSV or XLSX only)
 *   • File MIME type
 *   • File size (configurable max, default 10 MB)
 *   • Email format (RFC 5322 compliant regex)
 */

const { config } = require("../config");

const ALLOWED_EXTENSIONS = new Set([".csv", ".xlsx"]);
const ALLOWED_MIME_TYPES = new Set([
  "text/csv",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.ms-excel",
  "application/octet-stream",
]);

// RFC 5322 simplified email regex
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Validate the uploaded file's extension, MIME type, and size.
 * @param {Object} file - Multer file object
 * @returns {{ valid: boolean, error?: string }}
 */
function validateFile(file) {
  if (!file) {
    return { valid: false, error: "No file uploaded." };
  }

  // Extension check
  const filename = file.originalname || "";
  const dotIndex = filename.lastIndexOf(".");
  const ext = dotIndex >= 0 ? filename.slice(dotIndex).toLowerCase() : "";

  if (!ALLOWED_EXTENSIONS.has(ext)) {
    return {
      valid: false,
      error: `Unsupported file type '${ext}'. Only CSV and XLSX files are accepted.`,
    };
  }

  // MIME type check
  const mimeType = file.mimetype || "";
  if (!ALLOWED_MIME_TYPES.has(mimeType)) {
    return {
      valid: false,
      error: `Invalid content type '${mimeType}'. Expected CSV or XLSX.`,
    };
  }

  // Size check
  const maxBytes = config.maxFileSizeMB * 1024 * 1024;
  if (file.size > maxBytes) {
    return {
      valid: false,
      error: `File too large (${(file.size / 1024 / 1024).toFixed(1)} MB). Maximum allowed size is ${config.maxFileSizeMB} MB.`,
    };
  }

  return { valid: true };
}

/**
 * Validate email format.
 * @param {string} email
 * @returns {{ valid: boolean, error?: string }}
 */
function validateEmail(email) {
  if (!email || typeof email !== "string") {
    return { valid: false, error: "Email address is required." };
  }
  if (!EMAIL_REGEX.test(email.trim())) {
    return { valid: false, error: `Invalid email address: '${email}'` };
  }
  return { valid: true };
}

module.exports = { validateFile, validateEmail };
