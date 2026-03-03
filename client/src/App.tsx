import { useState, useEffect } from "react";
import { Switch, Route } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "./lib/queryClient";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app-sidebar";
import { ThemeProvider } from "@/components/theme-provider";
import { ThemeToggle } from "@/components/theme-toggle";
import { LiveTicker } from "@/components/live-ticker";
import NotFound from "@/pages/not-found";
import DataIngestion from "@/pages/data-ingestion";
import FinancialInsights from "@/pages/financial-insights";
import SystemHealth from "@/pages/system-health";
import type { Tenant } from "@shared/schema";

function AppContent() {
  const [currentTenant, setCurrentTenant] = useState<Tenant | null>(null);
  const [crisisMode, setCrisisMode] = useState(false);

  const { data: tenants = [] } = useQuery<Tenant[]>({
    queryKey: ["/api/tenants"],
  });

  useEffect(() => {
    if (tenants.length > 0 && !currentTenant) {
      setCurrentTenant(tenants[0]);
    }
  }, [tenants, currentTenant]);

  const sidebarStyle = {
    "--sidebar-width": "16rem",
    "--sidebar-width-icon": "3rem",
  };

  return (
    <SidebarProvider style={sidebarStyle as React.CSSProperties}>
      <div className="flex h-screen w-full">
        <AppSidebar
          currentTenant={currentTenant}
          tenants={tenants}
          onTenantChange={setCurrentTenant}
          crisisMode={crisisMode}
          onCrisisModeChange={setCrisisMode}
        />
        <div className="flex flex-col flex-1 min-w-0">
          <LiveTicker crisisMode={crisisMode} />
          <header className="flex items-center justify-between gap-1 px-2 border-b h-11">
            <SidebarTrigger data-testid="button-sidebar-toggle" />
            <ThemeToggle />
          </header>
          <main className="flex-1 overflow-auto">
            <Switch>
              <Route path="/">
                <DataIngestion tenant={currentTenant} />
              </Route>
              <Route path="/insights">
                <FinancialInsights tenant={currentTenant} crisisMode={crisisMode} />
              </Route>
              <Route path="/health">
                <SystemHealth tenant={currentTenant} tenants={tenants} />
              </Route>
              <Route component={NotFound} />
            </Switch>
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
}

function App() {
  return (
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <AppContent />
          <Toaster />
        </TooltipProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}

export default App;
