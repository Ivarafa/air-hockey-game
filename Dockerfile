# syntax=docker/dockerfile:1
FROM node:24-alpine AS base
WORKDIR /app

# Type-check and build the frontend into dist/.
FROM base AS builder
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

# Production dependencies only (ws).
FROM base AS prod-deps
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

FROM base
ENV NODE_ENV=production PORT=8080
COPY package.json ./
COPY --from=prod-deps /app/node_modules ./node_modules
# The server runs from TypeScript source and imports the game engine from src/.
COPY server ./server
COPY src ./src
COPY --from=builder /app/dist ./dist
USER node
EXPOSE 8080
CMD ["node", "--experimental-strip-types", "server/index.ts"]
