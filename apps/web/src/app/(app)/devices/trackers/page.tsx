"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Check,
  Copy,
  Download,
  Laptop,
  Navigation,
  Pencil,
  RefreshCw,
  Smartphone,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { PageContainer, PageHeader, Panel } from "@/components/shared/page";
import { Pill } from "@/components/shared/status";
import { timeAgo } from "@/lib/format";
import { moduleStatusMeta } from "@/lib/live-status";
import { refreshAllLiveData } from "@/hooks/use-live-data";

interface Tracker {
  deviceId: string;
  name: string;
  imei: string;
  protocol: string;
  deviceModel: string;
  trackerKind: string;
  kind: "phone" | "laptop";
  status: string;
  connectionStatus: string;
  lastSeenAt: string | null;
  lastPositionAt: string | null;
  ingestToken: string | null;
  createdAt: string;
}

const isConfigured = Boolean(
  process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
);

function generateToken(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function trackerKindOf(t: Pick<Tracker, "trackerKind" | "protocol" | "deviceModel">): "phone" | "laptop" {
  if (t.trackerKind === "phone" || t.trackerKind === "laptop") return t.trackerKind;
  if (t.protocol === "osmand" || t.deviceModel === "traccar-client-phone") return "phone";
  return "laptop";
}

export default function TrackersPage() {
  const [trackers, setTrackers] = useState<Tracker[]>([]);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState<string | null>(null);
  const [renameTarget, setRenameTarget] = useState<Tracker | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<Tracker | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!isConfigured) {
      setLoading(false);
      return;
    }
    try {
      const { supabase } = await import("@/lib/supabase");
      /* Try full SELECT first (with 0037 columns); fall back to base columns
         if migration hasn't been applied yet. */
      const SELECT_FULL =
        "id, name, imei, protocol, device_model, tracker_kind, status, connection_status, last_seen_at, last_position_at, ingest_token, created_at";
      const SELECT_BASE =
        "id, name, imei, protocol, device_model, status, connection_status, last_seen_at, last_position_at, ingest_token, created_at";
      
      const moduleFilter =
        "tracker_kind.in.(phone,laptop),protocol.in.(osmand,laptop-agent),device_model.in.(traccar-client-phone,aerotrack-laptop-agent)";
      const baseFilter =
        "protocol.in.(osmand,laptop-agent),device_model.in.(traccar-client-phone,aerotrack-laptop-agent)";

      let data: unknown[] | null = null;
      let error: { message?: string } | null = null;

      const full = await supabase
        .from("devices")
        .select(SELECT_FULL)
        .or(moduleFilter)
        .order("created_at", { ascending: false });

      if (!full.error) {
        data = full.data as unknown[] | null;
      } else {
        const fallback = await supabase
          .from("devices")
          .select(SELECT_BASE)
          .or(baseFilter)
          .order("created_at", { ascending: false });
        data = fallback.data as unknown[] | null;
        error = fallback.error;
      }

      if (error) throw error;

      const rows = (data ?? []) as Record<string, unknown>[];
      setTrackers(
        rows.map((d) => {
          const kind = trackerKindOf({
            trackerKind: (d.tracker_kind as string) ?? "",
            protocol: (d.protocol as string) ?? "",
            deviceModel: (d.device_model as string) ?? "",
          });
          return {
            deviceId: d.id as string,
            name: (d.name as string) ?? "",
            imei: (d.imei as string) ?? "",
            protocol: (d.protocol as string) ?? "",
            deviceModel: (d.device_model as string) ?? "",
            trackerKind: (d.tracker_kind as string) ?? "",
            kind,
            status: (d.status as string) ?? "",
            connectionStatus: (d.connection_status as string) ?? "unknown",
            lastSeenAt: (d.last_seen_at as string | null) ?? null,
            lastPositionAt: (d.last_position_at as string | null) ?? null,
            ingestToken: (d.ingest_token as string | null) ?? null,
            createdAt: (d.created_at as string) ?? "",
          };
        }),
      );
    } catch {
      toast.error("Could not load trackers");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const copy = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(key);
      setTimeout(() => setCopied(null), 1500);
      toast.success("Copied");
    } catch {
      toast.error("Copy failed — select and copy manually");
    }
  };

  // Traccar Client strips the query string from Server URL — phones get the
  // token in the path; the laptop agent takes the full ?key= URL.
  const ingestUrl = (t: Tracker) => {
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    return t.kind === "phone"
      ? `${origin}/api/ingest/osmand/${t.ingestToken ?? ""}`
      : `${origin}/api/ingest/osmand?key=${t.ingestToken ?? ""}`;
  };

  const regenerateToken = async (t: Tracker) => {
    setBusy(true);
    try {
      const { supabase } = await import("@/lib/supabase");
      const token = generateToken();
      const { data, error } = await supabase.from("devices").update({ ingest_token: token }).eq("id", t.deviceId).select("id");
      if (error) throw error;
      if (!data?.length) throw new Error("You don't have permission to edit this tracker");
      toast.success("New ingest URL generated — update the device with it");
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not regenerate");
    } finally {
      setBusy(false);
    }
  };

  const saveRename = async () => {
    const name = renameValue.trim();
    if (!renameTarget || !name) return;
    setBusy(true);
    try {
      const { supabase } = await import("@/lib/supabase");
      /* .select() exposes RLS-filtered no-ops: an update the policy blocks
         affects zero rows without raising an error. */
      const { data, error } = await supabase.from("devices").update({ name }).eq("id", renameTarget.deviceId).select("id");
      if (error) throw error;
      if (!data?.length) throw new Error("You don't have permission to rename this tracker");
      toast.success("Tracker renamed");
      setRenameTarget(null);
      refreshAllLiveData();
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not rename");
    } finally {
      setBusy(false);
    }
  };

  const removeTracker = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      const { supabase } = await import("@/lib/supabase");
      const { data, error } = await supabase.from("devices").delete().eq("id", deleteTarget.deviceId).select("id");
      if (error) throw error;
      if (!data?.length) throw new Error("You don't have permission to delete this tracker");
      toast.success(`${deleteTarget.name || "Tracker"} removed`);
      setDeleteTarget(null);
      refreshAllLiveData();
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not delete");
    } finally {
      setBusy(false);
    }
  };

  return (
    <PageContainer className="max-w-[900px]">
      <PageHeader
        title="App Trackers"
        subtitle="Phones and laptops reporting through the AeroTrack agent — manage their ingest links and labels"
        actions={
          <Button render={<Link href="/devices/onboard" />} className="gap-2 rounded-xl shadow-card">
            <Download className="size-4" /> Add Tracker
          </Button>
        }
      />

      {loading ? (
        <Panel className="p-10 text-center text-sm text-muted-foreground">Loading trackers…</Panel>
      ) : trackers.length === 0 ? (
        <Panel className="p-10 text-center">
          <Smartphone className="mx-auto size-8 text-muted-foreground/50" />
          <p className="mt-3 text-sm font-medium">No app trackers yet</p>
          <p className="mt-1 text-[13px] text-muted-foreground">
            Add a phone or laptop tracker to start reporting locations.
          </p>
          <Button render={<Link href="/devices/onboard" />} variant="outline" className="mt-4 rounded-xl">
            Add Tracker
          </Button>
        </Panel>
      ) : (
        <div className="flex flex-col gap-3">
          {trackers.map((t) => {
            const status = moduleStatusMeta(t);
            const Icon = t.kind === "phone" ? Smartphone : Laptop;
            return (
              <Panel key={t.deviceId} className="p-4 sm:p-5">
                <div className="flex flex-wrap items-start gap-3">
                  <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <Icon className="size-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[14.5px] font-semibold">{t.name || "Unnamed tracker"}</span>
                      <Pill tone={status.tone}>{status.label}</Pill>
                      <Pill tone="primary">{t.kind === "phone" ? "Phone" : "Laptop"}</Pill>
                    </div>
                    <div className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-[12px] text-muted-foreground">
                      <span>{t.imei}</span>
                      <span>Last seen {t.lastSeenAt ? timeAgo(t.lastSeenAt) : "never"}</span>
                      {t.kind === "laptop" && (
                        <Link href="/docs" className="font-medium text-primary hover:underline">
                          Laptop agent &amp; docs
                        </Link>
                      )}
                    </div>
                  </div>
                  <div className="flex shrink-0 gap-1.5">
                    <Button
                      render={<Link href={`/tracking?imei=${t.imei}`} />}
                      variant="outline"
                      size="sm"
                      className="h-8 gap-1.5 rounded-lg text-[12px]"
                    >
                      <Navigation className="size-3.5" /> Track
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-8 gap-1.5 rounded-lg text-[12px]"
                      onClick={() => {
                        setRenameValue(t.name);
                        setRenameTarget(t);
                      }}
                    >
                      <Pencil className="size-3.5" /> Rename
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-8 gap-1.5 rounded-lg text-[12px] text-destructive hover:text-destructive"
                      onClick={() => setDeleteTarget(t)}
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                </div>

                {/* Ingest link — the private URL the device reports to */}
                <div className="mt-3 rounded-xl border border-border/60 bg-muted/40 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                      Ingest URL — keep private
                    </span>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 gap-1 rounded-md px-2 text-[11.5px]"
                      disabled={busy}
                      onClick={() => void regenerateToken(t)}
                    >
                      <RefreshCw className="size-3" /> Regenerate
                    </Button>
                  </div>
                  <div className="mt-1.5 flex items-center gap-2">
                    <code className="min-w-0 flex-1 truncate rounded-lg bg-background px-2.5 py-1.5 font-mono text-[11px]">
                      {ingestUrl(t)}
                    </code>
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-8 shrink-0 gap-1.5 rounded-lg text-[12px]"
                      onClick={() => void copy(t.deviceId, ingestUrl(t))}
                    >
                      {copied === t.deviceId ? <Check className="size-3.5 text-success" /> : <Copy className="size-3.5" />}
                      {copied === t.deviceId ? "Copied" : "Copy"}
                    </Button>
                  </div>
                  <p className="mt-1.5 text-[11px] text-muted-foreground">
                    {t.kind === "phone"
                      ? "Paste this as the Server URL in Traccar Client on the phone."
                      : "Pass this as --url when running laptop-agent.py on the laptop."}
                  </p>
                </div>
              </Panel>
            );
          })}
        </div>
      )}

      {/* Rename */}
      <Dialog open={!!renameTarget} onOpenChange={(o) => !o && setRenameTarget(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Rename tracker</DialogTitle>
            <DialogDescription>
              This label appears on Live Tracking, the vehicle list and alerts.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-1.5">
            <Label htmlFor="trk-name">Name</Label>
            <Input
              id="trk-name"
              value={renameValue}
              onChange={(e) => setRenameValue(e.target.value)}
              placeholder="e.g. Tendai's Phone"
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRenameTarget(null)} disabled={busy}>
              Cancel
            </Button>
            <Button onClick={() => void saveRename()} disabled={busy || !renameValue.trim()}>
              {busy ? "Saving…" : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete */}
      <Dialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Remove tracker?</DialogTitle>
            <DialogDescription>
              {deleteTarget?.name || "This tracker"} and its asset will be deleted. The device will stop
              reporting — this cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTarget(null)} disabled={busy}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={() => void removeTracker()} disabled={busy}>
              {busy ? "Removing…" : "Remove"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </PageContainer>
  );
}
