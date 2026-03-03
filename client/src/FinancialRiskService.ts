// ============================================================
//  FinancialRiskService.ts
//  Universal Inventory Analytics Service – multi-tenant ready
// ============================================================

// ─── Domain Types ────────────────────────────────────────────

/** A single inventory item belonging to a tenant company. */
export interface InventoryItem {
  id: string;
  companyName: string;
  sku: string;
  productName: string;
  category: string;
  currentStock: number;
  reorderPoint: number;
  price: number;           // unit price in USD
  avgDailySales: number;   // average units sold per day
  leadTime: number;        // supplier lead time in days
}

/** Full breakdown returned by `calculateOpportunityLoss`. */
export interface OpportunityLossResult {
  /** Base revenue lost = price × avgDailySales × leadTime */
  baseLoss: number;

  /** Penalty applied on top of the base loss (default 15 %). */
  brandLoyaltyPenalty: number;

  /** brandLoyaltyPenalty expressed as a fraction, e.g. 0.15. */
  brandLoyaltyPenaltyRate: number;

  /** baseLoss + brandLoyaltyPenalty */
  totalLoss: number;

  /** Human-readable summary. */
  summary: string;
}

/** Optional configuration injected at construction time. */
export interface FinancialRiskServiceConfig {
  /**
   * Brand Loyalty Penalty rate applied to the base opportunity loss.
   * Expressed as a decimal fraction (e.g. 0.15 = 15 %).
   * @default 0.15
   */
  brandLoyaltyPenaltyRate?: number;

  /** Seed used by the simulated-data generator for reproducibility. */
  simulationSeed?: number;
}

// ─── Helpers (module-private) ────────────────────────────────

const PRODUCT_CATALOG: Record<string, { products: string[]; skuPrefix: string }> = {
  Electronics:   { skuPrefix: "ELC", products: ["Wireless Headphones", "Smart Watch", "USB-C Hub", "Bluetooth Speaker", "Laptop Stand"] },
  Apparel:       { skuPrefix: "APR", products: ["Running Shoes", "Waterproof Jacket", "Compression Tights", "Fleece Hoodie", "Merino Wool Socks"] },
  HomeGoods:     { skuPrefix: "HMG", products: ["Air Purifier", "Robot Vacuum", "Sous Vide Stick", "Smart Thermostat", "Weighted Blanket"] },
  Supplements:   { skuPrefix: "SUP", products: ["Whey Protein", "Multivitamin Pack", "Omega-3 Capsules", "Creatine Monohydrate", "Magnesium Glycinate"] },
  OfficeSupply:  { skuPrefix: "OFC", products: ["Ergonomic Chair", "Standing Desk", "Monitor Arm", "Mechanical Keyboard", "Webcam HD"] },
};

const CATEGORIES = Object.keys(PRODUCT_CATALOG) as Array<keyof typeof PRODUCT_CATALOG>;

/** Deterministic pseudo-random number generator (LCG). */
function createPrng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
}

/** Format a number as USD currency. */
function formatUSD(value: number): string {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(value);
}

// ─── Service ─────────────────────────────────────────────────

/**
 * `FinancialRiskService`
 *
 * Provides inventory-risk analytics for a multi-tenant platform:
 *  - Opportunity-loss calculation with a configurable Brand Loyalty Penalty
 *  - Deterministic simulated inventory data generation per tenant
 *
 * @example
 * ```ts
 * import { FinancialRiskService } from "./FinancialRiskService";
 *
 * const riskService = new FinancialRiskService({ brandLoyaltyPenaltyRate: 0.20 });
 *
 * const loss = riskService.calculateOpportunityLoss(49.99, 120, 7);
 * console.log(loss.totalLoss);   // 50389.99
 *
 * const items = riskService.generateSimulatedData("AcmeCorp", 10);
 * ```
 */
export class FinancialRiskService {
  // ── Configuration ──────────────────────────────────────────

  private readonly brandLoyaltyPenaltyRate: number;
  private readonly simulationSeed: number;

  constructor(config: FinancialRiskServiceConfig = {}) {
    const { brandLoyaltyPenaltyRate = 0.15, simulationSeed = 42 } = config;

    if (brandLoyaltyPenaltyRate < 0 || brandLoyaltyPenaltyRate > 1) {
      throw new RangeError(
        `brandLoyaltyPenaltyRate must be between 0 and 1, received ${brandLoyaltyPenaltyRate}.`
      );
    }

    this.brandLoyaltyPenaltyRate = brandLoyaltyPenaltyRate;
    this.simulationSeed = simulationSeed;
  }

  // ── Public Methods ─────────────────────────────────────────

