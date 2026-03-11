/**
 * upload.js — Upload endpoint router.
 *
 * Handles POST /api/upload:
 *   1. Validates the uploaded file (type, size)
 *   2. Validates the email address
 *   3. Parses the file to extract sales metrics
 *   4. Generates an AI summary via Gemini
 *   5. Sends the summary to the provided email
 *   6. Returns structured JSON with metrics + summary
 */

const express = require("express");
const multer = require("multer");
const { config } = require("../config");
const { validateFile, validateEmail } = require("../utils/validators");
const { parseSalesFile } = require("../services/parser");
const { generateSummary } = require("../services/aiEngine");
const { sendSummaryEmail } = require("../services/emailService");

const router = express.Router();

// Multer config — store file in memory buffer
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: config.maxFileSizeMB * 1024 * 1024 },
});

/**
 * @swagger
 * /api/upload:
 *   post:
 *     summary: Upload sales file and get AI-powered insights
 *     description: |
 *       Upload a CSV or XLSX sales file along with an email address.
 *       The system parses the file, extracts key sales metrics, generates
 *       an AI-powered executive summary using Google Gemini, and optionally
 *       sends the report to the provided email.
 *     tags: [Upload]
 *     consumes:
 *       - multipart/form-data
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required:
 *               - file
 *               - email
 *             properties:
 *               file:
 *                 type: string
 *                 format: binary
 *                 description: Sales data file (CSV or XLSX, max 10 MB)
 *               email:
 *                 type: string
 *                 format: email
 *                 description: Email address to send the summary report to
 *     responses:
 *       200:
 *         description: Sales data processed successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 message:
 *                   type: string
 *                 metrics:
 *                   type: object
 *                   properties:
 *                     total_revenue:
 *                       type: number
 *                     total_orders:
 *                       type: integer
 *                     avg_order_value:
 *                       type: number
 *                     top_selling_category:
 *                       type: string
 *                     categories:
 *                       type: array
 *                       items:
 *                         type: object
 *                     regions:
 *                       type: array
 *                       items:
 *                         type: object
 *                     cancellations:
 *                       type: object
 *                     date_range:
 *                       type: string
 *                     total_rows:
 *                       type: integer
 *                     columns_found:
 *                       type: array
 *                       items:
 *                         type: string
 *                 ai_summary:
 *                   type: string
 *                 email_sent:
 *                   type: boolean
 *                 email_recipient:
 *                   type: string
 *       422:
 *         description: Validation error (bad file type, invalid email, etc.)
 *       413:
 *         description: File too large
 *       429:
 *         description: Rate limit exceeded
 *       500:
 *         description: Internal server error
 */
router.post("/upload", upload.single("file"), async (req, res) => {
  try {
    // ── Step 1: Validate file ────────────────────
    const fileValidation = validateFile(req.file);
    if (!fileValidation.valid) {
      return res.status(422).json({
        success: false,
        detail: fileValidation.error,
        error_code: "INVALID_FILE",
      });
    }

    // ── Step 2: Validate email ───────────────────
    const email = req.body.email;
    const emailValidation = validateEmail(email);
    if (!emailValidation.valid) {
      return res.status(422).json({
        success: false,
        detail: emailValidation.error,
        error_code: "INVALID_EMAIL",
      });
    }

    // ── Step 3: Parse file ───────────────────────
    let metrics;
    try {
      metrics = parseSalesFile(req.file.buffer, req.file.originalname);
    } catch (parseErr) {
      const status = parseErr.status || 500;
      return res.status(status).json({
        success: false,
        detail: parseErr.message || "Failed to process file.",
        error_code: "PARSE_ERROR",
      });
    }

    // ── Step 4: Generate AI summary ──────────────
    const { summary: aiSummary, provider: aiProvider } = await generateSummary(metrics);

    // ── Step 5: Send email ───────────────────────
    const { sent: emailSent, transport: emailTransport } = await sendSummaryEmail(email, aiSummary, metrics);

    // ── Step 6: Return response ──────────────────
    return res.status(200).json({
      success: true,
      message: "Sales data processed successfully.",
      metrics,
      ai_summary: aiSummary,
      ai_provider: aiProvider,
      email_sent: emailSent,
      email_transport: emailTransport,
      email_recipient: emailSent ? email : null,
    });
  } catch (err) {
    console.error("Upload error:", err);
    return res.status(500).json({
      success: false,
      detail: "Internal server error.",
      error_code: "INTERNAL_ERROR",
    });
  }
});

module.exports = router;
