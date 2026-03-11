/**
 * index.js — Express application entry point.
 *
 * Configures:
 *   • CORS middleware (restricted origins)
 *   • Rate limiting (10 req/min on upload)
 *   • Swagger/OpenAPI documentation at /docs
 *   • Health check endpoint at /health
 *   • Upload router at /api
 *
 * Run with:
 *   npm run dev    (with --watch for hot reload)
 *   npm start      (production)
 */

const express = require("express");
const cors = require("cors");
const rateLimit = require("express-rate-limit");
const swaggerUi = require("swagger-ui-express");
const { config, validateConfig } = require("./config");
const { swaggerSpec } = require("./swagger");
const uploadRouter = require("./routes/upload");

// ── Validate config at startup ────────────────────
validateConfig();

const app = express();

// ── Middleware: CORS ──────────────────────────────
app.use(
  cors({
    origin: config.allowedOrigins,
    credentials: true,
    methods: ["GET", "POST", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);

// ── Middleware: Body parsing ──────────────────────
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ── Middleware: Rate limiting (on /api routes) ───
const apiLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    detail: "Too many requests. Please try again in a minute.",
    error_code: "RATE_LIMIT_EXCEEDED",
  },
});
app.use("/api", apiLimiter);

// ── Swagger docs ─────────────────────────────────
app.use("/docs", swaggerUi.serve, swaggerUi.setup(swaggerSpec, {
  customCss: ".swagger-ui .topbar { display: none }",
  customSiteTitle: "Sales Insight Automator — API Docs",
}));
app.get("/openapi.json", (req, res) => {
  res.setHeader("Content-Type", "application/json");
  res.send(swaggerSpec);
});

// ── Routes ───────────────────────────────────────
app.use("/api", uploadRouter);

/**
 * @swagger
 * /health:
 *   get:
 *     summary: Health check
 *     description: Returns the current health status of the API.
 *     tags: [System]
 *     responses:
 *       200:
 *         description: API is healthy
 */
app.get("/health", (req, res) => {
  res.json({
    status: "healthy",
    service: "sales-insight-automator",
    version: "1.0.0",
  });
});

/**
 * @swagger
 * /:
 *   get:
 *     summary: API information
 *     description: Returns basic API info and links to documentation.
 *     tags: [System]
 *     responses:
 *       200:
 *         description: API info
 */
app.get("/", (req, res) => {
  res.json({
    service: "Sales Insight Automator API",
    version: "1.0.0",
    docs: "/docs",
    openapi: "/openapi.json",
    health: "/health",
  });
});

// ── Start server ─────────────────────────────────
app.listen(config.port, () => {
  console.log(`
  🚀 Sales Insight Automator — Backend
  ────────────────────────────────────────
  Server:     http://localhost:${config.port}
  Swagger:    http://localhost:${config.port}/docs
  OpenAPI:    http://localhost:${config.port}/openapi.json
  Health:     http://localhost:${config.port}/health
  ────────────────────────────────────────
  CORS:       ${config.allowedOrigins.join(", ")}
  Max Upload: ${config.maxFileSizeMB} MB
  `);
});

module.exports = app;
