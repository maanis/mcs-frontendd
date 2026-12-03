import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import {
  Activity,
  ArrowUpRight,
  BarChart3,
  ChevronUp,
  ClipboardCheck,
  Cloud,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSun,
  FilePlus2,
  FileText,
  History,
  LogOut,
  MapPin,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Settings2,
  ShieldCheck,
  Sparkles,
  Sun,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { useMCS } from "@/lib/mcs-store";
import type { AppRole } from "@/lib/mcs-model";

type NavItem = { label: string; to: string; icon: typeof Activity };

const userItems: NavItem[] = [
  { label: "Dashboard", to: "/user/dashboard", icon: BarChart3 },
  { label: "Raise claim", to: "/user/new-claim", icon: FilePlus2 },
  { label: "My claims", to: "/user/claims", icon: FileText },
];

const approverItems: NavItem[] = [
  { label: "Dashboard", to: "/approver/dashboard", icon: BarChart3 },
  { label: "Approvals", to: "/approver/approvals", icon: ClipboardCheck },
  { label: "History", to: "/approver/history", icon: History },
  { label: "Approval limits", to: "/approver/limits", icon: Settings2 },
];

type WeatherState = {
  city: string;
  temperature: string;
  summary: string;
  code: number;
  source: "gps" | "ip" | "city" | "loading";
};

const WEATHER_CACHE_KEY = "mcs_weather_cache_v2";
const WEATHER_CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutes

function describeWmoCode(code: number): string {
  if (code === 0) return "Clear";
  if (code <= 2) return "Partly cloudy";
  if (code === 3) return "Overcast";
  if (code === 45 || code === 48) return "Foggy";
  if (code >= 51 && code <= 57) return "Drizzle";
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return "Rain";
  if (code >= 71 && code <= 77) return "Snow";
  if (code >= 95) return "Thunderstorm";
  return "Cloudy";
}

function WeatherIcon({ code }: { code: number }) {
  const cls = "size-3.5 shrink-0 text-primary";
  if (code === 0) return <Sun className={cls} aria-hidden="true" />;
  if (code <= 2) return <CloudSun className={cls} aria-hidden="true" />;
  if (code === 45 || code === 48) return <CloudFog className={cls} aria-hidden="true" />;
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) {
    return <CloudRain className={cls} aria-hidden="true" />;
  }
  if (code >= 95) return <CloudLightning className={cls} aria-hidden="true" />;
  return <Cloud className={cls} aria-hidden="true" />;
}

// 2. Enable high accuracy for suburb-level GPS coordinates
function getBrowserCoords(timeoutMs = 8000): Promise<{ lat: number; lon: number } | null> {
  if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lon: pos.coords.longitude }),
      () => resolve(null),
      { enableHighAccuracy: true, timeout: timeoutMs, maximumAge: 5 * 60 * 1000 },
    );
  });
}

