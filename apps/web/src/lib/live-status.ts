import type { Vehicle, VehicleStatus } from "@aerotrack/shared";

/**
 * The live states shown to operators. Any device that is powered on, has
 * data and is reporting positions is Online — parked, stationary and
 * non-vehicle assets included (engine/ACC state is irrelevant).
 *  - online   → device reporting (green)
 *  - sleeping → operator manually commanded sleep mode (orange)
 *  - offline  → device not reporting (red)
 */
export type LiveStatus = "online" | "sleeping" | "offline";

export function liveStatusOf(status: VehicleStatus): LiveStatus {
  // Powered + reporting = Online, always. Only a silent device is Offline.
  return status === "offline" ? "offline" : "online";
}

export function vehicleLiveStatus(vehicle: Vehicle): LiveStatus {
  if (vehicle.status === "offline") return "offline";
  if (vehicle.sleeping) return "sleeping"; // operator commanded sleep mode
  return "online";
}

/**
 * Canonical live status from raw signals — the single source of truth for
 * any device/vehicle row. A device with a fresh fix is Online regardless of
 * speed or ignition; only >15 min of silence is Offline.
 */
export function liveStatusFromSignals(lastSeenAt: string | null | undefined): LiveStatus {
  const age = lastSeenAt ? Date.now() - new Date(lastSeenAt).getTime() : Infinity;
  return age > 15 * 60_000 ? "offline" : "online";
}

export const LIVE_STATUS: Record<
  LiveStatus,
  { label: string; hex: string; dot: string; chip: string }
> = {
  online: {
    label: "Online",
    hex: "#059669",
    dot: "bg-emerald-500",
    chip: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  },
  sleeping: {
    label: "Sleeping",
    hex: "#ea580c",
    dot: "bg-orange-500",
    chip: "bg-orange-500/10 text-orange-600 dark:text-orange-400",
  },
  offline: {
    label: "Offline",
    hex: "#dc2626",
    dot: "bg-red-500",
    chip: "bg-red-500/10 text-red-600 dark:text-red-400",
  },
};

export type ModuleLiveStatus = LiveStatus | "never" | "inactive";

export interface ModuleStatusSignals {
  status?: string | null;
  connectionStatus?: string | null;
  lastSeenAt?: string | null;
  lastPositionAt?: string | null;
}

const ONLINE_WINDOW_MS = 15 * 60_000;

function statusLabel(status: string): string {
  return status ? status.charAt(0).toUpperCase() + status.slice(1) : "Inactive";
}

/**
 * Canonical status for phone/laptop module trackers. Devices that have been
 * registered but have never reported are "never" rather than offline, and a
 * non-active device lifecycle state (inactive/lost/maintenance) is preserved
 * instead of being flattened into Online/Offline.
 */
export function moduleLiveStatus(signals: ModuleStatusSignals): ModuleLiveStatus {
  if (signals.status && signals.status !== "active") return "inactive";
  if (signals.connectionStatus === "sleeping") return "sleeping";

  const lastReport = signals.lastSeenAt ?? signals.lastPositionAt;
  if (!lastReport) return "never";

  const age = Date.now() - new Date(lastReport).getTime();
  return Number.isFinite(age) && age <= ONLINE_WINDOW_MS ? "online" : "offline";
}

export function moduleStatusMeta(signals: ModuleStatusSignals): {
  status: ModuleLiveStatus;
  label: string;
  tone: "success" | "warning" | "danger" | "muted";
} {
  const status = moduleLiveStatus(signals);
  if (status === "inactive") {
    return { status, label: statusLabel(signals.status ?? "inactive"), tone: "muted" };
  }
  if (status === "never") return { status, label: "Never seen", tone: "muted" };
  return { status, label: LIVE_STATUS[status].label, tone: status === "online" ? "success" : status === "sleeping" ? "warning" : "danger" };
}
