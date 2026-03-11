# ──────────────────────────────────────────────────────
# Sales Insight Automator — Backend Dockerfile
# Multi-stage build, non-root user, minimal image
# ──────────────────────────────────────────────────────

FROM node:22-slim AS base

WORKDIR /app

# ── Install dependencies ─────────────────────────────
COPY package.json package-lock.json* ./
RUN npm ci --only=production

# ── Copy application code ────────────────────────────
COPY . .

# ── Create non-root user ─────────────────────────────
RUN addgroup --system appgroup && \
    adduser --system --ingroup appgroup appuser

USER appuser

# ── Expose port and start ────────────────────────────
EXPOSE 8000

CMD ["node", "src/index.js"]
