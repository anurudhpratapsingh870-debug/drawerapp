# Multi-stage production Dockerfile for Calque (Node 24 required for node:sqlite)
FROM node:24-bookworm-slim AS builder
WORKDIR /app

COPY package.json package-lock.json* ./
COPY packages ./packages
COPY apps ./apps
RUN npm install --legacy-peer-deps --no-audit --no-fund

COPY . .
RUN npm run build && npm run build:schema

FROM node:24-bookworm-slim AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000
ENV DATA_DIR=/app/data

RUN groupadd -r calque && useradd -r -g calque calque

COPY package.json package-lock.json* ./
COPY packages ./packages
COPY apps ./apps
RUN npm install --omit=dev --legacy-peer-deps --no-audit --no-fund && npm cache clean --force

COPY --from=builder --chown=calque:calque /app/dist ./dist
COPY --from=builder --chown=calque:calque /app/server.js ./server.js
COPY --from=builder --chown=calque:calque /app/apps/schema/server.js ./apps/schema/server.js
COPY --from=builder --chown=calque:calque /app/db ./db

RUN mkdir -p /app/data && chown -R calque:calque /app/data

VOLUME ["/app/data"]
USER calque
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "server.js"]
