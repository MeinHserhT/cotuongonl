# Lightweight standalone WebSocket server image for Render / Koyeb Free tier
# Build without Next.js SSR overhead so cold starts and RAM stay minimal.
FROM node:22-alpine

WORKDIR /app

ENV NODE_ENV=production
ENV TRUST_PROXY=1
ENV PORT=8080

RUN chown node:node /app

USER node

COPY --chown=node:node package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts --no-audit --no-fund

COPY --chown=node:node tsconfig.json firebase-applet-config.json ./
COPY --chown=node:node lib ./lib
COPY --chown=node:node server ./server

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 8080) + '/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["./node_modules/.bin/tsx", "server/ws-server.ts"]
