import { useEffect, useState } from "react";
import { AlertTriangle, Radio } from "lucide-react";

const NORMAL_HEADLINES = [
  "SHANGHAI PORT THROUGHPUT: NORMAL OPERATIONS | 24H CYCLE TIME",
  "SUEZ CANAL TRANSIT: CLEAR | AVG PASSAGE 12H",
  "RAW MATERIAL INDEX: STABLE | COPPER +0.3% | STEEL -0.1%",
  "JEBEL ALI PORT: STANDARD OPERATIONS | BERTH AVAILABILITY HIGH",
  "GLOBAL FREIGHT RATES: STEADY | 40FT CONTAINER $1,850 AVG",
  "SEMICONDUCTOR SUPPLY: ADEQUATE | LEAD TIME 8-12 WEEKS",
  "EUROPEAN RAIL FREIGHT: ON SCHEDULE | NO DISRUPTIONS REPORTED",
  "PACIFIC SHIPPING LANES: CLEAR WEATHER | NO DELAYS",
  "AIR CARGO CAPACITY: NORMAL | RATES STABLE AT $3.20/KG",
  "WAREHOUSE UTILIZATION MENA REGION: 78% | CAPACITY AVAILABLE",
];

const CRISIS_HEADLINES = [
  "DELAY AT JEBEL ALI PORT: +3 DAYS LEAD TIME | CONGESTION SEVERE",
  "GLOBAL SEMICONDUCTOR SHORTAGE: ELECTRONICS RISK HIGH | LEAD TIME 26+ WEEKS",
  "RED SEA SHIPPING DISRUPTION: VESSELS REROUTING VIA CAPE | +12 DAYS TRANSIT",
  "SUEZ CANAL BLOCKAGE: 200+ VESSELS QUEUED | ESTIMATED CLEAR IN 5 DAYS",
  "CHINA FACTORY SHUTDOWNS: APPAREL & ELECTRONICS SUPPLY IMPACTED",
  "FREIGHT RATES SURGE: 40FT CONTAINER $8,200 | +340% VS BASELINE",
  "EUROPEAN TRUCKING STRIKE: CROSS-BORDER DELAYS 4-7 DAYS",
  "RAW MATERIAL CRISIS: COPPER +42% | LITHIUM +68% | STEEL +29%",
  "PORT WORKERS STRIKE ROTTERDAM: NORTHERN EUROPE HUB OFFLINE",
  "TYPHOON WARNING PACIFIC: SHIPPING LANES CLOSED 72H MINIMUM",
  "AIR CARGO CAPACITY CRITICAL: RATES $9.50/KG | PRIORITY BOOKINGS ONLY",
  "WAREHOUSE OVERFLOW MENA REGION: 98% UTILIZATION | DEMURRAGE CHARGES APPLY",
];

interface LiveTickerProps {
  crisisMode: boolean;
}

export function LiveTicker({ crisisMode }: LiveTickerProps) {
  const [visibleIndex, setVisibleIndex] = useState(0);
  const headlines = crisisMode ? CRISIS_HEADLINES : NORMAL_HEADLINES;

  useEffect(() => {
    setVisibleIndex(0);
  }, [crisisMode]);

  useEffect(() => {
    const interval = setInterval(() => {
      setVisibleIndex((prev) => (prev + 1) % headlines.length);
    }, 4000);
    return () => clearInterval(interval);
  }, [headlines.length]);

  return (
    <div
      className={`flex items-center gap-3 px-4 h-8 text-xs font-mono overflow-hidden border-b flex-shrink-0 transition-colors duration-300 ${
        crisisMode
          ? "bg-destructive/10 border-destructive/20 text-destructive"
          : "bg-muted/30 border-border text-muted-foreground"
      }`}
      data-testid="live-ticker"
    >
      <div className="flex items-center gap-1.5 flex-shrink-0">
        {crisisMode ? (
          <AlertTriangle className="h-3 w-3 animate-pulse" />
        ) : (
          <Radio className="h-3 w-3" />
        )}
        <span className="font-semibold uppercase tracking-wider text-[10px]">
          {crisisMode ? "Alert" : "Live"}
        </span>
      </div>
      <div className="h-3 w-px bg-current opacity-20 flex-shrink-0" />
      <div className="relative flex-1 overflow-hidden h-full flex items-center">
        <p
          key={`${crisisMode}-${visibleIndex}`}
          className="whitespace-nowrap animate-in fade-in slide-in-from-bottom-2 duration-500"
          data-testid="ticker-headline"
        >
          {headlines[visibleIndex]}
        </p>
      </div>
    </div>
  );
}