function WeatherChip({ city: fallbackCity }: { city: string }) {
  const [weather, setWeather] = useState<WeatherState>(() => {
    try {
      const raw = sessionStorage.getItem(WEATHER_CACHE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { savedAt: number; data: WeatherState };
        if (Date.now() - parsed.savedAt < WEATHER_CACHE_TTL_MS) {
          return parsed.data;
        }
      }
    } catch {
      // ignore storage errors
    }
    return {
      city: fallbackCity,
      temperature: "--°",
      summary: "Loading",
      code: 1,
      source: "loading",
    };
  });

  useEffect(() => {
    // Skip fetch if we already have a fresh cached value
    if (weather.source !== "loading") return;

    const controller = new AbortController();

    const loadWeather = async () => {
      try {
        let lat: number | undefined;
        let lon: number | undefined;
        let resolvedCity = fallbackCity;
        let source: WeatherState["source"] = "city";

        // 1. Try browser GPS first
        const gps = await getBrowserCoords();
        if (gps) {
          lat = gps.lat;
          lon = gps.lon;
          source = "gps";

          // Try OpenStreetMap Nominatim first (accurate Indian suburb/locality names)
          try {
            const nomRes = await fetch(
              `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lon}&zoom=14&accept-language=en`,
              { signal: controller.signal },
            );
            if (nomRes.ok) {
              const nom = (await nomRes.json()) as {
                address?: {
                  suburb?: string;
                  neighbourhood?: string;
                  quarter?: string;
                  town?: string;
                  city_district?: string;
                  city?: string;
                };
              };
              const a = nom.address;
              resolvedCity =
                a?.suburb ||
                a?.neighbourhood ||
                a?.quarter ||
                a?.town ||
                a?.city_district ||
                a?.city ||
                fallbackCity;
            }
          } catch {
            // Fallback to BigDataCloud, preferring locality over city
            try {
              const revRes = await fetch(
                `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=en`,
                { signal: controller.signal },
              );
              if (revRes.ok) {
                const rev = (await revRes.json()) as {
                  locality?: string;
                  city?: string;
                  principalSubdivision?: string;
                };
                resolvedCity = rev.locality || rev.city || rev.principalSubdivision || fallbackCity;
              }
            } catch {
              // keep fallbackCity
            }
          }
        }

        // 2. If GPS denied/unavailable, auto-detect city & coords via IP
        if (lat === undefined || lon === undefined) {
          try {
            const ipRes = await fetch("https://ipwho.is/", { signal: controller.signal });
            if (ipRes.ok) {
              const ip = (await ipRes.json()) as {
                success?: boolean;
                city?: string;
                latitude?: number;
                longitude?: number;
              };
              if (ip.success && typeof ip.latitude === "number" && typeof ip.longitude === "number") {
                lat = ip.latitude;
                lon = ip.longitude;
                resolvedCity = ip.city || fallbackCity;
                source = "ip";
              }
            }
          } catch {
            // continue to fallbackCity geocoding
          }
        }

        // 3. Final fallback: geocode the configured fallbackCity
        if (lat === undefined || lon === undefined) {
          const geoRes = await fetch(
            `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(fallbackCity)}&count=1&language=en&format=json`,
            { signal: controller.signal },
          );
          if (!geoRes.ok) throw new Error("Geocoding failed");
          const geo = (await geoRes.json()) as {
            results?: Array<{ latitude: number; longitude: number; name: string }>;
          };
          const first = geo.results?.[0];
          if (!first) throw new Error("City not found");
          lat = first.latitude;
          lon = first.longitude;
          resolvedCity = first.name;
          source = "city";
        }

        // 4. Fetch live current weather from Open-Meteo (free, no API key)
        const weatherRes = await fetch(
          `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,weather_code&timezone=auto`,
          { signal: controller.signal },
        );
        if (!weatherRes.ok) throw new Error("Weather fetch failed");
        const forecast = (await weatherRes.json()) as {
          current?: { temperature_2m?: number; weather_code?: number };
        };

        const temp = forecast.current?.temperature_2m;
        const code = forecast.current?.weather_code ?? 1;
        if (typeof temp !== "number") throw new Error("Missing temperature");

        const next: WeatherState = {
          city: resolvedCity,
          temperature: `${Math.round(temp)}°C`,
          summary: describeWmoCode(code),
          code,
          source,
        };

        setWeather(next);
        try {
          sessionStorage.setItem(
            WEATHER_CACHE_KEY,
            JSON.stringify({ savedAt: Date.now(), data: next }),
          );
        } catch {
          // ignore storage quota errors
        }
      } catch {
        if (!controller.signal.aborted) {
          setWeather({
            city: fallbackCity,
            temperature: "28°C",
            summary: "Partly cloudy",
            code: 2,
            source: "city",
          });
        }
      }
    };

    void loadWeather();
    return () => controller.abort();
  }, [fallbackCity, weather.source]);

  return (
    <div
      className="flex items-center gap-1.5 rounded-md border border-border/70 bg-muted/35 px-2.5 py-1 text-[11px] text-muted-foreground"
      title={`${weather.city} · ${weather.summary} (${weather.source === "gps"
        ? "Live GPS location"
        : weather.source === "ip"
          ? "Detected via IP"
          : "Default city"
        })`}
    >
      <WeatherIcon code={weather.code} />
      <span className="font-semibold tabular-nums text-foreground">
        {weather.temperature}
      </span>
      <span className="hidden items-center gap-1 sm:inline-flex">
        <span className="text-border">·</span>
        <MapPin className="size-3 text-muted-foreground/80" aria-hidden="true" />
        <span className="max-w-[110px] truncate text-foreground/85">{weather.city}</span>
        <span className="hidden text-border md:inline">·</span>
        <span className="hidden md:inline">{weather.summary}</span>
      </span>
    </div>
  );
}

