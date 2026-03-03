# InvenAnalytics - Universal Inventory & Financial Analytics Platform

## Overview
Multi-tenant, company-agnostic inventory management and financial analytics platform. Any retailer or logistics firm can upload their inventory data (CSV/JSON) and get financial risk assessments including stock-out analysis, D&D cost estimation, and health scoring.

## Architecture

### Frontend (client/src/)
- **App.tsx** - Main layout with SidebarProvider, routing, tenant state, crisis mode state management
- **components/app-sidebar.tsx** - Navigation sidebar with tenant switching and "Simulate Supply Chain Crisis" toggle (riskFactor 1.5x)
- **components/live-ticker.tsx** - Scrolling news-bar ticker at top of app; shows normal logistics headlines or crisis-mode alerts depending on state
- **components/theme-provider.tsx** - Light/dark theme provider (defaults to dark)
- **components/theme-toggle.tsx** - Theme toggle button
- **pages/data-ingestion.tsx** - CSV/JSON file upload, dataset management, data preview
- **pages/financial-insights.tsx** - Analytics dashboard with charts (Recharts), risk metrics, Opportunity Loss Report (AED), and crisis-mode dynamic UI (red values, incremental loss display)
- **FinancialRiskService.ts** - Client-side service for opportunity loss calculations with Brand Loyalty Penalty and `applyMarketRisk(items, riskFactor)` for supply chain crisis simulation
- **pages/system-health.tsx** - Platform status, module diagnostics, tenant overview

### Backend (server/)
- **db.ts** - Drizzle ORM + PostgreSQL connection
- **storage.ts** - DatabaseStorage class implementing IStorage interface (all CRUD ops)
- **routes.ts** - Express API routes (/api/tenants, /api/datasets, /api/analytics, etc.)
- **analytics-engine.ts** - UniversalAnalyticsEngine - modular service for financial risk calculations (stock-outs, D&D costs, health scores). Accepts custom config injection.
- **data-gateway.ts** - Generic CSV/JSON data parser with field alias mapping for company-agnostic ingestion
- **seed.ts** - Seeds 3 demo tenants with realistic inventory data

### Shared (shared/)
- **schema.ts** - Drizzle schemas for tenants, datasets, inventoryItems, analyticsResults + Zod validation

## Key Modules
1. **Data Gateway** (server/data-gateway.ts) - Field-aliased CSV/JSON parser supporting various naming conventions
2. **Analytics Engine** (server/analytics-engine.ts) - Pluggable engine with configurable D&D cost rates and stockout penalty multipliers
3. **Multi-Tenant Dashboard** - Frontend with tenant switching, per-tenant data views

## Database
- PostgreSQL via Drizzle ORM
- Tables: tenants, datasets, inventory_items, analytics_results

## Tech Stack
- TypeScript, Express, Drizzle ORM, PostgreSQL
- React, Tailwind CSS, Shadcn UI, Recharts, Wouter, TanStack Query
