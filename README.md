# Hike Essentials — Modern Product Catalog & Order Management Web App

A production-ready, modular monolith **E-commerce Product Catalog & Order Management System** built with React, TypeScript, Node.js, Express.js, PostgreSQL, and Prisma ORM.

Unlike traditional payment-gateway storefronts, customers browse products, build a cart, submit a guest order, and confirm effortlessly through a **WhatsApp Click-to-Chat** or **Email (Nodemailer/SMTP)** workflow. The database and APIs are structured for seamless future expansion to **Supplier Accounts & Multi-Vendor Management**.

## Monorepo Structure

```text
project-root/
├── apps/
│   ├── backend/         # Express + TypeScript REST API (/api/v1), Swagger (/api/docs)
│   └── frontend/        # React + Vite + Tailwind CSS + shadcn-style UI
├── packages/
│   ├── shared-types/    # Shared TypeScript DTOs & domain contracts
│   └── shared-validation/ # Shared Zod validation schemas
├── prisma/
│   ├── schema.prisma    # PostgreSQL schema (RBAC, catalog, orders, suppliers, logs)
│   ├── migrations/      # Versioned SQL migrations
│   └── seed.ts          # Initial admin seed & dev catalog data
├── docs/
│   ├── architecture.md
│   ├── database.md
│   ├── api-documentation.md
│   └── setup-guide.md
├── docker-compose.yml
└── .env.example
```

## Quick Start

1. **Copy environment variables**:
   ```bash
   cp .env.example .env
   ```
   Fill in `DATABASE_URL`, strong JWT secrets, `CLOUDINARY_*` credentials, `SMTP_*` details, and `ADMIN_WHATSAPP_NUMBER`.

2. **Start PostgreSQL** (via Docker Compose or local PostgreSQL):
   ```bash
   docker compose up -d postgres
   ```

3. **Install dependencies, generate Prisma client, migrate & seed**:
   ```bash
   npm install
   npm run build:packages
   npm run prisma:generate
   npm run prisma:migrate:deploy
   npm run prisma:seed
   ```

4. **Start development servers**:
   ```bash
   npm run dev
   ```
   - Storefront: `http://localhost:5173`
   - Admin Portal: `http://localhost:5173/admin/login`
   - API Base: `http://localhost:5000/api/v1`
   - Swagger Docs: `http://localhost:5000/api/docs`

5. **Run build & tests**:
   ```bash
   npm run build
   npm test
   ```

## Documentation
- [Architecture Overview](docs/architecture.md)
- [Database Design](docs/database.md)
- [API Documentation](docs/api-documentation.md)
- [Setup & Deployment Guide](docs/setup-guide.md)
