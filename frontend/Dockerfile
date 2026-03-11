# ──────────────────────────────────────────────────────
# Sales Insight Automator — Frontend Dockerfile
# Multi-stage build (Node build → Nginx server)
# ──────────────────────────────────────────────────────

# Stage 1: Build the Vite React app
FROM node:22-slim AS build

WORKDIR /app

# Install dependencies
COPY package.json package-lock.json* ./
RUN npm ci

# Copy source
COPY . .

# Pass the API URL as a build argument so Vite can bake it into the static files
ARG VITE_API_URL
ENV VITE_API_URL=$VITE_API_URL

# Build the app explicitly for production
RUN npm run build

# Stage 2: Serve with lightweight Nginx
FROM nginx:alpine

# Copy the built assets from the previous stage
COPY --from=build /app/dist /usr/share/nginx/html

# Expose port 80
EXPOSE 80

# Nginx image handles CMD automatically
