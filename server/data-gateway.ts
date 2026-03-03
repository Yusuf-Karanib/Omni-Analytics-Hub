import type { InsertInventoryItem } from "@shared/schema";

const FIELD_ALIASES: Record<string, string> = {
  sku: "sku",
  sku_code: "sku",
  item_code: "sku",
  product_code: "sku",
  name: "name",
  product_name: "name",
  item_name: "name",
  description: "name",
  category: "category",
  product_category: "category",
  group: "category",
  quantity: "quantity",
  qty: "quantity",
  stock: "quantity",
  on_hand: "quantity",
  quantity_on_hand: "quantity",
  reorder_point: "reorderPoint",
  reorderpoint: "reorderPoint",
  reorder: "reorderPoint",
  min_stock: "reorderPoint",
  unit_cost: "unitCost",
  unitcost: "unitCost",
  cost: "unitCost",
  price: "unitCost",
  unit_price: "unitCost",
  lead_time_days: "leadTimeDays",
  leadtimedays: "leadTimeDays",
  lead_time: "leadTimeDays",
  leadtime: "leadTimeDays",
  demand_rate: "demandRate",
  demandrate: "demandRate",
  daily_demand: "demandRate",
  demand: "demandRate",
  location: "location",
  warehouse: "location",
  site: "location",
  store: "location",
};

function normalizeFieldName(field: string): string {
  const normalized = field.toLowerCase().trim().replace(/[\s-]+/g, "_");
  return FIELD_ALIASES[normalized] || normalized;
}

function toNumber(val: unknown, fallback: number = 0): number {
  if (val === null || val === undefined || val === "") return fallback;
  const num = Number(val);
  return isNaN(num) ? fallback : num;
}

export function parseGenericData(
  rawRecords: Record<string, unknown>[],
  tenantId: string,
  datasetId: string
): InsertInventoryItem[] {
  return rawRecords
    .map((record) => {
      const normalized: Record<string, unknown> = {};
      for (const [key, value] of Object.entries(record)) {
        const mappedKey = normalizeFieldName(key);
        normalized[mappedKey] = value;
      }

      const sku = String(normalized.sku || `SKU-${Math.random().toString(36).substring(2, 8).toUpperCase()}`);
      const name = String(normalized.name || "Unknown Item");

      return {
        datasetId,
        tenantId,
        sku,
        name,
        category: normalized.category ? String(normalized.category) : null,
        quantity: toNumber(normalized.quantity),
        reorderPoint: toNumber(normalized.reorderPoint, 10),
        unitCost: toNumber(normalized.unitCost),
        leadTimeDays: toNumber(normalized.leadTimeDays),
        demandRate: toNumber(normalized.demandRate),
        location: normalized.location ? String(normalized.location) : null,
      };
    })
    .filter((item) => item.sku && item.name);
}
