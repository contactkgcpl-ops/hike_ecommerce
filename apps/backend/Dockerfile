FROM node:22-alpine AS builder
WORKDIR /app

COPY package.json package-lock.json* tsconfig.base.json ./
COPY packages/shared-types/package.json packages/shared-types/
COPY packages/shared-validation/package.json packages/shared-validation/
COPY apps/backend/package.json apps/backend/
COPY prisma ./prisma

RUN npm ci || npm install

COPY packages ./packages
COPY apps/backend ./apps/backend

RUN npm run build -w @hike/shared-types && npm run build -w @hike/shared-validation
RUN npx prisma generate --schema=prisma/schema.prisma
RUN npm run build -w @hike/backend

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production

COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/packages ./packages
COPY --from=builder /app/apps/backend/dist ./apps/backend/dist
COPY --from=builder /app/apps/backend/package.json ./apps/backend/package.json

EXPOSE 5000
CMD ["node", "apps/backend/dist/server.js"]
