import { useLocation, Link } from "wouter";
import { Database, BarChart3, Activity, Building2 } from "lucide-react";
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
}

export function AppSidebar({ currentTenant, tenants, onTenantChange }: AppSidebarProps) {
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
