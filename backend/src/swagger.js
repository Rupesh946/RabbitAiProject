/**
 * swagger.js — Swagger/OpenAPI configuration.
 *
 * Auto-generates API documentation from JSDoc comments in route files.
 * Available at /docs (Swagger UI) and /openapi.json (raw spec).
 */

const swaggerJsdoc = require("swagger-jsdoc");

const options = {
  definition: {
    openapi: "3.0.0",
    info: {
      title: "Sales Insight Automator API",
      version: "1.0.0",
      description:
        "Upload CSV/XLSX sales data files and receive AI-powered executive " +
        "summaries with key metrics like total revenue, top categories, " +
        "region performance, and cancellation analysis.",
      contact: {
        name: "Sales Insight Automator",
      },
      license: {
        name: "MIT",
      },
    },
    servers: [
      {
        url: "http://localhost:8000",
        description: "Local development server",
      },
    ],
  },
  apis: ["./src/routes/*.js"],
};

const swaggerSpec = swaggerJsdoc(options);

module.exports = { swaggerSpec };
