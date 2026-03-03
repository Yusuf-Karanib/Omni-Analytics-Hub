import { sql } from "drizzle-orm";
import { pgTable, text, varchar, integer, real, timestamp, jsonb, boolean } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const tenants = pgTable("tenants", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  industry: text("industry").notNull(),
  logoUrl: text("logo_url"),
  active: boolean("active").notNull().default(true),
});

export const datasets = pgTable("datasets", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").notNull().references(() => tenants.id),
  name: text("name").notNull(),
  fileType: text("file_type").notNull(),
  recordCount: integer("record_count").notNull().default(0),
  status: text("status").notNull().default("processing"),
  uploadedAt: timestamp("uploaded_at").notNull().defaultNow(),
});

export const inventoryItems = pgTable("inventory_items", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  datasetId: varchar("dataset_id").notNull().references(() => datasets.id),
  tenantId: varchar("tenant_id").notNull().references(() => tenants.id),
  sku: text("sku").notNull(),
  name: text("name").notNull(),
  category: text("category"),
  quantity: integer("quantity").notNull().default(0),
  reorderPoint: integer("reorder_point").notNull().default(0),
  unitCost: real("unit_cost").notNull().default(0),
  leadTimeDays: integer("lead_time_days").notNull().default(0),
  demandRate: real("demand_rate").notNull().default(0),
  location: text("location"),
});

export const analyticsResults = pgTable("analytics_results", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").notNull().references(() => tenants.id),
  datasetId: varchar("dataset_id").notNull().references(() => datasets.id),
  stockoutRiskCount: integer("stockout_risk_count").notNull().default(0),
  totalInventoryValue: real("total_inventory_value").notNull().default(0),
  estimatedDndCost: real("estimated_dnd_cost").notNull().default(0),
  avgLeadTime: real("avg_lead_time").notNull().default(0),
  healthScore: real("health_score").notNull().default(0),
  riskBreakdown: jsonb("risk_breakdown"),
  computedAt: timestamp("computed_at").notNull().defaultNow(),
});

export const insertTenantSchema = createInsertSchema(tenants).omit({ id: true });
export const insertDatasetSchema = createInsertSchema(datasets).omit({ id: true, uploadedAt: true });
export const insertInventoryItemSchema = createInsertSchema(inventoryItems).omit({ id: true });
export const insertAnalyticsResultSchema = createInsertSchema(analyticsResults).omit({ id: true, computedAt: true });

export type InsertTenant = z.infer<typeof insertTenantSchema>;
export type Tenant = typeof tenants.$inferSelect;
export type InsertDataset = z.infer<typeof insertDatasetSchema>;
export type Dataset = typeof datasets.$inferSelect;
export type InsertInventoryItem = z.infer<typeof insertInventoryItemSchema>;
export type InventoryItem = typeof inventoryItems.$inferSelect;
export type InsertAnalyticsResult = z.infer<typeof insertAnalyticsResultSchema>;
export type AnalyticsResult = typeof analyticsResults.$inferSelect;

export const uploadDataSchema = z.object({
  tenantId: z.string(),
  name: z.string().min(1),
  fileType: z.enum(["csv", "json"]),
  data: z.array(z.record(z.string(), z.unknown())),
});

export type UploadDataPayload = z.infer<typeof uploadDataSchema>;
