import { storage } from "./storage";
import { analyticsEngine } from "./analytics-engine";

export async function seedDatabase() {
  const existingTenants = await storage.getTenants();
  if (existingTenants.length > 0) return;

  const acme = await storage.createTenant({
    name: "Acme Retail Corp",
    industry: "Retail",
    active: true,
  });

  const globalLogistics = await storage.createTenant({
    name: "Global Logistics Inc",
    industry: "Logistics & Warehousing",
    active: true,
  });

  const freshFoods = await storage.createTenant({
    name: "FreshFoods Distribution",
    industry: "Food & Beverage",
    active: true,
  });

  const acmeDataset = await storage.createDataset({
    tenantId: acme.id,
    name: "Q1 2026 Store Inventory",
    fileType: "csv",
    recordCount: 0,
    status: "processing",
  });

  const acmeItems = [
    { datasetId: acmeDataset.id, tenantId: acme.id, sku: "ACM-1001", name: "Premium Cotton T-Shirt", category: "Apparel", quantity: 245, reorderPoint: 50, unitCost: 12.50, leadTimeDays: 14, demandRate: 8.5, location: "Warehouse A" },
    { datasetId: acmeDataset.id, tenantId: acme.id, sku: "ACM-1002", name: "Leather Belt - Brown", category: "Accessories", quantity: 18, reorderPoint: 25, unitCost: 24.99, leadTimeDays: 21, demandRate: 3.2, location: "Warehouse A" },
    { datasetId: acmeDataset.id, tenantId: acme.id, sku: "ACM-1003", name: "Running Shoes - Black", category: "Footwear", quantity: 0, reorderPoint: 30, unitCost: 65.00, leadTimeDays: 28, demandRate: 5.1, location: "Warehouse B" },
    { datasetId: acmeDataset.id, tenantId: acme.id, sku: "ACM-1004", name: "Denim Jeans - Slim Fit", category: "Apparel", quantity: 312, reorderPoint: 40, unitCost: 35.00, leadTimeDays: 18, demandRate: 12.0, location: "Warehouse A" },
    { datasetId: acmeDataset.id, tenantId: acme.id, sku: "ACM-1005", name: "Wireless Earbuds", category: "Electronics", quantity: 8, reorderPoint: 20, unitCost: 49.99, leadTimeDays: 10, demandRate: 6.7, location: "Warehouse C" },
    { datasetId: acmeDataset.id, tenantId: acme.id, sku: "ACM-1006", name: "Canvas Backpack", category: "Accessories", quantity: 156, reorderPoint: 35, unitCost: 42.00, leadTimeDays: 12, demandRate: 4.3, location: "Warehouse B" },
    { datasetId: acmeDataset.id, tenantId: acme.id, sku: "ACM-1007", name: "Sunglasses - Aviator", category: "Accessories", quantity: 3, reorderPoint: 15, unitCost: 29.99, leadTimeDays: 7, demandRate: 2.8, location: "Warehouse A" },
    { datasetId: acmeDataset.id, tenantId: acme.id, sku: "ACM-1008", name: "Sports Water Bottle", category: "Fitness", quantity: 520, reorderPoint: 100, unitCost: 8.99, leadTimeDays: 5, demandRate: 15.0, location: "Warehouse C" },
  ];

  await storage.createInventoryItems(acmeItems);
  await storage.updateDatasetStatus(acmeDataset.id, "ready", acmeItems.length);

  const glDataset = await storage.createDataset({
    tenantId: globalLogistics.id,
    name: "March 2026 Warehouse Stock",
    fileType: "json",
    recordCount: 0,
    status: "processing",
  });

  const glItems = [
    { datasetId: glDataset.id, tenantId: globalLogistics.id, sku: "GL-5001", name: "Pallet Jack - Standard", category: "Equipment", quantity: 12, reorderPoint: 5, unitCost: 320.00, leadTimeDays: 30, demandRate: 0.5, location: "Depot Alpha" },
    { datasetId: glDataset.id, tenantId: globalLogistics.id, sku: "GL-5002", name: "Stretch Wrap Film", category: "Packaging", quantity: 0, reorderPoint: 50, unitCost: 18.50, leadTimeDays: 7, demandRate: 12.0, location: "Depot Alpha" },
    { datasetId: glDataset.id, tenantId: globalLogistics.id, sku: "GL-5003", name: "Corrugated Boxes - Medium", category: "Packaging", quantity: 2400, reorderPoint: 500, unitCost: 1.25, leadTimeDays: 5, demandRate: 85.0, location: "Depot Beta" },
    { datasetId: glDataset.id, tenantId: globalLogistics.id, sku: "GL-5004", name: "Forklift Battery Pack", category: "Equipment", quantity: 2, reorderPoint: 3, unitCost: 890.00, leadTimeDays: 45, demandRate: 0.2, location: "Depot Alpha" },
    { datasetId: glDataset.id, tenantId: globalLogistics.id, sku: "GL-5005", name: "Safety Harness Kit", category: "Safety", quantity: 35, reorderPoint: 10, unitCost: 75.00, leadTimeDays: 14, demandRate: 1.5, location: "Depot Beta" },
    { datasetId: glDataset.id, tenantId: globalLogistics.id, sku: "GL-5006", name: "Shipping Labels - Roll", category: "Packaging", quantity: 15, reorderPoint: 20, unitCost: 12.99, leadTimeDays: 3, demandRate: 8.0, location: "Depot Alpha" },
  ];

  await storage.createInventoryItems(glItems);
  await storage.updateDatasetStatus(glDataset.id, "ready", glItems.length);

  const ffDataset = await storage.createDataset({
    tenantId: freshFoods.id,
    name: "Weekly Perishables Report",
    fileType: "csv",
    recordCount: 0,
    status: "processing",
  });

  const ffItems = [
    { datasetId: ffDataset.id, tenantId: freshFoods.id, sku: "FF-3001", name: "Organic Whole Milk", category: "Dairy", quantity: 180, reorderPoint: 100, unitCost: 3.49, leadTimeDays: 2, demandRate: 45.0, location: "Cold Storage 1" },
    { datasetId: ffDataset.id, tenantId: freshFoods.id, sku: "FF-3002", name: "Fresh Atlantic Salmon", category: "Seafood", quantity: 25, reorderPoint: 30, unitCost: 14.99, leadTimeDays: 1, demandRate: 10.0, location: "Cold Storage 2" },
    { datasetId: ffDataset.id, tenantId: freshFoods.id, sku: "FF-3003", name: "Mixed Baby Greens", category: "Produce", quantity: 0, reorderPoint: 50, unitCost: 4.29, leadTimeDays: 1, demandRate: 22.0, location: "Cold Storage 1" },
    { datasetId: ffDataset.id, tenantId: freshFoods.id, sku: "FF-3004", name: "Artisan Sourdough Bread", category: "Bakery", quantity: 85, reorderPoint: 40, unitCost: 5.99, leadTimeDays: 1, demandRate: 18.0, location: "Dry Storage" },
    { datasetId: ffDataset.id, tenantId: freshFoods.id, sku: "FF-3005", name: "Free-Range Eggs (Dozen)", category: "Dairy", quantity: 200, reorderPoint: 80, unitCost: 6.49, leadTimeDays: 3, demandRate: 30.0, location: "Cold Storage 1" },
  ];

  await storage.createInventoryItems(ffItems);
  await storage.updateDatasetStatus(ffDataset.id, "ready", ffItems.length);

  for (const { tenantId, datasetId, items } of [
    { tenantId: acme.id, datasetId: acmeDataset.id, items: acmeItems },
    { tenantId: globalLogistics.id, datasetId: glDataset.id, items: glItems },
    { tenantId: freshFoods.id, datasetId: ffDataset.id, items: ffItems },
  ]) {
    const allItems = await storage.getInventoryItems(tenantId);
    const analytics = analyticsEngine.computeAnalytics(allItems, tenantId, datasetId);
    await storage.createAnalyticsResult(analytics);
  }

  console.log("Database seeded with 3 tenants and sample inventory data");
}
