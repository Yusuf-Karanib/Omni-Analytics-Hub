import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  TrendingDown,
  DollarSign,
  AlertTriangle,
  Clock,
  ShieldCheck,
  Package,
  BarChart3,
  FileText,
  ChevronDown,
  ChevronUp,
  ArrowUpDown,
  Search,
  BrainCircuit,
  Briefcase,
  Sparkles,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
  AreaChart,
  Area,
} from "recharts";
import { FinancialRiskService } from "@/FinancialRiskService";
import type { AnalyticsResult, InventoryItem, Tenant } from "@shared/schema";

const USD_TO_AED = 3.6725;

function formatAED(value: number): string {
  return new Intl.NumberFormat("en-AE", {
    style: "currency",
    currency: "AED",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

interface FinancialInsightsProps {
  tenant: Tenant | null;
  crisisMode?: boolean;
}

function MetricCard({
  title,
  value,
  subtitle,
  icon: Icon,
  testId,
}: {
  title: string;
  value: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
  trend?: "up" | "down" | "neutral";
  testId: string;
}) {
  return (
    <Card>
      <CardContent className="py-5">
        <div className="flex items-start justify-between gap-1">
          <div className="space-y-1">
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">{title}</p>
            <p className="text-2xl font-bold tracking-tight" data-testid={testId}>{value}</p>
            <p className="text-xs text-muted-foreground">{subtitle}</p>
          </div>
          <div className="flex h-9 w-9 items-center justify-center rounded-md bg-primary/10 flex-shrink-0">
            <Icon className="h-4 w-4 text-primary" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

const CHART_COLORS = [
  "hsl(217, 91%, 60%)",
  "hsl(173, 58%, 39%)",
  "hsl(43, 74%, 49%)",
  "hsl(27, 87%, 55%)",
  "hsl(197, 37%, 40%)",
];

type SortField = "productName" | "currentStock" | "priceAED" | "totalLossAED";
type SortDirection = "asc" | "desc";

function generateAIInsights(
  simulatedReport: Array<{
    productName: string;
    category: string;
    currentStock: number;
    reorderPoint: number;
    totalLossAED: number;
  }>
) {
  const atRiskItems = simulatedReport
    .filter((r) => r.currentStock <= r.reorderPoint)
    .sort((a, b) => b.totalLossAED - a.totalLossAED);

  if (atRiskItems.length === 0) {
    return {
      severity: "low" as const,
      line1: "All product lines are currently above reorder thresholds. No immediate stock-out risk detected across the portfolio.",
      line2: "Continue monitoring demand patterns and maintain current replenishment cadence to preserve this healthy position.",
    };
  }

  const topRiskItem = atRiskItems[0];
  const topCategory = atRiskItems.reduce((acc, item) => {
    acc[item.category] = (acc[item.category] || 0) + item.totalLossAED;
    return acc;
  }, {} as Record<string, number>);
  const worstCategory = Object.entries(topCategory).sort(([, a], [, b]) => b - a)[0];
  const criticalCount = atRiskItems.filter((r) => r.currentStock === 0).length;

  const line1 = criticalCount > 0
    ? `Warning: ${topRiskItem.productName} stock-outs are projected to cost ${formatAED(topRiskItem.totalLossAED)} during the current lead-time window. ${criticalCount} SKU${criticalCount > 1 ? "s" : ""} at zero inventory require emergency procurement action.`
    : `Caution: ${topRiskItem.productName} is approaching critical stock levels with an estimated exposure of ${formatAED(topRiskItem.totalLossAED)}. Current inventory will not sustain demand through the supplier lead time.`;

  const totalAtRiskLoss = atRiskItems.reduce((s, r) => s + r.totalLossAED, 0);
  const line2 = `The ${worstCategory[0]} category accounts for ${formatAED(worstCategory[1])} in projected losses. Immediate reorder of ${atRiskItems.length} at-risk SKU${atRiskItems.length > 1 ? "s" : ""} is recommended to prevent ${formatAED(totalAtRiskLoss)} in aggregate opportunity loss.`;

  return {
    severity: (criticalCount > 0 ? "critical" : "warning") as "critical" | "warning",
    line1,
    line2,
  };
}

export default function FinancialInsights({ tenant, crisisMode = false }: FinancialInsightsProps) {
  const [sortField, setSortField] = useState<SortField>("totalLossAED");
  const [sortDirection, setSortDirection] = useState<SortDirection>("desc");
  const [showAllRows, setShowAllRows] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const { data: analytics, isLoading: analyticsLoading } = useQuery<AnalyticsResult | null>({
    queryKey: ["/api/analytics", tenant?.id],
    enabled: !!tenant,
  });

  const { data: items = [], isLoading: itemsLoading } = useQuery<InventoryItem[]>({
    queryKey: ["/api/inventory", tenant?.id],
    enabled: !!tenant,
  });

  const riskService = useMemo(() => new FinancialRiskService({ brandLoyaltyPenaltyRate: 0.15 }), []);

  const baseSimItems = useMemo(() => {
    if (!tenant) return [];
    return riskService.generateSimulatedData(tenant.name, 20);
  }, [tenant, riskService]);

  const crisisRiskResult = useMemo(() => {
    if (!crisisMode || baseSimItems.length === 0) return null;
    return riskService.applyMarketRisk(baseSimItems, 1.5);
  }, [crisisMode, baseSimItems, riskService]);

  const simulatedReport = useMemo(() => {
    if (baseSimItems.length === 0) return [];

    if (crisisMode && crisisRiskResult) {
      return crisisRiskResult.items.map((ri) => ({
        ...ri.item,
        priceAED: ri.item.price * USD_TO_AED,
        baseLossAED: ri.adjustedLoss.baseLoss * USD_TO_AED,
        penaltyAED: ri.adjustedLoss.brandLoyaltyPenalty * USD_TO_AED,
        totalLossAED: ri.adjustedLoss.totalLoss * USD_TO_AED,
        penaltyRate: ri.adjustedLoss.brandLoyaltyPenaltyRate,
        baselineTotalLossAED: ri.baselineLoss.totalLoss * USD_TO_AED,
        incrementalLossAED: ri.incrementalLoss * USD_TO_AED,
        adjustedLeadTime: ri.adjustedLeadTime,
      }));
    }

    return baseSimItems.map((item) => {
      const loss = riskService.calculateOpportunityLoss(item.price, item.avgDailySales, item.leadTime);
      return {
        ...item,
        priceAED: item.price * USD_TO_AED,
        baseLossAED: loss.baseLoss * USD_TO_AED,
        penaltyAED: loss.brandLoyaltyPenalty * USD_TO_AED,
        totalLossAED: loss.totalLoss * USD_TO_AED,
        penaltyRate: loss.brandLoyaltyPenaltyRate,
        baselineTotalLossAED: undefined as number | undefined,
        incrementalLossAED: undefined as number | undefined,
        adjustedLeadTime: undefined as number | undefined,
      };
    });
  }, [baseSimItems, crisisMode, crisisRiskResult, riskService]);

  const filteredReport = useMemo(() => {
    if (!searchQuery.trim()) return simulatedReport;
    const q = searchQuery.toLowerCase();
    return simulatedReport.filter(
      (r) =>
        r.productName.toLowerCase().includes(q) ||
        r.sku.toLowerCase().includes(q) ||
        r.category.toLowerCase().includes(q)
    );
  }, [simulatedReport, searchQuery]);

  const sortedReport = useMemo(() => {
    return [...filteredReport].sort((a, b) => {
      const aVal = a[sortField];
      const bVal = b[sortField];
      if (typeof aVal === "string" && typeof bVal === "string") {
        return sortDirection === "asc" ? aVal.localeCompare(bVal) : bVal.localeCompare(aVal);
      }
      const numA = Number(aVal);
      const numB = Number(bVal);
      return sortDirection === "asc" ? numA - numB : numB - numA;
    });
  }, [filteredReport, sortField, sortDirection]);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortDirection("desc");
    }
  };

  const displayedRows = showAllRows ? sortedReport : sortedReport.slice(0, 10);

  const totalOpportunityLossAED = simulatedReport.reduce((sum, r) => sum + r.totalLossAED, 0);
  const totalBaseLossAED = simulatedReport.reduce((sum, r) => sum + r.baseLossAED, 0);
  const totalPenaltyAED = simulatedReport.reduce((sum, r) => sum + r.penaltyAED, 0);
  const highRiskCount = simulatedReport.filter((r) => r.currentStock <= r.reorderPoint).length;

  const aiInsights = useMemo(() => generateAIInsights(simulatedReport), [simulatedReport]);

  if (!tenant) {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-4 p-8" data-testid="empty-state-insights">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-muted">
          <BarChart3 className="h-8 w-8 text-muted-foreground" />
        </div>
        <h2 className="text-xl font-semibold">Select a Tenant</h2>
        <p className="text-muted-foreground text-center max-w-md">
          Choose a tenant from the sidebar to view financial analytics and risk assessments.
        </p>
      </div>
    );
  }

  const isLoading = analyticsLoading || itemsLoading;

  if (isLoading) {
    return (
      <div className="p-6 space-y-6">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-44" />
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-28" />)}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Skeleton className="h-72" />
          <Skeleton className="h-72" />
        </div>
      </div>
    );
  }

  const categoryData = items.reduce((acc, item) => {
    const cat = item.category || "Uncategorized";
    const existing = acc.find((d) => d.name === cat);
    if (existing) {
      existing.value += item.quantity * item.unitCost;
      existing.count += 1;
    } else {
      acc.push({ name: cat, value: item.quantity * item.unitCost, count: 1 });
    }
    return acc;
  }, [] as { name: string; value: number; count: number }[]);

  const stockoutItems = items.filter((item) => item.quantity <= item.reorderPoint);
  const riskDistribution = [
    { name: "Critical", value: items.filter((i) => i.quantity === 0).length, fill: "hsl(0, 84%, 45%)" },
    { name: "At Risk", value: items.filter((i) => i.quantity > 0 && i.quantity <= i.reorderPoint).length, fill: "hsl(43, 74%, 49%)" },
    { name: "Healthy", value: items.filter((i) => i.quantity > i.reorderPoint).length, fill: "hsl(173, 58%, 39%)" },
  ].filter((d) => d.value > 0);

  const leadTimeData = items
    .filter((i) => i.leadTimeDays > 0)
    .reduce((acc, item) => {
      const range = item.leadTimeDays <= 7 ? "0-7 days" :
        item.leadTimeDays <= 14 ? "8-14 days" :
        item.leadTimeDays <= 30 ? "15-30 days" : "30+ days";
      const existing = acc.find((d) => d.range === range);
      if (existing) existing.count += 1;
      else acc.push({ range, count: 1 });
      return acc;
    }, [] as { range: string; count: number }[]);

  const healthScore = analytics?.healthScore ?? 0;

  const SortableHeader = ({ field, children, className }: { field: SortField; children: React.ReactNode; className?: string }) => (
    <TableHead
      className={`cursor-pointer select-none whitespace-nowrap ${className || ""}`}
      onClick={() => handleSort(field)}
    >
      <div className="flex items-center gap-1">
        {children}
        {sortField === field ? (
          sortDirection === "asc" ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />
        ) : (
          <ArrowUpDown className="h-3 w-3 text-muted-foreground/40" />
        )}
      </div>
    </TableHead>
  );

  const insightBorderColor = crisisMode
    ? "border-destructive/50"
    : aiInsights.severity === "critical"
      ? "border-destructive/30"
      : aiInsights.severity === "warning"
        ? "border-amber-500/30"
        : "border-emerald-500/30";

  const insightBgColor = crisisMode
    ? "bg-destructive/5 dark:bg-destructive/10"
    : aiInsights.severity === "critical"
      ? "bg-destructive/5 dark:bg-destructive/10"
      : aiInsights.severity === "warning"
        ? "bg-amber-500/5 dark:bg-amber-500/10"
        : "bg-emerald-500/5 dark:bg-emerald-500/10";

  const insightAccent = crisisMode
    ? "text-destructive"
    : aiInsights.severity === "critical"
      ? "text-destructive"
      : aiInsights.severity === "warning"
        ? "text-amber-600 dark:text-amber-400"
        : "text-emerald-600 dark:text-emerald-400";

  return (
    <div className="p-6 space-y-6" data-testid="page-financial-insights">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight" data-testid="text-insights-title">Financial Insights</h1>
        <p className="text-muted-foreground mt-1">
          Risk analysis and financial metrics for {tenant.name}
        </p>
      </div>

      <Card className={`border-l-0 border-r-0 border-t-0 border-b-2 ${insightBorderColor} ${insightBgColor} rounded-md`} data-testid="card-ceo-briefing">
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <CardTitle className="text-base flex items-center gap-2">
              <Briefcase className="h-4 w-4" />
              CEO Briefing
            </CardTitle>
            <div className="flex items-center gap-2 flex-wrap">
              {crisisMode && (
                <Badge variant="destructive" className="animate-pulse" data-testid="badge-crisis-mode">
                  <AlertTriangle className="h-3 w-3 mr-1" />
                  Crisis Simulation Active
                </Badge>
              )}
              <Badge variant={crisisMode ? "destructive" : aiInsights.severity === "critical" ? "destructive" : aiInsights.severity === "warning" ? "outline" : "secondary"} data-testid="badge-severity">
                {crisisMode ? "Immediate Action Required" : aiInsights.severity === "critical" ? "Immediate Action Required" : aiInsights.severity === "warning" ? "Attention Needed" : "All Clear"}
              </Badge>
              <Badge variant="outline" className="text-xs font-mono">AED</Badge>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className={`grid gap-4 ${crisisMode ? "grid-cols-2 lg:grid-cols-5" : "grid-cols-2 lg:grid-cols-4"}`}>
            <div className="space-y-1">
              <p className="text-xs text-muted-foreground uppercase tracking-wider">Total Potential Loss</p>
              <p className={`text-xl font-bold ${insightAccent} ${crisisMode ? "transition-colors duration-300" : ""}`} data-testid="text-ceo-total-loss">{formatAED(totalOpportunityLossAED)}</p>
            </div>
            <div className="space-y-1">
              <p className="text-xs text-muted-foreground uppercase tracking-wider">Base Revenue Exposure</p>
              <p className={`text-xl font-semibold ${crisisMode ? "text-destructive" : ""}`} data-testid="text-ceo-base-loss">{formatAED(totalBaseLossAED)}</p>
            </div>
            <div className="space-y-1">
              <p className="text-xs text-muted-foreground uppercase tracking-wider">Brand Loyalty Penalty</p>
              <p className={`text-xl font-semibold ${crisisMode ? "text-destructive" : ""}`} data-testid="text-ceo-penalty">{formatAED(totalPenaltyAED)}</p>
            </div>
            {crisisMode && crisisRiskResult && (
              <div className="space-y-1">
                <p className="text-xs text-muted-foreground uppercase tracking-wider">Crisis Increment</p>
                <p className="text-xl font-bold text-destructive" data-testid="text-ceo-crisis-increment">+{formatAED(crisisRiskResult.portfolioIncrementalLoss * USD_TO_AED)}</p>
                <p className="text-[10px] text-destructive/70">+{crisisRiskResult.portfolioLossIncreasePercent}% vs baseline</p>
              </div>
            )}
            <div className="space-y-1">
              <p className="text-xs text-muted-foreground uppercase tracking-wider">SKUs at Risk</p>
              <p className={`text-xl font-semibold ${crisisMode ? "text-destructive" : ""}`} data-testid="text-ceo-risk-count">{highRiskCount} <span className="text-sm font-normal text-muted-foreground">of {simulatedReport.length}</span></p>
            </div>
          </div>

          <Separator />

          <div className="flex gap-3 items-start" data-testid="ai-insight-block">
            <div className={`flex h-8 w-8 items-center justify-center rounded-md flex-shrink-0 ${aiInsights.severity === "critical" ? "bg-destructive/15" : aiInsights.severity === "warning" ? "bg-amber-500/15" : "bg-emerald-500/15"}`}>
              <Sparkles className={`h-4 w-4 ${insightAccent}`} />
            </div>
            <div className="space-y-1.5 min-w-0">
              <p className="text-xs font-semibold uppercase tracking-wider flex items-center gap-1.5">
                <BrainCircuit className="h-3 w-3" />
                AI Insight
              </p>
              <p className="text-sm leading-relaxed" data-testid="text-ai-insight-1">{aiInsights.line1}</p>
              <p className="text-sm leading-relaxed text-muted-foreground" data-testid="text-ai-insight-2">{aiInsights.line2}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        <MetricCard
          title="Total Inventory Value"
          value={`$${(analytics?.totalInventoryValue ?? 0).toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`}
          subtitle={`${items.length} total SKUs tracked`}
          icon={DollarSign}
          testId="text-total-value"
        />
        <MetricCard
          title="Stock-Out Risk Items"
          value={String(analytics?.stockoutRiskCount ?? stockoutItems.length)}
          subtitle="Below reorder point"
          icon={AlertTriangle}
          trend="down"
          testId="text-stockout-count"
        />
        <MetricCard
          title="Est. D&D Costs"
          value={`$${(analytics?.estimatedDndCost ?? 0).toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`}
          subtitle="Detention & demurrage"
          icon={TrendingDown}
          testId="text-dnd-cost"
        />
        <MetricCard
          title="Avg Lead Time"
          value={`${(analytics?.avgLeadTime ?? 0).toFixed(1)} days`}
          subtitle="Across all suppliers"
          icon={Clock}
          testId="text-avg-lead-time"
        />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <Card className="xl:col-span-1">
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <ShieldCheck className="h-4 w-4" />
              Health Score
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="text-center py-4">
              <p className="text-5xl font-bold tracking-tighter" data-testid="text-health-score">
                {healthScore.toFixed(0)}
              </p>
              <p className="text-sm text-muted-foreground mt-1">out of 100</p>
            </div>
            <Progress value={healthScore} className="h-2" />
            <div className="grid grid-cols-3 gap-2 text-center pt-2">
              {riskDistribution.map((d) => (
                <div key={d.name}>
                  <p className="text-lg font-semibold">{d.value}</p>
                  <p className="text-xs text-muted-foreground">{d.name}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card className="xl:col-span-2">
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <Package className="h-4 w-4" />
              Inventory Value by Category
            </CardTitle>
          </CardHeader>
          <CardContent>
            {categoryData.length === 0 ? (
              <div className="flex items-center justify-center h-56 text-muted-foreground text-sm">
                No category data available
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={240}>
                <BarChart data={categoryData} margin={{ top: 5, right: 5, bottom: 5, left: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" />
                  <YAxis tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`} />
                  <Tooltip
                    formatter={(value: number) => [`$${value.toLocaleString(undefined, { minimumFractionDigits: 2 })}`, "Value"]}
                    contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: "6px", fontSize: "12px" }}
                    labelStyle={{ color: "hsl(var(--foreground))" }}
                  />
                  <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                    {categoryData.map((_, index) => (
                      <Cell key={index} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Risk Distribution</CardTitle>
          </CardHeader>
          <CardContent>
            {riskDistribution.length === 0 ? (
              <div className="flex items-center justify-center h-56 text-muted-foreground text-sm">
                No risk data available
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={240}>
                <PieChart>
                  <Pie data={riskDistribution} cx="50%" cy="50%" innerRadius={50} outerRadius={80} paddingAngle={3} dataKey="value">
                    {riskDistribution.map((entry, index) => (
                      <Cell key={index} fill={entry.fill} />
                    ))}
                  </Pie>
                  <Legend iconSize={8} wrapperStyle={{ fontSize: "12px" }} />
                  <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: "6px", fontSize: "12px" }} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Lead Time Distribution</CardTitle>
          </CardHeader>
          <CardContent>
            {leadTimeData.length === 0 ? (
              <div className="flex items-center justify-center h-56 text-muted-foreground text-sm">
                No lead time data available
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={240}>
                <AreaChart data={leadTimeData} margin={{ top: 5, right: 5, bottom: 5, left: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="range" tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" />
                  <YAxis tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" />
                  <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: "6px", fontSize: "12px" }} />
                  <Area type="monotone" dataKey="count" stroke="hsl(217, 91%, 60%)" fill="hsl(217, 91%, 60%)" fillOpacity={0.15} strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      <Card data-testid="card-opportunity-loss-report">
        <CardHeader className="pb-3">
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div className="space-y-1">
              <CardTitle className="text-base flex items-center gap-2">
                <FileText className="h-4 w-4" />
                Opportunity Loss Report
              </CardTitle>
              <p className={`text-xs ${crisisMode ? "text-destructive/70" : "text-muted-foreground"}`}>
                Simulated stock-out opportunity cost analysis | Brand Loyalty Penalty: 15% | Currency: AED{crisisMode ? " | Risk Factor: 1.5x" : ""}
              </p>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              type="search"
              placeholder="Search by product name, SKU, or category..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9"
              data-testid="input-search-products"
            />
          </div>

          <div className="rounded-md border" data-testid="table-opportunity-loss">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/30">
                  <SortableHeader field="productName">Product Name</SortableHeader>
                  <SortableHeader field="currentStock">Current Stock</SortableHeader>
                  <SortableHeader field="priceAED" className="text-right">
                    <span className="ml-auto">Unit Price (AED)</span>
                  </SortableHeader>
                  <SortableHeader field="totalLossAED" className="text-right">
                    <span className="ml-auto">Opportunity Loss (AED)</span>
                  </SortableHeader>
                  <TableHead className="text-center">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {displayedRows.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                      {searchQuery ? "No products match your search." : "No data available."}
                    </TableCell>
                  </TableRow>
                ) : (
                  displayedRows.map((row) => {
                    const isAtRisk = row.currentStock <= row.reorderPoint;
                    const isCritical = row.currentStock === 0;
                    return (
                      <TableRow
                        key={row.id}
                        className={isCritical ? "bg-destructive/5" : isAtRisk ? "bg-amber-500/5" : ""}
                        data-testid={`row-item-${row.sku}`}
                      >
                        <TableCell>
                          <div className="min-w-0">
                            <p className="font-medium truncate max-w-[220px]" data-testid={`text-product-name-${row.sku}`}>{row.productName}</p>
                            <p className="text-xs text-muted-foreground">{row.sku} / {row.category}</p>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <span className={`font-mono text-sm ${isCritical ? "text-destructive font-bold" : isAtRisk ? "text-amber-600 dark:text-amber-400 font-semibold" : ""}`}>
                              {row.currentStock.toLocaleString()}
                            </span>
                            {isAtRisk && (
                              <span className="text-xs text-muted-foreground">/ {row.reorderPoint.toLocaleString()}</span>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="text-right font-mono text-sm">{formatAED(row.priceAED)}</TableCell>
                        <TableCell className="text-right" data-testid={`text-total-loss-${row.sku}`}>
                          <span className={`font-mono text-sm font-semibold ${crisisMode ? "text-destructive" : isCritical ? "text-destructive" : isAtRisk ? "text-amber-600 dark:text-amber-400" : ""}`}>
                            {formatAED(row.totalLossAED)}
                          </span>
                          {crisisMode && row.incrementalLossAED != null && row.incrementalLossAED > 0 && (
                            <span className="block text-[10px] text-destructive/70 font-mono mt-0.5">
                              +{formatAED(row.incrementalLossAED)}
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="text-center">
                          {isCritical ? (
                            <Badge variant="destructive">Critical</Badge>
                          ) : isAtRisk ? (
                            <Badge variant="outline">At Risk</Badge>
                          ) : (
                            <Badge variant="secondary">OK</Badge>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>

          {sortedReport.length > 10 && (
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs text-muted-foreground">
                Showing {displayedRows.length} of {sortedReport.length} items{searchQuery ? ` matching "${searchQuery}"` : ""}
              </p>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowAllRows(!showAllRows)}
                data-testid="button-toggle-rows"
              >
                {showAllRows ? "Show Less" : `Show All ${sortedReport.length}`}
              </Button>
            </div>
          )}

          <div className="p-3 rounded-md bg-muted/40 space-y-1">
            <p className="text-xs font-medium">Report Methodology</p>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Opportunity Loss = Unit Price (USD) x Avg. Daily Sales x Lead Time (days), converted at USD/AED 3.6725.
              A 15% Brand Loyalty Penalty is applied to account for long-term customer attrition due to stock-out events.
              Data is generated deterministically per tenant for simulation and forecasting purposes.
            </p>
          </div>
        </CardContent>
      </Card>

      {stockoutItems.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-500" />
              Items at Stock-Out Risk
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left">
                    <th className="py-2 pr-4 font-medium text-muted-foreground">SKU</th>
                    <th className="py-2 pr-4 font-medium text-muted-foreground">Name</th>
                    <th className="py-2 pr-4 font-medium text-muted-foreground">Current Qty</th>
                    <th className="py-2 pr-4 font-medium text-muted-foreground">Reorder Point</th>
                    <th className="py-2 pr-4 font-medium text-muted-foreground">Risk Level</th>
                  </tr>
                </thead>
                <tbody>
                  {stockoutItems.slice(0, 10).map((item) => (
                    <tr key={item.id} className="border-b last:border-0">
                      <td className="py-2 pr-4 font-mono text-xs">{item.sku}</td>
                      <td className="py-2 pr-4">{item.name}</td>
                      <td className="py-2 pr-4">{item.quantity}</td>
                      <td className="py-2 pr-4">{item.reorderPoint}</td>
                      <td className="py-2 pr-4">
                        {item.quantity === 0 ? (
                          <Badge variant="destructive">Critical</Badge>
                        ) : (
                          <Badge variant="outline">At Risk</Badge>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
