# Standalone Calque Schema container (port 3101, SQLite WAL on /data volume)
FROM node:24-bookworm-slim AS builder
WORKDIR /app

COPY package.json package-lock.json* ./
COPY packages ./packages
COPY apps/schema ./apps/schema
RUN npm install --legacy-peer-deps --no-audit --no-fund

COPY . .
RUN npm run build && npm run build:schema

FROM node:24-bookworm-slim AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV PORT=3101
ENV SCHEMA_DATA_DIR=/data

RUN groupadd -r calque && useradd -r -g calque calque

COPY package.json package-lock.json* ./
COPY packages/contracts/package.json ./packages/contracts/package.json
COPY packages/sdk/package.json ./packages/sdk/package.json
COPY packages/storage/package.json ./packages/storage/package.json
COPY apps/schema/package.json ./apps/schema/package.json
RUN npm install --omit=dev --legacy-peer-deps --no-audit --no-fund && npm cache clean --force

COPY --from=builder --chown=calque:calque /app/dist ./dist
COPY --from=builder --chown=calque:calque /app/apps/schema/server.js ./apps/schema/server.js

RUN mkdir -p /data && chown -R calque:calque /data

VOLUME ["/data"]
USER calque
EXPOSE 3101

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3101)+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "apps/schema/server.js"]