  /**
   * Calculates the opportunity loss during a stockout event.
   *
   * **Formula**
   * ```
   * baseLoss            = price × avgDailySales × leadTime
   * brandLoyaltyPenalty = baseLoss × brandLoyaltyPenaltyRate
   * totalLoss           = baseLoss + brandLoyaltyPenalty
   * ```
   *
   * @param price         – Unit selling price (USD). Must be > 0.
   * @param avgDailySales – Average units sold per day. Must be ≥ 0.
   * @param leadTime      – Supplier lead time in days. Must be ≥ 0.
   * @returns             `OpportunityLossResult` with full breakdown.
   */
  public calculateOpportunityLoss(
    price: number,
    avgDailySales: number,
    leadTime: number
  ): OpportunityLossResult {
    this.validatePositive("price", price);
    this.validateNonNegative("avgDailySales", avgDailySales);
    this.validateNonNegative("leadTime", leadTime);

    const baseLoss            = price * avgDailySales * leadTime;
    const brandLoyaltyPenalty = baseLoss * this.brandLoyaltyPenaltyRate;
    const totalLoss           = baseLoss + brandLoyaltyPenalty;

    return {
      baseLoss,
      brandLoyaltyPenalty,
      brandLoyaltyPenaltyRate: this.brandLoyaltyPenaltyRate,
      totalLoss,
      summary: [
        `Base loss (${formatUSD(price)} × ${avgDailySales} units/day × ${leadTime} days): ${formatUSD(baseLoss)}.`,
        `Brand Loyalty Penalty (${(this.brandLoyaltyPenaltyRate * 100).toFixed(1)}%): ${formatUSD(brandLoyaltyPenalty)}.`,
        `Total Opportunity Loss: ${formatUSD(totalLoss)}.`,
      ].join(" "),
    };
  }

  /**
   * Generates a deterministic list of simulated `InventoryItem` records
   * for the given tenant company.  The same `companyName` + `count` always
   * produces identical output (useful for tests and demos).
   *
   * @param companyName – Tenant identifier embedded in every item.
   * @param count       – Number of items to generate (default: 20, max: 200).
   * @returns           Array of fully-typed `InventoryItem` objects.
   */
  public generateSimulatedData(companyName: string, count: number = 20): InventoryItem[] {
    if (!companyName?.trim()) {
      throw new Error("companyName must be a non-empty string.");
    }
    const clampedCount = Math.min(Math.max(1, Math.floor(count)), 200);

    // Derive a seed from both the global seed and the company name so that
    // two tenants always receive different (but reproducible) datasets.
    const companySeed = this.hashString(companyName) ^ this.simulationSeed;
    const rand = createPrng(companySeed);

    return Array.from({ length: clampedCount }, (_, index) => {
      const category   = CATEGORIES[Math.floor(rand() * CATEGORIES.length)];
      const catalog    = PRODUCT_CATALOG[category];
      const productName = catalog.products[Math.floor(rand() * catalog.products.length)];
      const sku         = `${catalog.skuPrefix}-${String(index + 1).padStart(4, "0")}`;

      const price         = parseFloat((5 + rand() * 495).toFixed(2));      // $5 – $500
      const avgDailySales = parseFloat((1 + rand() * 99).toFixed(1));       // 1 – 100 units/day
      const leadTime      = Math.floor(1 + rand() * 29);                    // 1 – 30 days
      const reorderPoint  = Math.floor(avgDailySales * leadTime * 1.2);     // safety-stock heuristic
      const currentStock  = Math.floor(rand() * reorderPoint * 2.5);        // 0 – 2.5× reorder point

      return {
        id:           `${companyName.toLowerCase().replace(/\s+/g, "-")}-${sku}`,
        companyName,
        sku,
        productName,
        category,
        currentStock,
        reorderPoint,
        price,
        avgDailySales,
        leadTime,
      } satisfies InventoryItem;
    });
  }

  // ── Private Utilities ──────────────────────────────────────

  /** Simple djb2-style hash for reproducible per-tenant seeds. */
  private hashString(str: string): number {
    let hash = 5381;
    for (let i = 0; i < str.length; i++) {
      hash = ((hash << 5) + hash) ^ str.charCodeAt(i);
      hash >>>= 0; // keep unsigned 32-bit
    }
    return hash;
  }

  private validatePositive(name: string, value: number): void {
    if (!Number.isFinite(value) || value <= 0) {
      throw new RangeError(`${name} must be a finite positive number, received ${value}.`);
    }
  }

  private validateNonNegative(name: string, value: number): void {
    if (!Number.isFinite(value) || value < 0) {
      throw new RangeError(`${name} must be a finite non-negative number, received ${value}.`);
    }
  }
}

// ─── Default Export ───────────────────────────────────────────
export default FinancialRiskService;