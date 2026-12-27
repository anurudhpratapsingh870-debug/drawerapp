# Standalone Calque Huddle+ container (port 3103, SQLite WAL on /data volume)
FROM node:24-bookworm-slim AS builder
WORKDIR /app
COPY package.json package-lock.json* ./
COPY packages ./packages
COPY apps/workshop ./apps/workshop
RUN npm install --legacy-peer-deps --no-audit --no-fund
COPY . .
RUN npm run build && npm run build:workshop

FROM node:24-bookworm-slim AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV PORT=3103
ENV WORKSHOP_DATA_DIR=/data
RUN groupadd -r calque && useradd -r -g calque calque
COPY package.json package-lock.json* ./
COPY packages ./packages
COPY apps/workshop/package.json ./apps/workshop/package.json
RUN npm install --omit=dev --legacy-peer-deps --no-audit --no-fund && npm cache clean --force
COPY --from=builder --chown=calque:calque /app/dist ./dist
COPY --from=builder --chown=calque:calque /app/apps/workshop/server.js ./apps/workshop/server.js
RUN mkdir -p /data && chown -R calque:calque /data
VOLUME ["/data"]
USER calque
EXPOSE 3103
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3103)+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "apps/workshop/server.js"]