function WorkspaceNav({
  role,
  collapsed = false,
  onNavigate,
}: {
  role: AppRole;
  collapsed?: boolean;
  onNavigate?: () => void;
}) {
  const { pathname } = useLocation();
  const items = role === "approver" ? approverItems : userItems;

  return (
    <nav
      className="space-y-0.5"
      aria-label={`${role === "approver" ? "Approver" : "User"} navigation`}
    >
      {items.map((item) => {
        const active = pathname === item.to || pathname.startsWith(`${item.to}/`);
        const Icon = item.icon;
        return (
          <Link
            key={item.to}
            to={item.to}
            onClick={onNavigate}
            title={collapsed ? item.label : undefined}
            className={cn(
              "group relative flex h-8 items-center gap-2.5 rounded-lg px-2.5 text-[13px] transition-all duration-150",
              active
                ? "bg-background font-medium text-foreground shadow-[0_1px_2px_rgba(0,0,0,0.06)] ring-1 ring-border/70"
                : "text-muted-foreground hover:bg-background/60 hover:text-foreground",
              collapsed && "justify-center px-0",
            )}
          >
            <Icon
              className={cn(
                "size-[15px] shrink-0 transition-colors",
                active ? "text-primary" : "text-muted-foreground group-hover:text-foreground",
              )}
              aria-hidden="true"
            />
            {!collapsed && <span className="truncate">{item.label}</span>}
          </Link>
        );
      })}
    </nav>
  );
}

