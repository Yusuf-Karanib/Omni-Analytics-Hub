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
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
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
}

function MetricCard({
  title,
  value,
  subtitle,
  icon: Icon,
  trend,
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

type SortField = "sku" | "productName" | "category" | "currentStock" | "baseLossAED" | "penaltyAED" | "totalLossAED";
type SortDirection = "asc" | "desc";

export default function FinancialInsights({ tenant }: FinancialInsightsProps) {
  const [sortField, setSortField] = useState<SortField>("totalLossAED");
  const [sortDirection, setSortDirection] = useState<SortDirection>("desc");
  const [showAllRows, setShowAllRows] = useState(false);

  const { data: analytics, isLoading: analyticsLoading } = useQuery<AnalyticsResult | null>({
    queryKey: ["/api/analytics", tenant?.id],
    enabled: !!tenant,
  });

  const { data: items = [], isLoading: itemsLoading } = useQuery<InventoryItem[]>({
    queryKey: ["/api/inventory", tenant?.id],
    enabled: !!tenant,
  });

  const riskService = useMemo(() => new FinancialRiskService({ brandLoyaltyPenaltyRate: 0.15 }), []);

  const simulatedReport = useMemo(() => {
    if (!tenant) return [];
    const simItems = riskService.generateSimulatedData(tenant.name, 20);
    return simItems.map((item) => {
      const loss = riskService.calculateOpportunityLoss(item.price, item.avgDailySales, item.leadTime);
      return {
        ...item,
        baseLossAED: loss.baseLoss * USD_TO_AED,
        penaltyAED: loss.brandLoyaltyPenalty * USD_TO_AED,
        totalLossAED: loss.totalLoss * USD_TO_AED,
        penaltyRate: loss.brandLoyaltyPenaltyRate,
      };
    });
  }, [tenant, riskService]);

  const sortedReport = useMemo(() => {
    return [...simulatedReport].sort((a, b) => {
      const aVal = a[sortField];
      const bVal = b[sortField];
      if (typeof aVal === "string" && typeof bVal === "string") {
        return sortDirection === "asc" ? aVal.localeCompare(bVal) : bVal.localeCompare(aVal);
      }
      const numA = Number(aVal);
      const numB = Number(bVal);
      return sortDirection === "asc" ? numA - numB : numB - numA;
    });
  }, [simulatedReport, sortField, sortDirection]);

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

  const SortableHeader = ({ field, children }: { field: SortField; children: React.ReactNode }) => (
    <TableHead
      className="cursor-pointer select-none whitespace-nowrap"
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

  return (
    <div className="p-6 space-y-6" data-testid="page-financial-insights">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight" data-testid="text-insights-title">Financial Insights</h1>
        <p className="text-muted-foreground mt-1">
          Risk analysis and financial metrics for {tenant.name}
        </p>
      </div>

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
                  <Pie
                    data={riskDistribution}
                    cx="50%"
                    cy="50%"
                    innerRadius={50}
                    outerRadius={80}
                    paddingAngle={3}
                    dataKey="value"
                  >
                    {riskDistribution.map((entry, index) => (
                      <Cell key={index} fill={entry.fill} />
                    ))}
                  </Pie>
                  <Legend iconSize={8} wrapperStyle={{ fontSize: "12px" }} />
                  <Tooltip
                    contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: "6px", fontSize: "12px" }}
                  />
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
                  <Tooltip
                    contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: "6px", fontSize: "12px" }}
                  />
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
              <p className="text-xs text-muted-foreground">
                Simulated stock-out opportunity cost analysis for {tenant.name} | Brand Loyalty Penalty: 15%
              </p>
            </div>
            <Badge variant="outline" className="text-xs font-mono" data-testid="badge-currency">AED</Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="space-y-1">
              <p className="text-xs text-muted-foreground uppercase tracking-wider">Total Opportunity Loss</p>
              <p className="text-lg font-bold text-destructive" data-testid="text-total-opp-loss">{formatAED(totalOpportunityLossAED)}</p>
            </div>
            <div className="space-y-1">
              <p className="text-xs text-muted-foreground uppercase tracking-wider">Base Revenue Loss</p>
              <p className="text-lg font-semibold" data-testid="text-base-loss">{formatAED(totalBaseLossAED)}</p>
            </div>
            <div className="space-y-1">
              <p className="text-xs text-muted-foreground uppercase tracking-wider">Brand Loyalty Penalty</p>
              <p className="text-lg font-semibold" data-testid="text-total-penalty">{formatAED(totalPenaltyAED)}</p>
            </div>
            <div className="space-y-1">
              <p className="text-xs text-muted-foreground uppercase tracking-wider">High Risk Items</p>
              <p className="text-lg font-semibold" data-testid="text-sim-high-risk">{highRiskCount} of {simulatedReport.length}</p>
            </div>
          </div>

          <Separator />

          <div className="rounded-md border" data-testid="table-opportunity-loss">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/30">
                  <SortableHeader field="sku">SKU</SortableHeader>
                  <SortableHeader field="productName">Product</SortableHeader>
                  <SortableHeader field="category">Category</SortableHeader>
                  <SortableHeader field="currentStock">Stock</SortableHeader>
                  <TableHead className="whitespace-nowrap text-right">Lead Time</TableHead>
                  <TableHead className="whitespace-nowrap text-right">Demand/Day</TableHead>
                  <SortableHeader field="baseLossAED">
                    <span className="ml-auto">Base Loss (AED)</span>
                  </SortableHeader>
                  <SortableHeader field="penaltyAED">
                    <span className="ml-auto">Penalty (AED)</span>
                  </SortableHeader>
                  <SortableHeader field="totalLossAED">
                    <span className="ml-auto">Total Loss (AED)</span>
                  </SortableHeader>
                  <TableHead className="text-center">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {displayedRows.map((row) => {
                  const isAtRisk = row.currentStock <= row.reorderPoint;
                  const isCritical = row.currentStock === 0;
                  return (
                    <TableRow
                      key={row.id}
                      className={isCritical ? "bg-destructive/5" : isAtRisk ? "bg-amber-500/5" : ""}
                      data-testid={`row-item-${row.sku}`}
                    >
                      <TableCell className="font-mono text-xs">{row.sku}</TableCell>
                      <TableCell className="font-medium max-w-[180px] truncate">{row.productName}</TableCell>
                      <TableCell className="text-muted-foreground text-xs">{row.category}</TableCell>
                      <TableCell>
                        <span className={`font-mono text-sm ${isCritical ? "text-destructive font-semibold" : isAtRisk ? "text-amber-600 dark:text-amber-400" : ""}`}>
                          {row.currentStock.toLocaleString()}
                        </span>
                      </TableCell>
                      <TableCell className="text-right text-muted-foreground">{row.leadTime}d</TableCell>
                      <TableCell className="text-right text-muted-foreground">{row.avgDailySales.toFixed(1)}</TableCell>
                      <TableCell className="text-right font-mono text-xs">{formatAED(row.baseLossAED)}</TableCell>
                      <TableCell className="text-right font-mono text-xs">{formatAED(row.penaltyAED)}</TableCell>
                      <TableCell className="text-right font-mono text-sm font-semibold" data-testid={`text-total-loss-${row.sku}`}>
                        {formatAED(row.totalLossAED)}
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
                })}
              </TableBody>
            </Table>
          </div>

          {sortedReport.length > 10 && (
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs text-muted-foreground">
                Showing {displayedRows.length} of {sortedReport.length} simulated items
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
