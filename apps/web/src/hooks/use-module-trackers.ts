"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useLiveRefreshTick } from "@/hooks/use-live-data";

/**
 * Phone & laptop module trackers — devices-table entities, NOT vehicles.
 * Positions land in `positions` keyed by device_id; the ingest route also
 * hot-caches the latest fix onto devices.last_lat/last_lng/etc., so the
 * module pages read one table for live state.
 */

export type ModuleKind = "phone" | "laptop";

export interface ModuleDevice {
  id: string;
  name: string;
  imei: string;
  protocol: string;
  deviceModel: string;
  trackerKind: string;
  status: string;
  connectionStatus: string;
  batteryLevel: number | null;
  signalStrength: number | null;
  lastSeenAt: string | null;
  lastPositionAt: string | null;
  lastLat: number | null;
  lastLng: number | null;
  lastSpeedKmh: number | null;
  lastCourse: number | null;
  ingestToken: string | null;
  config: Record<string, unknown>;
  pairedDeviceId: string | null;
  createdAt: string;
}

const POLL_MS = 15_000;

const SELECT =
  "id, name, imei, protocol, device_model, status, connection_status, battery_level, signal_strength, " +
  "last_seen_at, last_position_at, last_lat, last_lng, last_speed_kmh, last_course, " +
  "ingest_token, config, paired_device_id, created_at";

/* tracker_kind/config/paired_device_id live in migration 0037. If it isn't
   applied yet, fall back to a narrower SELECT so the page still works. */
const SELECT_WITH_MODULE_COLS = SELECT.replace(
  "device_model,",
  "device_model, tracker_kind,",
).replace(
  "ingest_token,",
  "ingest_token, config, paired_device_id,",
);

function toModule(d: Record<string, unknown>): ModuleDevice {
  return {
    id: d.id as string,
    name: (d.name as string) ?? "",
    imei: (d.imei as string) ?? "",
    protocol: (d.protocol as string) ?? "",
    deviceModel: (d.device_model as string) ?? "",
    trackerKind: (d.tracker_kind as string) ?? "",
    status: (d.status as string) ?? "",
    connectionStatus: (d.connection_status as string) ?? "unknown",
    batteryLevel: (d.battery_level as number | null) ?? null,
    signalStrength: (d.signal_strength as number | null) ?? null,
    lastSeenAt: (d.last_seen_at as string | null) ?? null,
    lastPositionAt: (d.last_position_at as string | null) ?? null,
    lastLat: (d.last_lat as number | null) ?? null,
    lastLng: (d.last_lng as number | null) ?? null,
    lastSpeedKmh: (d.last_speed_kmh as number | null) ?? null,
    lastCourse: (d.last_course as number | null) ?? null,
    ingestToken: (d.ingest_token as string | null) ?? null,
    config: (d.config as Record<string, unknown>) ?? {},
    pairedDeviceId: (d.paired_device_id as string | null) ?? null,
    createdAt: (d.created_at as string) ?? "",
  };
}

export function useModuleTrackers(kind: ModuleKind) {
  const [devices, setDevices] = useState<ModuleDevice[]>([]);
  const [paired, setPaired] = useState<Map<string, ModuleDevice>>(new Map());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const tick = useLiveRefreshTick();
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  const load = useCallback(async () => {
    try {
      const { supabase } = await import("@/lib/supabase");
      const moduleFilter =
        kind === "phone"
          ? "tracker_kind.eq.phone,protocol.eq.osmand,device_model.eq.traccar-client-phone"
          : "tracker_kind.eq.laptop,protocol.eq.laptop-agent,device_model.eq.aerotrack-laptop-agent";
      /* Try the full SELECT first (includes 0037 columns); fall back to the
         narrower SELECT if the migration hasn't been applied yet. */
      let data: unknown[] | null = null;
      let err: { message?: string } | null = null;
      const full = await supabase
        .from("devices")
        .select(SELECT_WITH_MODULE_COLS)
        .or(moduleFilter)
        .order("created_at", { ascending: false });
      if (!full.error) {
        data = full.data as unknown[] | null;
      } else {
        const fallback = await supabase
          .from("devices")
          .select(SELECT)
          .or(kind === "phone" ? "protocol.eq.osmand,device_model.eq.traccar-client-phone" : "protocol.eq.laptop-agent,device_model.eq.aerotrack-laptop-agent")
          .order("created_at", { ascending: false });
        data = fallback.data as unknown[] | null;
        err = fallback.error;
      }
      if (err) throw err;

      const rows = (data ?? []) as unknown as Record<string, unknown>[];
      const list = rows.map((d) => toModule(d));
      setDevices(list);
      setError(null);

      // Fetch paired hardware modules (laptop double-tracking).
      const pairIds = list.map((d) => d.pairedDeviceId).filter((x): x is string => Boolean(x));
      if (pairIds.length) {
        const { data: mods } = await supabase.from("devices").select(SELECT).in("id", pairIds);
        const modRows = (mods ?? []) as unknown as Record<string, unknown>[];
        setPaired(new Map(modRows.map((m) => [m.id as string, toModule(m)])));
      } else {
        setPaired(new Map());
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : "";
      setError(
        /column|schema cache|does not exist/i.test(msg)
          ? "Module tracker columns are missing — run supabase/migrations/0037_module_trackers.sql in the Supabase SQL editor."
          : "Could not load trackers",
      );
    } finally {
      setLoading(false);
    }
  }, [kind]);

  useEffect(() => {
    setLoading(true);
    void load();
    timer.current = setInterval(() => void load(), POLL_MS);

    /* Realtime: devices UPDATE already carries last_lat/last_lng/last_seen_at,
       so a single subscription keeps status + map pins fresh without polling. */
    let channel: ReturnType<typeof import("@/lib/supabase").supabase.channel> | null = null;
    let cancelled = false;
    (async () => {
      try {
        const { supabase } = await import("@/lib/supabase");
        channel = supabase
          .channel(`module-trackers-${kind}`)
          .on(
            "postgres_changes",
            { event: "*", schema: "public", table: "devices" },
            () => {
              if (!cancelled) void load();
            },
          )
          .subscribe();
      } catch {
        /* realtime unavailable — polling still works */
      }
    })();

    return () => {
      cancelled = true;
      if (timer.current) clearInterval(timer.current);
      if (channel) void import("@/lib/supabase").then(({ supabase }) => supabase.removeChannel(channel!));
    };
  }, [load, tick, kind]);

  return { devices, paired, loading, error, reload: load };
}