function SidebarInner({
  role,
  collapsed,
  email,
  initial,
  theme,
  onToggleCollapse,
  onToggleTheme,
  onSignOut,
  onNavigate,
  isMobile = false,
}: {
  role: AppRole;
  collapsed: boolean;
  email: string;
  initial: string;
  theme: "light" | "dark" | string;
  onToggleCollapse?: () => void;
  onToggleTheme: () => void;
  onSignOut: () => void;
  onNavigate?: () => void;
  isMobile?: boolean;
}) {
  const [profileOpen, setProfileOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!profileOpen) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(event.target as Node)) {
        setProfileOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setProfileOpen(false);
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [profileOpen]);

  return (
    <div className="flex h-full flex-col">
      {/* Brand Row */}
      <div
        className={cn(
          "flex h-12 shrink-0 items-center justify-between px-3",
          collapsed && "justify-center px-0",
        )}
      >
        <Link
          to={role === "approver" ? "/approver/dashboard" : "/user/dashboard"}
          onClick={onNavigate}
          className="flex min-w-0 items-center gap-2"
          aria-label="MCS home"
        >
          <img src="/logo.webp" alt="" className="size-6 shrink-0 rounded-md object-cover shadow-sm" />
          {!collapsed && (
            <span className="flex min-w-0 items-center gap-1.5">
              <span className="truncate text-[13px] font-semibold tracking-tight text-foreground">
                MCS
              </span>
              <span className="rounded border border-border/80 bg-background/80 px-1.5 py-px text-[10px] font-medium capitalize text-muted-foreground">
                {role}
              </span>
            </span>
          )}
        </Link>

        {!isMobile && !collapsed && onToggleCollapse && (
          <button
            type="button"
            onClick={onToggleCollapse}
            title="Collapse sidebar"
            aria-label="Collapse sidebar"
            className="grid size-6 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-background/80 hover:text-foreground"
          >
            <PanelLeftClose className="size-3.5" />
          </button>
        )}
      </div>

      {/* Navigation */}
      <div className={cn("flex-1 overflow-y-auto px-2.5 py-2", collapsed && "px-2")}>
        {!collapsed && (
          <p className="mb-1.5 px-2.5 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
            Workspace
          </p>
        )}
        <WorkspaceNav role={role} collapsed={collapsed} onNavigate={onNavigate} />
      </div>

      {/* Bottom Stack: Contextual Banner + Slide-up Profile */}
      <div className={cn("mt-auto space-y-2 p-2.5", collapsed && "px-2")}>
        {/* Contextual Banner above Account Section */}
        {!collapsed && (
          <div className="rounded-xl border border-border/80 bg-background/80 p-3 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-foreground">
              {role === "approver" ? (
                <ShieldCheck className="size-3.5 text-primary" />
              ) : (
                <Sparkles className="size-3.5 text-primary" />
              )}
              <span>{role === "approver" ? "Approval SLA active" : "Faster claim review"}</span>
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
              {role === "approver"
                ? "Review pending queue within 48h to avoid auto-escalation."
                : "Attach RC copy and incident photos for quicker approval."}
            </p>
            <Link
              to={role === "approver" ? "/approver/approvals" : "/user/new-claim"}
              onClick={onNavigate}
              className="mt-2 inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:underline"
            >
              <span>{role === "approver" ? "Open queue" : "Raise a claim"}</span>
              <ArrowUpRight className="size-3" />
            </Link>
          </div>
        )}

        {/* Expand button when collapsed */}
        {!isMobile && collapsed && onToggleCollapse && (
          <button
            type="button"
            onClick={onToggleCollapse}
            title="Expand sidebar"
            aria-label="Expand sidebar"
            className="flex h-8 w-full items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-background/80 hover:text-foreground"
          >
            <PanelLeftOpen className="size-3.5" />
          </button>
        )}

        {/* Profile Trigger + Slide-Up Banner */}
        <div ref={profileRef} className="relative">
          {/* Slide-Up Profile Panel */}
          <div
            role="dialog"
            aria-label="Account options"
            aria-hidden={!profileOpen}
            className={cn(
              "absolute z-40 rounded-xl border border-border bg-popover p-2 text-popover-foreground shadow-lg transition-all duration-200 ease-out",
              collapsed
                ? "bottom-0 left-full ml-2 w-56 origin-bottom-left"
                : "bottom-full left-0 right-0 mb-2 origin-bottom",
              profileOpen
                ? "pointer-events-auto translate-y-0 scale-100 opacity-100"
                : "pointer-events-none translate-y-3 scale-[0.97] opacity-0",
            )}
          >
            <div className="rounded-lg bg-muted/50 px-2.5 py-2">
              <p className="truncate text-xs font-semibold text-foreground">{email}</p>
              <div className="mt-1 flex items-center justify-between text-[11px] text-muted-foreground">
                <span className="capitalize">{role} access</span>
                <span className="rounded bg-background px-1.5 py-px text-[10px] font-medium text-foreground ring-1 ring-border/70">
                  RBAC
                </span>
              </div>
            </div>

            <div className="mt-1.5 space-y-0.5">
              <button
                type="button"
                onClick={() => {
                  onToggleTheme();
                }}
                className="flex h-8 w-full items-center gap-2 rounded-lg px-2.5 text-xs text-foreground transition-colors hover:bg-accent"
              >
                {theme === "light" ? <Moon className="size-3.5" /> : <Sun className="size-3.5" />}
                <span>{theme === "light" ? "Dark mode" : "Light mode"}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setProfileOpen(false);
                  onSignOut();
                }}
                className="flex h-8 w-full items-center gap-2 rounded-lg px-2.5 text-xs text-destructive transition-colors hover:bg-destructive/10"
              >
                <LogOut className="size-3.5" />
                <span>Sign out</span>
              </button>
            </div>
          </div>

          {/* Account Trigger Button */}
          <button
            type="button"
            onClick={() => setProfileOpen((open) => !open)}
            aria-expanded={profileOpen}
            aria-label="Toggle account panel"
            className={cn(
              "flex h-10 w-full items-center gap-2.5 rounded-xl border border-transparent px-2 text-left transition-all duration-150 hover:bg-background/80 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring",
              profileOpen && "border-border/80 bg-background shadow-sm",
              collapsed && "justify-center px-0",
            )}
          >
            <span className="grid size-6 shrink-0 place-items-center rounded-full bg-background text-[11px] font-semibold text-foreground ring-1 ring-border">
              {initial}
            </span>
            {!collapsed && (
              <>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-xs font-medium leading-tight text-foreground">
                    {email}
                  </span>
                  <span className="block truncate text-[10px] capitalize leading-tight text-muted-foreground">
                    {role}
                  </span>
                </span>
                <ChevronUp
                  className={cn(
                    "size-3.5 shrink-0 text-muted-foreground transition-transform duration-200",
                    profileOpen && "rotate-180 text-foreground",
                  )}
                />
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

export function AppShell({
  title,
  description,
  children,
  actions,
}: {
  title: string;
  description?: string;
  children: ReactNode;
  actions?: ReactNode;
}) {
  const { auth, weatherCity, theme, setTheme, signOut } = useMCS();
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const role = auth?.role ?? "user";
  const roleName = role === "approver" ? "Approver" : "Claims";
  const email = auth?.email ?? "MCS member";
  const initial = email.charAt(0).toUpperCase();

  const leaveWorkspace = () => {
    signOut();
    void navigate("/login");
  };

  const toggleTheme = () => setTheme(theme === "light" ? "dark" : "light");

  return (
    <div className="min-h-screen bg-sidebar text-foreground">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          "app-sidebar fixed inset-y-0 left-0 z-30 hidden transition-[width] duration-150 md:block",
          collapsed ? "w-[60px]" : "w-[236px]",
        )}
      >
        <SidebarInner
          role={role}
          collapsed={collapsed}
          email={email}
          initial={initial}
          theme={theme}
          onToggleCollapse={() => setCollapsed((v) => !v)}
          onToggleTheme={toggleTheme}
          onSignOut={leaveWorkspace}
        />
      </aside>

      {/* Inset Main Canvas */}
      <div
        className={cn(
          "min-h-screen transition-[margin] duration-150 md:p-2 md:pl-0",
          collapsed ? "md:ml-[60px]" : "md:ml-[236px]",
        )}
      >
        <div className="flex min-h-[calc(100vh-1rem)] flex-col bg-background md:rounded-xl md:border md:border-border/80 md:shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
          <header className="sticky top-0 z-20 flex h-12 items-center justify-between border-b border-border/70 bg-background/90 px-4 backdrop-blur md:rounded-t-xl md:px-6">
            <div className="flex min-w-0 items-center gap-2.5">
              <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
                <SheetTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-8 md:hidden"
                    aria-label="Open navigation"
                  >
                    <Menu className="size-4" />
                  </Button>
                </SheetTrigger>
                <SheetContent side="left" className="app-sidebar w-[248px] border-sidebar-border bg-sidebar p-0">
                  <SheetTitle className="sr-only">MCS navigation</SheetTitle>
                  <SidebarInner
                    role={role}
                    collapsed={false}
                    email={email}
                    initial={initial}
                    theme={theme}
                    onToggleTheme={toggleTheme}
                    onSignOut={leaveWorkspace}
                    onNavigate={() => setMobileOpen(false)}
                    isMobile
                  />
                </SheetContent>
              </Sheet>

              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <span>{roleName}</span>
                <span className="text-border">/</span>
                <span className="truncate font-medium text-foreground">{title}</span>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <WeatherChip city={weatherCity} />
              <Button
                variant="ghost"
                size="icon"
                className="size-7 rounded-md text-muted-foreground hover:text-foreground"
                onClick={toggleTheme}
                title={theme === "light" ? "Dark mode" : "Light mode"}
                aria-label="Toggle theme"
              >
                {theme === "light" ? <Moon className="size-3.5" /> : <Sun className="size-3.5" />}
              </Button>
            </div>
          </header>

          <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 pb-8 pt-5 sm:px-6">
            <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
              <div className="min-w-0">
                <h1 className="text-lg font-semibold tracking-tight text-foreground sm:text-xl">
                  {title}
                </h1>
                {description && (
                  <p className="mt-0.5 max-w-2xl text-[13px] text-muted-foreground">
                    {description}
                  </p>
                )}
              </div>
              {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
            </div>
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}