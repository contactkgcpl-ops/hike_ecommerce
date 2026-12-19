FROM node:22-alpine AS builder
WORKDIR /app

COPY package.json package-lock.json* tsconfig.base.json ./
COPY packages/shared-types/package.json packages/shared-types/
COPY packages/shared-validation/package.json packages/shared-validation/
COPY apps/frontend/package.json apps/frontend/

RUN npm ci || npm install

COPY packages ./packages
COPY apps/frontend ./apps/frontend

RUN npm run build -w @hike/shared-types && npm run build -w @hike/shared-validation
RUN npm run build -w @hike/frontend

FROM nginx:1.27-alpine AS runner
COPY apps/frontend/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/apps/frontend/dist /usr/share/nginx/html
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
