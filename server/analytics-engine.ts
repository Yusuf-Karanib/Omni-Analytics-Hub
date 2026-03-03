import type { InventoryItem, InsertAnalyticsResult } from "@shared/schema";

export interface AnalyticsConfig {
  dndCostPerDay?: number;
  stockoutPenaltyMultiplier?: number;
}

const DEFAULT_CONFIG: Required<AnalyticsConfig> = {
  dndCostPerDay: 150,
  stockoutPenaltyMultiplier: 1.5,
};

export class UniversalAnalyticsEngine {
  private config: Required<AnalyticsConfig>;

  constructor(config: AnalyticsConfig = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  computeAnalytics(
    items: InventoryItem[],
    tenantId: string,
    datasetId: string
  ): InsertAnalyticsResult {
    const stockoutRiskCount = items.filter(
      (item) => item.quantity <= item.reorderPoint
    ).length;

    const totalInventoryValue = items.reduce(
      (sum, item) => sum + item.quantity * item.unitCost,
      0
    );

    const estimatedDndCost = this.calculateDndCosts(items);
    const avgLeadTime = this.calculateAvgLeadTime(items);
    const healthScore = this.calculateHealthScore(items, stockoutRiskCount);
    const riskBreakdown = this.buildRiskBreakdown(items);

    return {
      tenantId,
      datasetId,
      stockoutRiskCount,
      totalInventoryValue,
      estimatedDndCost,
      avgLeadTime,
      healthScore,
      riskBreakdown,
    };
  }

  private calculateDndCosts(items: InventoryItem[]): number {
    return items.reduce((total, item) => {
      if (item.quantity <= item.reorderPoint && item.leadTimeDays > 0) {
        const daysAtRisk = Math.max(0, item.leadTimeDays - 3);
        total += daysAtRisk * this.config.dndCostPerDay * this.config.stockoutPenaltyMultiplier;
      }
      return total;
    }, 0);
  }

  private calculateAvgLeadTime(items: InventoryItem[]): number {
    const withLeadTime = items.filter((i) => i.leadTimeDays > 0);
    if (withLeadTime.length === 0) return 0;
    return withLeadTime.reduce((sum, i) => sum + i.leadTimeDays, 0) / withLeadTime.length;
  }

  private calculateHealthScore(
    items: InventoryItem[],
    stockoutRiskCount: number
  ): number {
    if (items.length === 0) return 100;

    const stockoutRatio = stockoutRiskCount / items.length;
    const criticalCount = items.filter((i) => i.quantity === 0).length;
    const criticalRatio = criticalCount / items.length;

    let score = 100;
    score -= stockoutRatio * 40;
    score -= criticalRatio * 30;

    const avgDaysOfStock = items.reduce((sum, i) => {
      if (i.demandRate > 0) {
        return sum + i.quantity / i.demandRate;
      }
      return sum;
    }, 0) / Math.max(items.filter((i) => i.demandRate > 0).length, 1);

    if (avgDaysOfStock < 7) score -= 15;
    else if (avgDaysOfStock < 14) score -= 5;

    return Math.max(0, Math.min(100, score));
  }

  private buildRiskBreakdown(items: InventoryItem[]) {
    const critical = items.filter((i) => i.quantity === 0);
    const atRisk = items.filter((i) => i.quantity > 0 && i.quantity <= i.reorderPoint);
    const healthy = items.filter((i) => i.quantity > i.reorderPoint);

    return {
      critical: critical.length,
      atRisk: atRisk.length,
      healthy: healthy.length,
      categories: items.reduce((acc, item) => {
        const cat = item.category || "Uncategorized";
        if (!acc[cat]) acc[cat] = { total: 0, atRisk: 0, value: 0 };
        acc[cat].total += 1;
        acc[cat].value += item.quantity * item.unitCost;
        if (item.quantity <= item.reorderPoint) acc[cat].atRisk += 1;
        return acc;
      }, {} as Record<string, { total: number; atRisk: number; value: number }>),
    };
  }

  updateConfig(newConfig: Partial<AnalyticsConfig>): void {
    this.config = { ...this.config, ...newConfig };
  }

  getConfig(): Required<AnalyticsConfig> {
    return { ...this.config };
  }
}

export const analyticsEngine = new UniversalAnalyticsEngine();
