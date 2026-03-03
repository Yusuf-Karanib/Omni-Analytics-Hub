import { eq } from "drizzle-orm";
import { db } from "./db";
import {
  tenants, datasets, inventoryItems, analyticsResults,
  type Tenant, type InsertTenant,
  type Dataset, type InsertDataset,
  type InventoryItem, type InsertInventoryItem,
  type AnalyticsResult, type InsertAnalyticsResult,
} from "@shared/schema";

export interface IStorage {
  getTenants(): Promise<Tenant[]>;
  getTenant(id: string): Promise<Tenant | undefined>;
  createTenant(tenant: InsertTenant): Promise<Tenant>;

  getDatasets(tenantId: string): Promise<Dataset[]>;
  getDataset(id: string): Promise<Dataset | undefined>;
  createDataset(dataset: InsertDataset): Promise<Dataset>;
  updateDatasetStatus(id: string, status: string, recordCount: number): Promise<void>;
  deleteDataset(id: string): Promise<void>;

  getInventoryItems(tenantId: string): Promise<InventoryItem[]>;
  getInventoryItemsByDataset(datasetId: string): Promise<InventoryItem[]>;
  createInventoryItems(items: InsertInventoryItem[]): Promise<InventoryItem[]>;
  deleteInventoryItemsByDataset(datasetId: string): Promise<void>;

  getLatestAnalytics(tenantId: string): Promise<AnalyticsResult | undefined>;
  createAnalyticsResult(result: InsertAnalyticsResult): Promise<AnalyticsResult>;
  deleteAnalyticsByDataset(datasetId: string): Promise<void>;

  getSystemStats(): Promise<{ tenantCount: number; totalDatasets: number; totalItems: number }>;
}

export class DatabaseStorage implements IStorage {
  async getTenants(): Promise<Tenant[]> {
    return db.select().from(tenants);
  }

  async getTenant(id: string): Promise<Tenant | undefined> {
    const [tenant] = await db.select().from(tenants).where(eq(tenants.id, id));
    return tenant;
  }

  async createTenant(tenant: InsertTenant): Promise<Tenant> {
    const [created] = await db.insert(tenants).values(tenant).returning();
    return created;
  }

  async getDatasets(tenantId: string): Promise<Dataset[]> {
    return db.select().from(datasets).where(eq(datasets.tenantId, tenantId));
  }

  async getDataset(id: string): Promise<Dataset | undefined> {
    const [dataset] = await db.select().from(datasets).where(eq(datasets.id, id));
    return dataset;
  }

  async createDataset(dataset: InsertDataset): Promise<Dataset> {
    const [created] = await db.insert(datasets).values(dataset).returning();
    return created;
  }

  async updateDatasetStatus(id: string, status: string, recordCount: number): Promise<void> {
    await db.update(datasets).set({ status, recordCount }).where(eq(datasets.id, id));
  }

  async deleteDataset(id: string): Promise<void> {
    await db.delete(analyticsResults).where(eq(analyticsResults.datasetId, id));
    await db.delete(inventoryItems).where(eq(inventoryItems.datasetId, id));
    await db.delete(datasets).where(eq(datasets.id, id));
  }

  async getInventoryItems(tenantId: string): Promise<InventoryItem[]> {
    return db.select().from(inventoryItems).where(eq(inventoryItems.tenantId, tenantId));
  }

  async getInventoryItemsByDataset(datasetId: string): Promise<InventoryItem[]> {
    return db.select().from(inventoryItems).where(eq(inventoryItems.datasetId, datasetId));
  }

  async createInventoryItems(items: InsertInventoryItem[]): Promise<InventoryItem[]> {
    if (items.length === 0) return [];
    return db.insert(inventoryItems).values(items).returning();
  }

  async deleteInventoryItemsByDataset(datasetId: string): Promise<void> {
    await db.delete(inventoryItems).where(eq(inventoryItems.datasetId, datasetId));
  }

  async getLatestAnalytics(tenantId: string): Promise<AnalyticsResult | undefined> {
    const results = await db
      .select()
      .from(analyticsResults)
      .where(eq(analyticsResults.tenantId, tenantId))
      .orderBy(analyticsResults.computedAt)
      .limit(1);
    return results[0];
  }

  async createAnalyticsResult(result: InsertAnalyticsResult): Promise<AnalyticsResult> {
    const [created] = await db.insert(analyticsResults).values(result).returning();
    return created;
  }

  async deleteAnalyticsByDataset(datasetId: string): Promise<void> {
    await db.delete(analyticsResults).where(eq(analyticsResults.datasetId, datasetId));
  }

  async getSystemStats(): Promise<{ tenantCount: number; totalDatasets: number; totalItems: number }> {
    const allTenants = await db.select().from(tenants);
    const allDatasets = await db.select().from(datasets);
    const allItems = await db.select().from(inventoryItems);
    return {
      tenantCount: allTenants.length,
      totalDatasets: allDatasets.length,
      totalItems: allItems.length,
    };
  }
}

export const storage = new DatabaseStorage();
