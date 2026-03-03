import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  Database,
  Server,
  CheckCircle2,
  Clock,
  HardDrive,
  Layers,
  RefreshCw,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { queryClient } from "@/lib/queryClient";
import type { Tenant } from "@shared/schema";

interface SystemHealthData {
  database: { status: string; latency: number };
  analyticsEngine: { status: string; version: string; modules: string[] };
  dataGateway: { status: string; supportedFormats: string[] };
  tenantCount: number;
  totalDatasets: number;
  totalItems: number;
  uptime: number;
}

interface SystemHealthProps {
  tenant: Tenant | null;
  tenants: Tenant[];
}

function StatusIndicator({ status }: { status: string }) {
  const isHealthy = status === "healthy" || status === "connected" || status === "active";
  return (
    <div className="flex items-center gap-1.5">
      <div className={`h-2 w-2 rounded-full ${isHealthy ? "bg-emerald-500" : "bg-red-500"}`} />
      <span className={`text-xs capitalize ${isHealthy ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400"}`}>
        {status}
      </span>
    </div>
  );
}

export default function SystemHealth({ tenant, tenants }: SystemHealthProps) {
  const { data: health, isLoading, isError } = useQuery<SystemHealthData>({
    queryKey: ["/api/system/health"],
    refetchInterval: 30000,
  });

  const handleRefresh = () => {
    queryClient.invalidateQueries({ queryKey: ["/api/system/health"] });
  };

  if (isLoading) {
    return (
      <div className="p-6 space-y-6">
        <Skeleton className="h-8 w-64" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => <Skeleton key={i} className="h-40" />)}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2].map((i) => <Skeleton key={i} className="h-48" />)}
        </div>
      </div>
    );
  }

  if (isError || !health) {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-4 p-8" data-testid="error-state-health">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-destructive/10">
          <Activity className="h-8 w-8 text-destructive" />
        </div>
        <h2 className="text-xl font-semibold">System Unavailable</h2>
        <p className="text-muted-foreground text-center max-w-md">
          Unable to retrieve system health data. Please try again.
        </p>
        <Button onClick={handleRefresh} data-testid="button-retry-health">
          <RefreshCw className="h-4 w-4 mr-2" />
          Retry
        </Button>
      </div>
    );
  }

  const uptimeHours = Math.floor(health.uptime / 3600);
  const uptimeMins = Math.floor((health.uptime % 3600) / 60);

  return (
    <div className="p-6 space-y-6" data-testid="page-system-health">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight" data-testid="text-health-title">System Health</h1>
          <p className="text-muted-foreground mt-1">
            Platform status and module diagnostics
          </p>
        </div>
        <Button variant="outline" onClick={handleRefresh} data-testid="button-refresh-health">
          <RefreshCw className="h-4 w-4 mr-2" />
          Refresh
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center justify-between gap-1">
              <div className="flex items-center gap-2">
                <Database className="h-4 w-4" />
                Database
              </div>
              <StatusIndicator status={health.database.status} />
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between gap-1">
              <span className="text-sm text-muted-foreground">Latency</span>
              <span className="text-sm font-medium" data-testid="text-db-latency">{health.database.latency}ms</span>
            </div>
            <Progress value={Math.max(0, 100 - health.database.latency)} className="h-1.5" />
            <div className="flex items-center justify-between gap-1">
              <span className="text-sm text-muted-foreground">Connection</span>
              <Badge variant="secondary">PostgreSQL</Badge>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center justify-between gap-1">
              <div className="flex items-center gap-2">
                <Server className="h-4 w-4" />
                Analytics Engine
              </div>
              <StatusIndicator status={health.analyticsEngine.status} />
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between gap-1">
              <span className="text-sm text-muted-foreground">Version</span>
              <span className="text-sm font-mono" data-testid="text-engine-version">{health.analyticsEngine.version}</span>
            </div>
            <div>
              <span className="text-sm text-muted-foreground">Modules</span>
              <div className="flex flex-wrap gap-1.5 mt-1.5">
                {health.analyticsEngine.modules.map((mod) => (
                  <Badge key={mod} variant="outline" className="text-xs">{mod}</Badge>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center justify-between gap-1">
              <div className="flex items-center gap-2">
                <HardDrive className="h-4 w-4" />
                Data Gateway
              </div>
              <StatusIndicator status={health.dataGateway.status} />
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div>
              <span className="text-sm text-muted-foreground">Supported Formats</span>
              <div className="flex flex-wrap gap-1.5 mt-1.5">
                {health.dataGateway.supportedFormats.map((fmt) => (
                  <Badge key={fmt} variant="outline" className="text-xs">{fmt.toUpperCase()}</Badge>
                ))}
              </div>
            </div>
            <div className="flex items-center justify-between gap-1">
              <span className="text-sm text-muted-foreground">Status</span>
              <span className="text-sm font-medium text-emerald-600 dark:text-emerald-400">Accepting uploads</span>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <Layers className="h-4 w-4" />
              Platform Overview
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-1 py-2 border-b last:border-0">
                <span className="text-sm text-muted-foreground">Active Tenants</span>
                <span className="text-sm font-semibold" data-testid="text-tenant-count">{health.tenantCount}</span>
              </div>
              <div className="flex items-center justify-between gap-1 py-2 border-b last:border-0">
                <span className="text-sm text-muted-foreground">Total Datasets</span>
                <span className="text-sm font-semibold" data-testid="text-dataset-count">{health.totalDatasets}</span>
              </div>
              <div className="flex items-center justify-between gap-1 py-2 border-b last:border-0">
                <span className="text-sm text-muted-foreground">Total Inventory Items</span>
                <span className="text-sm font-semibold" data-testid="text-item-count">{health.totalItems}</span>
              </div>
              <div className="flex items-center justify-between gap-1 py-2">
                <span className="text-sm text-muted-foreground">Uptime</span>
                <span className="text-sm font-semibold" data-testid="text-uptime">{uptimeHours}h {uptimeMins}m</span>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4" />
              Registered Tenants
            </CardTitle>
          </CardHeader>
          <CardContent>
            {tenants.length === 0 ? (
              <p className="text-muted-foreground text-sm py-4">No tenants registered.</p>
            ) : (
              <div className="space-y-2">
                {tenants.map((t) => (
                  <div key={t.id} className="flex items-center justify-between gap-2 py-2 border-b last:border-0">
                    <div className="flex items-center gap-2">
                      <div className="flex h-7 w-7 items-center justify-center rounded-md bg-primary/10 text-xs font-semibold text-primary">
                        {t.name.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <p className="text-sm font-medium" data-testid={`text-tenant-name-${t.id}`}>{t.name}</p>
                        <p className="text-xs text-muted-foreground">{t.industry}</p>
                      </div>
                    </div>
                    <Badge variant={t.active ? "secondary" : "outline"}>
                      {t.active ? "Active" : "Inactive"}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
