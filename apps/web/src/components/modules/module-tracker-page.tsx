"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Battery,
  BatteryCharging,
  Check,
  ChevronDown,
  Copy,
  Cpu,
  Download,
  Laptop,
  MapPin,
  Navigation,
  Pencil,
  Plus,
  RefreshCw,
  Settings2,
  Signal,
  Smartphone,
  Trash2,
  Wifi,
  WifiOff,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { PageContainer, PageHeader, Panel } from "@/components/shared/page";
import { Pill } from "@/components/shared/status";
import { timeAgo } from "@/lib/format";
import { moduleStatusMeta } from "@/lib/live-status";
import { refreshAllLiveData } from "@/hooks/use-live-data";
import { useModuleTrackers, type ModuleDevice, type ModuleKind } from "@/hooks/use-module-trackers";
import { ModuleMap } from "@/components/modules/module-map";

const CONFIG_FIELDS: Record<ModuleKind, { key: string; label: string; hint: string; unit?: string }[]> = {
  phone: [
    { key: "reportIntervalSec", label: "Reporting interval", hint: "Recommended Traccar Client heartbeat (seconds)", unit: "s" },
    { key: "distanceFilterM", label: "Distance filter", hint: "Minimum movement before a report (metres)", unit: "m" },
    { key: "lowBatteryPct", label: "Low battery alert", hint: "Warn when the phone drops below this level", unit: "%" },
  ],
  laptop: [
    { key: "reportIntervalMin", label: "Agent interval", hint: "How often laptop-agent.py reports (minutes)", unit: "min" },
  ],
};

