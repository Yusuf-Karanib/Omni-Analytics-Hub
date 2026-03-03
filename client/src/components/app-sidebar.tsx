import { useLocation, Link } from "wouter";
import { Database, BarChart3, Activity, Building2, ShieldAlert } from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarHeader,
  SidebarFooter,
} from "@/components/ui/sidebar";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import type { Tenant } from "@shared/schema";

const navItems = [
  { title: "Data Ingestion", url: "/", icon: Database },
  { title: "Financial Insights", url: "/insights", icon: BarChart3 },
  { title: "System Health", url: "/health", icon: Activity },
];

interface AppSidebarProps {
  currentTenant: Tenant | null;
  tenants: Tenant[];
  onTenantChange: (tenant: Tenant) => void;
  crisisMode: boolean;
  onCrisisModeChange: (value: boolean) => void;
}

export function AppSidebar({ currentTenant, tenants, onTenantChange, crisisMode, onCrisisModeChange }: AppSidebarProps) {
  const [location] = useLocation();

  return (
    <Sidebar>
      <SidebarHeader className="p-4">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-md bg-primary">
            <BarChart3 className="h-4 w-4 text-primary-foreground" />
          </div>
          <div className="flex flex-col">
            <span className="text-sm font-semibold" data-testid="text-app-name">InvenAnalytics</span>
            <span className="text-xs text-muted-foreground">Universal Platform</span>
          </div>
        </div>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Navigation</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {navItems.map((item) => {
                const isActive = location === item.url;
                return (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton asChild data-active={isActive}>
                      <Link href={item.url} data-testid={`link-nav-${item.title.toLowerCase().replace(/\s+/g, "-")}`}>
                        <item.icon className="h-4 w-4" />
                        <span>{item.title}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup>
          <SidebarGroupLabel>Simulation</SidebarGroupLabel>
          <SidebarGroupContent>
            <div className="px-2 py-1">
              <div
                className={`flex items-center gap-3 rounded-md p-3 transition-colors duration-300 ${
                  crisisMode ? "bg-destructive/10" : "bg-muted/50"
                }`}
                data-testid="crisis-mode-panel"
              >
                <ShieldAlert className={`h-4 w-4 flex-shrink-0 ${crisisMode ? "text-destructive" : "text-muted-foreground"}`} />
                <div className="flex-1 min-w-0 space-y-1.5">
                  <Label
                    htmlFor="crisis-toggle"
                    className={`text-xs font-medium cursor-pointer leading-tight block ${crisisMode ? "text-destructive" : ""}`}
                  >
                    Simulate Supply Chain Crisis
                  </Label>
                  <p className="text-[10px] text-muted-foreground leading-snug">
                    {crisisMode ? "Risk factor 1.5x active" : "Apply 1.5x lead time multiplier"}
                  </p>
                </div>
                <Switch
                  id="crisis-toggle"
                  checked={crisisMode}
                  onCheckedChange={onCrisisModeChange}
                  data-testid="switch-crisis-mode"
                />
              </div>
            </div>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup>
          <SidebarGroupLabel>Tenants</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {tenants.map((tenant) => (
                <SidebarMenuItem key={tenant.id}>
                  <SidebarMenuButton
                    data-active={currentTenant?.id === tenant.id}
                    onClick={() => onTenantChange(tenant)}
                    data-testid={`button-tenant-${tenant.id}`}
                  >
                    <Building2 className="h-4 w-4" />
                    <span className="flex-1 truncate">{tenant.name}</span>
                    {currentTenant?.id === tenant.id && (
                      <Badge variant="secondary" className="text-xs">Active</Badge>
                    )}
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter className="p-4">
        <div className="text-xs text-muted-foreground">
          {currentTenant ? (
            <span data-testid="text-current-tenant">Viewing: {currentTenant.name}</span>
          ) : (
            <span>No tenant selected</span>
          )}
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}
