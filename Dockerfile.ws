# Lightweight standalone WebSocket server image for Render / Koyeb Free tier
# Build without Next.js SSR overhead so cold starts and RAM stay minimal.
FROM node:22-alpine

WORKDIR /app

ENV NODE_ENV=production
ENV TRUST_PROXY=1
ENV PORT=8080

COPY package.json ./
RUN npm install --omit=dev --no-audit --no-fund

COPY tsconfig.json firebase-applet-config.json ./
COPY lib ./lib
COPY server ./server

EXPOSE 8080

CMD ["npx", "tsx", "server/ws-server.ts"]