function generateToken(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export function ModuleTrackerPage({ kind }: { kind: ModuleKind }) {
  const isPhone = kind === "phone";
  const title = isPhone ? "Phone Tracking" : "Laptop Tracking";
  const subtitle = isPhone
    ? "Phones reporting through the Traccar Client app — people, assets and discreet trackers"
    : "Laptops reporting through the AeroTrack agent — IP-based location with optional hardware module";
  const Icon = isPhone ? Smartphone : Laptop;

  const { devices, paired, loading, error, reload } = useModuleTrackers(kind);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const [renameId, setRenameId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [configDraft, setConfigDraft] = useState<Record<string, string>>({});
  const [deleteTarget, setDeleteTarget] = useState<ModuleDevice | null>(null);

  const stats = useMemo(() => {
    const statuses = devices.map(moduleStatusMeta);
    const online = statuses.filter((s) => s.status === "online").length;
    const withFix = devices.filter((d) => d.lastLat != null);
    const batteries = devices.map((d) => d.batteryLevel).filter((b): b is number => b != null);
    return {
      total: devices.length,
      online,
      notOnline: devices.length - online,
      avgBattery: batteries.length ? Math.round(batteries.reduce((a, b) => a + b, 0) / batteries.length) : null,
      reporting: withFix.length,
    };
  }, [devices]);

  const ingestUrl = (d: ModuleDevice) => {
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    return isPhone
      ? `${origin}/api/ingest/osmand/${d.ingestToken ?? ""}`
      : `${origin}/api/ingest/osmand?key=${d.ingestToken ?? ""}`;
  };

  const copy = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(key);
      setTimeout(() => setCopied(null), 1500);
      toast.success("Copied");
    } catch {
      toast.error("Copy failed");
    }
  };

  const saveRename = async (d: ModuleDevice) => {
    const name = renameValue.trim();
    if (!name) return;
    setBusy(true);
    try {
      const { supabase } = await import("@/lib/supabase");
      const { data, error: err } = await supabase.from("devices").update({ name }).eq("id", d.id).select("id");
      if (err) throw err;
      if (!data?.length) throw new Error("You don't have permission to rename this tracker");
      toast.success("Tracker renamed");
      setRenameId(null);
      await reload();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not rename");
    } finally {
      setBusy(false);
    }
  };

  const saveConfig = async (d: ModuleDevice) => {
    const next: Record<string, unknown> = { ...d.config };
    for (const f of CONFIG_FIELDS[kind]) {
      const raw = configDraft[f.key];
      if (raw == null || raw === "") continue;
      const n = Number(raw);
      if (Number.isFinite(n)) next[f.key] = n;
    }
    setBusy(true);
    try {
      const { supabase } = await import("@/lib/supabase");
      const { data, error: err } = await supabase.from("devices").update({ config: next }).eq("id", d.id).select("id");
      if (err) throw err;
      if (!data?.length) throw new Error("You don't have permission to update this tracker");
      toast.success("Module settings saved");
      setConfigDraft({});
      await reload();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not save settings");
    } finally {
      setBusy(false);
    }
  };

  const regenerateToken = async (d: ModuleDevice) => {
    setBusy(true);
    try {
      const { supabase } = await import("@/lib/supabase");
      const token = generateToken();
      const { data, error: err } = await supabase.from("devices").update({ ingest_token: token }).eq("id", d.id).select("id");
      if (err) throw err;
      if (!data?.length) throw new Error("You don't have permission to edit this tracker");
      toast.success("New ingest URL generated — update the device with it");
      await reload();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not regenerate");
    } finally {
      setBusy(false);
    }
  };

  const removeDevice = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      const { supabase } = await import("@/lib/supabase");
      const { data, error: err } = await supabase.from("devices").delete().eq("id", deleteTarget.id).select("id");
      if (err) throw err;
      if (!data?.length) throw new Error("You don't have permission to delete this tracker");
      toast.success(`${deleteTarget.name || "Tracker"} removed`);
      setDeleteTarget(null);
      refreshAllLiveData();
      await reload();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not delete");
    } finally {
      setBusy(false);
    }
  };

  const openConfig = (d: ModuleDevice) => {
    setExpandedId(expandedId === d.id ? null : d.id);
    setConfigDraft(
      Object.fromEntries(CONFIG_FIELDS[kind].map((f) => [f.key, String(d.config[f.key] ?? "")])),
    );
  };

  return (
    <PageContainer>
      <PageHeader
        title={title}
        subtitle={subtitle}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button render={<Link href="/tracking" />} variant="outline" className="gap-2 rounded-xl">
              <Navigation className="size-4" /> Live Tracking
            </Button>
            <Button render={<Link href="/devices/trackers" />} variant="outline" className="gap-2 rounded-xl">
              Manage trackers
            </Button>
            <Button render={<Link href="/devices/onboard" />} className="gap-2 rounded-xl shadow-card">
              <Plus className="size-4" /> Add {isPhone ? "Phone" : "Laptop"}
            </Button>
          </div>
        }
      />

      {loading ? (
        <Panel className="p-10 text-center text-sm text-muted-foreground">Loading {isPhone ? "phones" : "laptops"}…</Panel>
      ) : error ? (
        <Panel className="p-8 text-center">
          <p className="text-sm text-muted-foreground">{error}</p>
        </Panel>
      ) : devices.length === 0 ? (
        <Panel className="p-10 text-center">
          <Icon className="mx-auto size-8 text-muted-foreground/50" />
          <p className="mt-3 text-sm font-medium">No {isPhone ? "phone" : "laptop"} trackers yet</p>
          <p className="mt-1 text-[13px] text-muted-foreground">
            {isPhone
              ? "Add a phone tracker — it reports through the free Traccar Client app."
              : "Add a laptop tracker — it reports through the AeroTrack desktop agent."}
          </p>
          <Button render={<Link href="/devices/onboard" />} className="mt-4 gap-2 rounded-xl">
            <Plus className="size-4" /> Add {isPhone ? "Phone" : "Laptop"} Tracker
          </Button>
        </Panel>
      ) : (
        <>
          {/* Stats */}
          <div className="mb-4 grid grid-cols-2 gap-2 min-[420px]:grid-cols-4">
            {[
              { label: "Total", value: stats.total, icon: Icon },
              { label: "Online", value: stats.online, icon: Wifi },
              { label: "Not online", value: stats.notOnline, icon: WifiOff },
              { label: isPhone ? "Avg battery" : "Reporting", value: isPhone ? (stats.avgBattery != null ? `${stats.avgBattery}%` : "—") : stats.reporting, icon: isPhone ? BatteryCharging : MapPin },
            ].map((s) => (
              <Panel key={s.label} className="flex items-center gap-3 p-3.5">
                <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <s.icon className="size-4" />
                </div>
                <div className="min-w-0">
                  <div className="truncate text-lg font-bold tabular-nums leading-tight">{s.value}</div>
                  <div className="text-[10.5px] font-medium uppercase tracking-wide text-muted-foreground">{s.label}</div>
                </div>
              </Panel>
            ))}
          </div>

          {/* Map */}
          <Panel className="mb-4 overflow-hidden p-0">
            <ModuleMap devices={devices} selectedId={selectedId} onSelect={setSelectedId} className="h-[300px] w-full sm:h-[360px]" />
          </Panel>

          {/* Device list */}
          <div className="flex flex-col gap-3">
            {devices.map((d) => {
              const status = moduleStatusMeta(d);
              const hasFix = d.lastLat != null && d.lastLng != null;
              const expanded = expandedId === d.id;
              const mod = d.pairedDeviceId ? paired.get(d.pairedDeviceId) : undefined;
              return (
                <Panel key={d.id} className="p-4 sm:p-5">
                  <div className="flex flex-wrap items-start gap-3">
                    <button
                      onClick={() => hasFix && setSelectedId(selectedId === d.id ? null : d.id)}
                      className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"
                      aria-label="Show on map"
                    >
                      <Icon className="size-5" />
                    </button>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        {renameId === d.id ? (
                          <span className="flex items-center gap-1.5">
                            <Input
                              value={renameValue}
                              onChange={(e) => setRenameValue(e.target.value)}
                              className="h-8 w-48 rounded-lg text-[13px]"
                              autoFocus
                            />
                            <Button size="xs" className="h-8 rounded-lg" disabled={busy} onClick={() => void saveRename(d)}>
                              Save
                            </Button>
                            <Button size="xs" variant="ghost" className="h-8 rounded-lg" onClick={() => setRenameId(null)}>
                              Cancel
                            </Button>
                          </span>
                        ) : (
                          <>
                            <span className="text-[14.5px] font-semibold">{d.name || "Unnamed tracker"}</span>
                            <Pill tone={status.tone}>{status.label}</Pill>
                            <Pill tone="primary">{isPhone ? "Phone" : "Laptop"}</Pill>
                          </>
                        )}
                      </div>
                      <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-muted-foreground">
                        <span className="font-mono">{d.imei}</span>
                        <span>Last seen {d.lastSeenAt ? timeAgo(d.lastSeenAt) : "never"}</span>
                        {d.lastSpeedKmh != null && d.lastSpeedKmh > 1 && <span>{Math.round(d.lastSpeedKmh)} km/h</span>}
                        {isPhone && d.batteryLevel != null && (
                          <span className="inline-flex items-center gap-1">
                            <Battery className="size-3.5" /> {d.batteryLevel}%
                          </span>
                        )}
                        {d.signalStrength != null && (
                          <span className="inline-flex items-center gap-1">
                            <Signal className="size-3.5" /> {d.signalStrength} sat
                          </span>
                        )}
                        {!hasFix && <span className="text-amber-600 dark:text-amber-400">No position fix yet</span>}
                      </div>
                      {mod && (
                        <div className="mt-2 flex items-center gap-2 rounded-lg border border-border/60 bg-muted/40 px-3 py-2 text-[12px]">
                          <Cpu className="size-3.5 shrink-0 text-muted-foreground" />
                          <span className="text-muted-foreground">Paired module:</span>
                          <span className="font-medium">{mod.name || mod.imei}</span>
                          <Pill tone={moduleStatusMeta(mod).tone}>{moduleStatusMeta(mod).label}</Pill>
                          {mod.lastLat != null && (
                            <span className="text-muted-foreground">
                              {mod.lastLat.toFixed(4)}, {mod.lastLng?.toFixed(4)}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                    <div className="flex shrink-0 flex-wrap items-center gap-1.5 sm:flex-nowrap">
                      <Button
                        render={<Link href={`/tracking?imei=${d.imei}`} />}
                        variant="outline"
                        size="sm"
                        className="h-8 gap-1.5 rounded-lg text-[12px]"
                      >
                        <Navigation className="size-3.5" /> <span className="hidden sm:inline">Track</span>
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-8 gap-1.5 rounded-lg text-[12px]"
                        onClick={() => {
                          setRenameValue(d.name);
                          setRenameId(d.id);
                        }}
                      >
                        <Pencil className="size-3.5" /> <span className="hidden sm:inline">Rename</span>
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-8 gap-1.5 rounded-lg text-[12px]"
                        onClick={() => openConfig(d)}
                      >
                        <Settings2 className="size-3.5" /> <span className="hidden sm:inline">{expanded ? "Close" : "Settings"}</span>
                        <ChevronDown className={`size-3.5 transition-transform ${expanded ? "rotate-180" : "hidden sm:block"}`} />
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-8 gap-1.5 rounded-lg text-[12px] text-destructive hover:text-destructive"
                        onClick={() => setDeleteTarget(d)}
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </div>
                  </div>

                  {expanded && (
                    <div className="mt-4 space-y-4 border-t border-border/60 pt-4">
                      {/* Ingest link */}
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                            Ingest URL — keep private
                          </span>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 gap-1 rounded-md px-2 text-[11.5px]"
                            disabled={busy}
                            onClick={() => void regenerateToken(d)}
                          >
                            <RefreshCw className="size-3" /> Regenerate
                          </Button>
                        </div>
                        <div className="mt-1.5 flex items-center gap-2">
                          <code className="min-w-0 flex-1 truncate rounded-lg bg-muted/60 px-2.5 py-1.5 font-mono text-[11px]">
                            {ingestUrl(d)}
                          </code>
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-8 shrink-0 gap-1.5 rounded-lg text-[12px]"
                            onClick={() => void copy(d.id, ingestUrl(d))}
                          >
                            {copied === d.id ? <Check className="size-3.5 text-success" /> : <Copy className="size-3.5" />}
                            {copied === d.id ? "Copied" : "Copy"}
                          </Button>
                        </div>
                        <p className="mt-1.5 text-[11px] text-muted-foreground">
                          {isPhone
                            ? "Paste this as the Server URL in Traccar Client on the phone (Settings → QR code also works on newer builds)."
                            : "Pass this as --url when running laptop-agent.py on the laptop."}
                        </p>
                      </div>

                      {/* Module settings */}
                      <div>
                        <div className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                          Module settings
                        </div>
                        <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-3">
                          {CONFIG_FIELDS[kind].map((f) => (
                            <div key={f.key} className="space-y-1">
                              <Label className="text-[12px]">{f.label}{f.unit ? ` (${f.unit})` : ""}</Label>
                              <Input
                                type="number"
                                value={configDraft[f.key] ?? ""}
                                onChange={(e) => setConfigDraft((p) => ({ ...p, [f.key]: e.target.value }))}
                                placeholder={String(d.config[f.key] ?? "")}
                                className="h-9 rounded-lg text-[13px]"
                              />
                              <p className="text-[10.5px] text-muted-foreground">{f.hint}</p>
                            </div>
                          ))}
                        </div>
                        <Button size="sm" className="mt-3 h-8 rounded-lg" disabled={busy} onClick={() => void saveConfig(d)}>
                          Save settings
                        </Button>
                      </div>
                    </div>
                  )}
                </Panel>
              );
            })}
          </div>

          <p className="mt-4 flex items-center gap-2 text-[12px] text-muted-foreground">
            <Download className="size-3.5" />
            {isPhone ? (
              <>
                Setup guide:{" "}
                <Link href="/docs" className="font-medium text-primary hover:underline">Docs</Link>
                {" · "}
                <Link href="/download" className="font-medium text-primary hover:underline">Get the apps</Link>
              </>
            ) : (
              <>
                Agent script and flags:{" "}
                <Link href="/docs" className="font-medium text-primary hover:underline">Docs</Link>
              </>
            )}
          </p>
        </>
      )}

      {/* Delete confirm */}
      <Dialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Remove {isPhone ? "phone" : "laptop"} tracker?</DialogTitle>
          </DialogHeader>
          <p className="text-[13px] text-muted-foreground">
            {deleteTarget?.name || "This tracker"} will stop reporting and disappear from {title.toLowerCase()}. Its
            position history is kept. This cannot be undone.
          </p>
          <div className="mt-4 flex justify-end gap-2">
            <Button variant="outline" className="rounded-xl" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button variant="destructive" className="rounded-xl" disabled={busy} onClick={() => void removeDevice()}>
              Remove
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </PageContainer>
  );
}
