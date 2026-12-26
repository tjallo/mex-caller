# Build from the root of the repository: docker build -f apps/server/Dockerfile .
FROM node:24-alpine
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/web/package.json apps/web/
COPY apps/server/package.json apps/server/
COPY packages/protocol/package.json packages/protocol/
RUN npm ci --omit=dev --ignore-scripts -w apps/server && npm cache clean --force
COPY packages/protocol/src packages/protocol/src
COPY apps/server/src apps/server/src
ENV NODE_ENV=production HOST=0.0.0.0 PORT=8787
USER node
EXPOSE 8787
HEALTHCHECK --interval=30s --timeout=3s --start-interval=1s --start-period=10s \
  CMD wget -q -O /dev/null http://127.0.0.1:8787/signal
CMD ["node", "apps/server/src/main.ts"]
