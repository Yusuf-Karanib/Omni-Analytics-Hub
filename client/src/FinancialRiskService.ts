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

/** Scenario label describing the severity of a market risk event. */
export type RiskScenarioLabel = "Minimal" | "Low" | "Moderate" | "High" | "Severe" | "Critical";

/** Per-item result produced by `applyMarketRisk`. */
export interface MarketRiskItemResult {
  /** Reference to the original inventory item. */
  item: InventoryItem;

  /** Original lead time before the risk multiplier was applied (days). */
  originalLeadTime: number;

  /** Scaled lead time after applying the risk factor (days, rounded up). */
  adjustedLeadTime: number;

  /** Opportunity-loss calculated with the original lead time. */
  baselineLoss: OpportunityLossResult;

  /** Opportunity-loss re-calculated with the adjusted lead time. */
  adjustedLoss: OpportunityLossResult;

  /** Additional loss caused solely by the risk event (AED-aware display value in USD). */
  incrementalLoss: number;
}

/** Aggregate result returned by `applyMarketRisk`. */
export interface MarketRiskResult {
  /** The multiplier that was applied (e.g. 1.5 = 50 % longer lead time). */
  riskFactor: number;

  /** Human-readable scenario classification. */
  scenarioLabel: RiskScenarioLabel;

  /** Per-item breakdown of baseline vs. adjusted losses. */
  items: MarketRiskItemResult[];

  /** Sum of all baseline total losses across the portfolio. */
  portfolioBaselineLoss: number;

  /** Sum of all adjusted total losses across the portfolio. */
  portfolioAdjustedLoss: number;

  /** portfolioAdjustedLoss − portfolioBaselineLoss */
  portfolioIncrementalLoss: number;

  /** Percentage increase in portfolio loss driven by the risk event. */
  portfolioLossIncreasePercent: number;

  /** Human-readable executive summary of the risk scenario. */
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
 *  - Market-risk simulation via `applyMarketRisk` (port delays, shipping crises, etc.)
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

  /**
   * Applies a market-risk multiplier to a portfolio of inventory items,
   * modelling disruption events such as port delays, shipping crises, or
   * supplier strikes that lengthen supplier lead times.
   *
   * For every item the method:
   *  1. Scales `leadTime` by `riskFactor` (ceiling-rounded to whole days).
   *  2. Re-runs `calculateOpportunityLoss` with the adjusted lead time.
   *  3. Computes the incremental loss attributable to the risk event.
   *
   * **Risk factor guidance**
   * | riskFactor | Scenario example                  |
   * |-----------|-----------------------------------|
   * | 1.0        | No disruption (baseline)          |
   * | 1.2        | Minor congestion (+20 % delay)    |
   * | 1.5        | Regional port strike (+50 %)      |
   * | 2.0        | Major shipping crisis (×2 delay)  |
   * | 3.0+       | Severe / force-majeure event      |
   *
   * @param items      – Array of `InventoryItem` objects (e.g. from `generateSimulatedData`).
   * @param riskFactor – Multiplier applied to each item's `leadTime`. Must be ≥ 1.0.
   * @returns          `MarketRiskResult` with per-item and aggregate breakdowns.
   */
  public applyMarketRisk(items: InventoryItem[], riskFactor: number): MarketRiskResult {
    if (!Array.isArray(items) || items.length === 0) {
      throw new Error("items must be a non-empty array of InventoryItem objects.");
    }
    if (!Number.isFinite(riskFactor) || riskFactor < 1) {
      throw new RangeError(
        `riskFactor must be a finite number ≥ 1.0, received ${riskFactor}.`
      );
    }

    const riskItems: MarketRiskItemResult[] = items.map((item) => {
      const originalLeadTime  = item.leadTime;
      const adjustedLeadTime  = Math.ceil(originalLeadTime * riskFactor);

      const baselineLoss = this.calculateOpportunityLoss(
        item.price, item.avgDailySales, originalLeadTime
      );
      const adjustedLoss = this.calculateOpportunityLoss(
        item.price, item.avgDailySales, adjustedLeadTime
      );

      return {
        item,
        originalLeadTime,
        adjustedLeadTime,
        baselineLoss,
        adjustedLoss,
        incrementalLoss: adjustedLoss.totalLoss - baselineLoss.totalLoss,
      };
    });

    const portfolioBaselineLoss  = riskItems.reduce((s, r) => s + r.baselineLoss.totalLoss,  0);
    const portfolioAdjustedLoss  = riskItems.reduce((s, r) => s + r.adjustedLoss.totalLoss,  0);
    const portfolioIncrementalLoss = portfolioAdjustedLoss - portfolioBaselineLoss;
    const portfolioLossIncreasePercent =
      portfolioBaselineLoss > 0
        ? parseFloat(((portfolioIncrementalLoss / portfolioBaselineLoss) * 100).toFixed(2))
        : 0;

    const scenarioLabel = this.classifyRiskScenario(riskFactor);

    return {
      riskFactor,
      scenarioLabel,
      items: riskItems,
      portfolioBaselineLoss,
      portfolioAdjustedLoss,
      portfolioIncrementalLoss,
      portfolioLossIncreasePercent,
      summary: [
        `[${scenarioLabel} Risk — ×${riskFactor} multiplier]`,
        `Analysed ${items.length} item(s).`,
        `Portfolio baseline loss: ${formatUSD(portfolioBaselineLoss)}.`,
        `Portfolio loss under risk scenario: ${formatUSD(portfolioAdjustedLoss)}.`,
        `Incremental exposure: ${formatUSD(portfolioIncrementalLoss)}`,
        `(+${portfolioLossIncreasePercent}% increase).`,
      ].join(" "),
    };
  }

  // ── Private Utilities ──────────────────────────────────────

  /** Maps a numeric risk factor to a human-readable scenario label. */
  private classifyRiskScenario(riskFactor: number): RiskScenarioLabel {
    if (riskFactor < 1.1)  return "Minimal";
    if (riskFactor < 1.25) return "Low";
    if (riskFactor < 1.5)  return "Moderate";
    if (riskFactor < 2.0)  return "High";
    if (riskFactor < 3.0)  return "Severe";
    return "Critical";
  }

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