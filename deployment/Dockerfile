# ==============================================================================
# Ontology Studio (valeo-webprotege) - Production Multi-Stage Dockerfile
# Single-service deployment: Express API + Vite React static bundle
# Build from repository root: docker build -f deployment/Dockerfile -t ontology-studio:local .
# ==============================================================================

# ------------------------------------------------------------------------------
# Stage 1: Build Frontend (Vite) and Backend (TypeScript -> Node)
# ------------------------------------------------------------------------------
FROM node:22-alpine AS builder

WORKDIR /app

# Install full dependencies (including devDependencies for TypeScript & Vite)
COPY package.json package-lock.json ./
RUN npm ci

# Copy application source
COPY tsconfig.json tsconfig.server.json vite.config.ts index.html ./
COPY public ./public
COPY shared ./shared
COPY server ./server
COPY src ./src

# Optional build-time Firebase Web SDK overrides (public client identifiers)
ARG VITE_FIREBASE_API_KEY
ARG VITE_FIREBASE_AUTH_DOMAIN
ARG VITE_FIREBASE_DATABASE_URL
ARG VITE_FIREBASE_PROJECT_ID
ARG VITE_FIREBASE_STORAGE_BUCKET
ARG VITE_FIREBASE_MESSAGING_SENDER_ID
ARG VITE_FIREBASE_APP_ID
ARG VITE_FIREBASE_MEASUREMENT_ID

ENV VITE_FIREBASE_API_KEY=${VITE_FIREBASE_API_KEY} \
    VITE_FIREBASE_AUTH_DOMAIN=${VITE_FIREBASE_AUTH_DOMAIN} \
    VITE_FIREBASE_DATABASE_URL=${VITE_FIREBASE_DATABASE_URL} \
    VITE_FIREBASE_PROJECT_ID=${VITE_FIREBASE_PROJECT_ID} \
    VITE_FIREBASE_STORAGE_BUCKET=${VITE_FIREBASE_STORAGE_BUCKET} \
    VITE_FIREBASE_MESSAGING_SENDER_ID=${VITE_FIREBASE_MESSAGING_SENDER_ID} \
    VITE_FIREBASE_APP_ID=${VITE_FIREBASE_APP_ID} \
    VITE_FIREBASE_MEASUREMENT_ID=${VITE_FIREBASE_MEASUREMENT_ID}

# Type-check and build both frontend (dist/) and backend (dist-server/)
RUN npm run build:all

# ------------------------------------------------------------------------------
# Stage 2: Production Runtime (Minimal, Non-Root)
# ------------------------------------------------------------------------------
FROM node:22-alpine AS runtime

WORKDIR /app

ENV NODE_ENV=production \
    PORT=8080 \
    HOST=0.0.0.0

# Create non-root user and group
RUN addgroup -S appgroup && adduser -S appuser -G appgroup

# Install production-only dependencies
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

# Copy compiled artifacts from builder stage
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/dist-server ./dist-server

RUN chown -R appuser:appgroup /app

USER appuser

EXPOSE 8080

# Container health check using Node.js built-in fetch (no extra OS packages required)
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 8080) + '/api/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "dist-server/server/src/index.js"]
