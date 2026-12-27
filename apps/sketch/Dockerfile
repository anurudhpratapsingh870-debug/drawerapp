# Standalone Calque Trace+ container (port 3102, SQLite WAL on /data volume)
FROM node:24-bookworm-slim AS builder
WORKDIR /app
COPY package.json package-lock.json* ./
COPY packages ./packages
COPY apps/sketch ./apps/sketch
RUN npm install --legacy-peer-deps --no-audit --no-fund
COPY . .
RUN npm run build && npm run build:sketch

FROM node:24-bookworm-slim AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV PORT=3102
ENV SKETCH_DATA_DIR=/data
RUN groupadd -r calque && useradd -r -g calque calque
COPY package.json package-lock.json* ./
COPY packages ./packages
COPY apps/sketch/package.json ./apps/sketch/package.json
RUN npm install --omit=dev --legacy-peer-deps --no-audit --no-fund && npm cache clean --force
COPY --from=builder --chown=calque:calque /app/dist ./dist
COPY --from=builder --chown=calque:calque /app/apps/sketch/server.js ./apps/sketch/server.js
RUN mkdir -p /data && chown -R calque:calque /data
VOLUME ["/data"]
USER calque
EXPOSE 3102
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3102)+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "apps/sketch/server.js"]
