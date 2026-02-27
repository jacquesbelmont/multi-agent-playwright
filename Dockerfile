# ─── Stage 1: base image with Playwright browsers pre-installed ──────────────
# Using the official Microsoft Playwright Docker image avoids the need to
# install system-level browser dependencies manually.
# The image bundles Chromium, Firefox, and WebKit plus all required OS libs.
FROM mcr.microsoft.com/playwright:v1.58.2-jammy AS base

WORKDIR /app

# ─── Stage 2: install Node dependencies ──────────────────────────────────────
COPY package*.json ./
RUN npm ci --ignore-scripts

# ─── Stage 3: copy source ────────────────────────────────────────────────────
COPY . .

# ─── Default command ──────────────────────────────────────────────────────────
# Runs the full test suite (API + UI).
# Override in docker-compose.yml or at runtime to run a specific suite.
CMD ["npx", "playwright", "test"]
