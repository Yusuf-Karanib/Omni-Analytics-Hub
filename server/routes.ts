import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { parseGenericData } from "./data-gateway";
import { analyticsEngine } from "./analytics-engine";
import { uploadDataSchema } from "@shared/schema";
import { ZodError } from "zod";

const startTime = Date.now();

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {

  app.get("/api/tenants", async (_req, res) => {
    try {
      const tenants = await storage.getTenants();
      res.json(tenants);
    } catch (err) {
      res.status(500).json({ message: "Failed to fetch tenants" });
    }
  });

  app.get("/api/datasets/:tenantId", async (req, res) => {
    try {
      const datasets = await storage.getDatasets(req.params.tenantId);
      res.json(datasets);
    } catch (err) {
      res.status(500).json({ message: "Failed to fetch datasets" });
    }
  });

  app.get("/api/datasets/:datasetId/items", async (req, res) => {
    try {
      const items = await storage.getInventoryItemsByDataset(req.params.datasetId);
      res.json(items);
    } catch (err) {
      res.status(500).json({ message: "Failed to fetch items" });
    }
  });

  app.post("/api/datasets/upload", async (req, res) => {
    try {
      const payload = uploadDataSchema.parse(req.body);

      const dataset = await storage.createDataset({
        tenantId: payload.tenantId,
        name: payload.name,
        fileType: payload.fileType,
        recordCount: 0,
        status: "processing",
      });

      const parsedItems = parseGenericData(
        payload.data,
        payload.tenantId,
        dataset.id
      );

      const items = await storage.createInventoryItems(parsedItems);

      await storage.updateDatasetStatus(dataset.id, "ready", items.length);

      const allItems = await storage.getInventoryItems(payload.tenantId);
      const analyticsData = analyticsEngine.computeAnalytics(
        allItems,
        payload.tenantId,
        dataset.id
      );
      await storage.createAnalyticsResult(analyticsData);

      const updatedDataset = await storage.getDataset(dataset.id);
      res.json(updatedDataset);
    } catch (err) {
      if (err instanceof ZodError) {
        res.status(400).json({ message: "Invalid upload data", errors: err.errors });
      } else {
        console.error("Upload error:", err);
        res.status(500).json({ message: "Failed to process upload" });
      }
    }
  });

  app.delete("/api/datasets/:id", async (req, res) => {
    try {
      const dataset = await storage.getDataset(req.params.id);
      if (!dataset) {
        return res.status(404).json({ message: "Dataset not found" });
      }
      const tenantId = dataset.tenantId;
      await storage.deleteDataset(req.params.id);

      const remainingItems = await storage.getInventoryItems(tenantId);
      if (remainingItems.length > 0) {
        const remaining = await storage.getDatasets(tenantId);
        const latestDatasetId = remaining.length > 0 ? remaining[remaining.length - 1].id : tenantId;
        const newAnalytics = analyticsEngine.computeAnalytics(remainingItems, tenantId, latestDatasetId);
        await storage.createAnalyticsResult(newAnalytics);
      }

      res.json({ success: true });
    } catch (err) {
      res.status(500).json({ message: "Failed to delete dataset" });
    }
  });

  app.get("/api/analytics/:tenantId", async (req, res) => {
    try {
      const result = await storage.getLatestAnalytics(req.params.tenantId);
      res.json(result || null);
    } catch (err) {
      res.status(500).json({ message: "Failed to fetch analytics" });
    }
  });

  app.get("/api/inventory/:tenantId", async (req, res) => {
    try {
      const items = await storage.getInventoryItems(req.params.tenantId);
      res.json(items);
    } catch (err) {
      res.status(500).json({ message: "Failed to fetch inventory" });
    }
  });

  app.get("/api/system/health", async (_req, res) => {
    try {
      const dbStart = Date.now();
      const stats = await storage.getSystemStats();
      const dbLatency = Date.now() - dbStart;

      res.json({
        database: {
          status: "connected",
          latency: dbLatency,
        },
        analyticsEngine: {
          status: "active",
          version: "1.0.0",
          modules: ["Stock-Out Risk", "D&D Cost", "Health Score", "Lead Time"],
        },
        dataGateway: {
          status: "active",
          supportedFormats: ["csv", "json"],
        },
        tenantCount: stats.tenantCount,
        totalDatasets: stats.totalDatasets,
        totalItems: stats.totalItems,
        uptime: Math.floor((Date.now() - startTime) / 1000),
      });
    } catch (err) {
      res.status(500).json({ message: "Health check failed" });
    }
  });

  return httpServer;
}
