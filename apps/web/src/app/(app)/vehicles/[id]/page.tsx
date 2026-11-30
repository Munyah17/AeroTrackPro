"use client";

import { use, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  Battery,
  Fuel,
  Gauge,
  MapPin,
  Pencil,
  Radio,
  Route as RouteIcon,
  History,
  Satellite,
  ShieldCheck,
  Signal,
  Timer,
  User,
  Wrench,
} from "lucide-react";
import { toast } from "sonner";
import { refreshAllLiveData, useDrivers, useMaintenanceItems, useTrips } from "@/hooks/use-live-data";
import { useFleet } from "@/hooks/use-fleet";
import { usePositionHistory } from "@/hooks/use-position-history";
import { getDeviceModel } from "@aerotrack/protocols";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { PageContainer, Panel } from "@/components/shared/page";
import { Pill, VehicleStatusChip } from "@/components/shared/status";
import { coords, haversineKm, km, kmh, mapLinks, shortDate, shortDateTime, timeAgo } from "@/lib/format";

const FleetMap = dynamic(() => import("@/components/map/fleet-map").then((m) => m.FleetMap), {
  ssr: false,
  loading: () => <Skeleton className="h-full w-full rounded-2xl" />,
});

const HISTORY_RANGES = [
  { label: "1h", ms: 60 * 60_000 },
  { label: "6h", ms: 6 * 60 * 60_000 },
  { label: "24h", ms: 24 * 60 * 60_000 },
  { label: "7d", ms: 7 * 24 * 60 * 60_000 },
] as const;

export default function VehicleDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { vehicles, ready } = useFleet();
  const { rows: drivers } = useDrivers();
  const { rows: trips } = useTrips();
  const { rows: maintenance } = useMaintenanceItems();
  const vehicleId = vehicles.find((v) => v.id === id)?.id;
  const [historyMs, setHistoryMs] = useState<number>(0);
  const [editOpen, setEditOpen] = useState(false);
  const [editName, setEditName] = useState("");
  const [editPlate, setEditPlate] = useState("");
  const [saving, setSaving] = useState(false);
  const { points: historyPoints, loading: historyLoading } = usePositionHistory(
    vehicleId,
    historyMs,
  );
  const replay = useMemo(() => {
    if (historyPoints.length < 2) return null;
    return {
      coords: historyPoints.map((p) => [Number(p.lng), Number(p.lat)] as [number, number]),
      times: historyPoints.map((p) => new Date(p.recorded_at).getTime()),
    };
  }, [historyPoints]);
  const historyPath = replay?.coords;
  const historyDistanceKm = historyPoints.reduce((sum, p, i) => {
    const prev = historyPoints[i - 1];
    return prev ? sum + haversineKm(Number(prev.lat), Number(prev.lng), Number(p.lat), Number(p.lng)) : sum;
  }, 0);

  const vehicle = vehicles.find((v) => v.id === id);

  /* Wait for the first fleet fetch before deciding the vehicle doesn't
     exist — `live` is only true after a successful load, so gating on it
     404'd on every fresh page load. */
  if (!vehicle && !ready) {
    return (
      <PageContainer>
        <Skeleton className="h-40 w-full rounded-2xl" />
      </PageContainer>
    );
  }
  if (!vehicle) notFound();

  const driver = drivers.find((d) => d.id === vehicle.driverId);
  const device = getDeviceModel(vehicle.deviceModelId);
  const vehicleTrips = trips.filter((t) => t.vehicleId === vehicle.id).slice(0, 6);
  const lastTrip = vehicleTrips[0];
  const vehicleMaintenance = maintenance.filter((m) => m.vehicleId === vehicle.id);

  const saveRename = async () => {
    const name = editName.trim();
    if (!name) return toast.error("Name is required");
    setSaving(true);
    try {
      const { supabase } = await import("@/lib/supabase");
      /* .select() returns the touched rows — an RLS-filtered update affects
         zero rows WITHOUT raising an error, which used to fake a success. */
      const { data, error } = await supabase
        .from("vehicles")
        .update({ name, plate: editPlate.trim() })
        .eq("id", vehicle.id)
        .select("id");
      if (error) throw error;
      if (!data?.length) throw new Error("You don't have permission to edit this vehicle");
      toast.success("Vehicle renamed");
      setEditOpen(false);
      refreshAllLiveData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save");
    } finally {
      setSaving(false);
    }
  };

  /* Position-history trace + replay path for the map. */
  const mapPath = historyPath ?? lastTrip?.path;

  return (
    <PageContainer>
      {/* Header */}
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <Button render={<Link href="/vehicles" />} variant="ghost" size="icon" className="rounded-xl">
          <ArrowLeft className="size-4.5" />
        </Button>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-2xl font-bold tracking-tight">{vehicle.name || vehicle.plate}</h2>
            <VehicleStatusChip status={vehicle.status} sleeping={vehicle.sleeping} />
            {vehicle.blocked && <Pill tone="danger">Immobilized</Pill>}
          </div>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {vehicle.name && vehicle.plate && vehicle.name !== vehicle.plate ? `${vehicle.plate} · ` : ""}
            {vehicle.make} {vehicle.model} {vehicle.year} · {vehicle.color}
          </p>
        </div>
        <Button
          variant="outline"
          className="rounded-xl"
          onClick={() => {
            setEditName(vehicle.name || vehicle.plate);
            setEditPlate(vehicle.plate === vehicle.name ? "" : vehicle.plate);
            setEditOpen(true);
          }}
        >
          <Pencil className="size-4" /> Rename
        </Button>
        <Button render={<Link href="/commands" />} variant="outline" className="rounded-xl">
          Send Command
        </Button>
        <Button render={<Link href="/tracking" />} className="rounded-xl shadow-card">
          Track Live
        </Button>
      </div>

      {/* Quick stats */}
      <div className="mb-4 grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 md:grid-cols-3 xl:grid-cols-6">
        {[
          { icon: Gauge, label: "Speed", value: kmh(vehicle.position.speedKmh) },
          { icon: RouteIcon, label: "Odometer", value: `${vehicle.odometerKm.toLocaleString()} km` },
          { icon: Timer, label: "Engine hours", value: `${vehicle.engineHours.toLocaleString()} h` },
          ...(vehicle.fuelLevelPct !== undefined
            ? [{ icon: Fuel, label: "Fuel", value: `${vehicle.fuelLevelPct}%` }]
            : []),
          ...(vehicle.batteryVoltage !== undefined
            ? [{ icon: Battery, label: "Battery", value: `${vehicle.batteryVoltage} V` }]
            : []),
          { icon: Signal, label: "GSM", value: `${vehicle.gsmSignal}%` },
          { icon: Satellite, label: "Satellites", value: String(vehicle.satellites) },
        ]
          .slice(0, 6)
          .map((s) => (
            <Panel key={s.label} className="flex items-center gap-3 p-3.5">
              <s.icon className="size-4.5 text-primary" />
              <div>
                <div className="text-[14px] font-bold tabular-nums">{s.value}</div>
                <div className="text-[11px] text-muted-foreground">{s.label}</div>
              </div>
            </Panel>
          ))}
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        {/* Map */}
        <Panel className="overflow-hidden xl:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 px-4 py-3.5">
            <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-0.5">
              <MapPin className="size-4 shrink-0 text-primary" />
              <span className="min-w-0 truncate text-[13.5px] font-medium">{vehicle.position.address}</span>
              <span className="text-[11.5px] text-muted-foreground">{timeAgo(vehicle.position.updatedAt)}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <History className="size-3.5 text-muted-foreground" />
              {HISTORY_RANGES.map((r) => (
                <Button
                  key={r.label}
                  size="xs"
                  variant={historyMs === r.ms ? "default" : "outline"}
                  className="rounded-lg"
                  onClick={() => setHistoryMs((cur) => (cur === r.ms ? 0 : r.ms))}
                >
                  {r.label}
                </Button>
              ))}
              <Button
                render={<a href={mapLinks.google(vehicle.position.lat, vehicle.position.lng)} target="_blank" rel="noreferrer" />}
                size="xs"
                variant="outline"
                className="rounded-lg"
              >
                Google Maps
              </Button>
              <Button
                render={<a href={mapLinks.waze(vehicle.position.lat, vehicle.position.lng)} target="_blank" rel="noreferrer" />}
                size="xs"
                variant="outline"
                className="rounded-lg"
              >
                Waze
              </Button>
            </div>
          </div>
          <div className="h-[380px]">
            <FleetMap
              vehicles={[vehicle]}
              selectedId={vehicle.id}
              path={mapPath}
              replay={replay}
              center={historyPath?.length ? [historyPath[historyPath.length - 1]![0], historyPath[historyPath.length - 1]![1]] : [vehicle.position.lng, vehicle.position.lat]}
              zoom={12.5}
            />
          </div>
          <div className="border-t border-border/60 px-4 py-2.5 text-[11.5px] text-muted-foreground">
            {coords(vehicle.position.lat, vehicle.position.lng)}
            {historyMs > 0 && (
              <span>
                {" "}
                · history: {historyLoading ? "loading…" : `${historyPoints.length} fixes, ${km(historyDistanceKm)}`}
                {historyPoints.length > 1 &&
                  ` · ${shortDateTime(historyPoints[0]!.recorded_at)} → ${shortDateTime(historyPoints[historyPoints.length - 1]!.recorded_at)}`}
              </span>
            )}
            {!historyMs && lastTrip && <span> · showing last trip route ({km(lastTrip.distanceKm)})</span>}
          </div>
        </Panel>

        {/* Right column */}
        <div className="flex flex-col gap-4">
          <Panel className="p-5">
            <h3 className="flex items-center gap-2 text-[14px] font-semibold">
              <User className="size-4 text-primary" /> Assignment
            </h3>
            <div className="mt-3 space-y-2 text-[13px]">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Driver</span>
                <span className="font-medium">{driver?.name ?? "Unassigned"}</span>
              </div>
              {driver && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Behavior score</span>
                  <span className="font-medium tabular-nums">{driver.behaviorScore}/100</span>
                </div>
              )}
            </div>
          </Panel>

          <Panel className="p-5">
            <h3 className="flex items-center gap-2 text-[14px] font-semibold">
              <Radio className="size-4 text-primary" /> Device
            </h3>
            <div className="mt-3 space-y-2 text-[13px]">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Model</span>
                <span className="font-medium">{device?.vendor} {device?.model}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Protocol</span>
                <Pill tone="primary">{device?.protocol.toUpperCase()}</Pill>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">IMEI</span>
                <span className="font-mono text-[12px]">{vehicle.imei}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">SIM</span>
                <span className="font-medium">{vehicle.simMsisdn}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Health score</span>
                <span className="font-bold tabular-nums text-success">{vehicle.healthScore}</span>
              </div>
            </div>
          </Panel>

          <Panel className="p-5">
            <h3 className="flex items-center gap-2 text-[14px] font-semibold">
              <ShieldCheck className="size-4 text-primary" /> Compliance
            </h3>
            <div className="mt-3 space-y-2 text-[13px]">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Insurance expiry</span>
                <span className="font-medium">{vehicle.insuranceExpiry ? shortDate(vehicle.insuranceExpiry) : "—"}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">License expiry</span>
                <span className="font-medium">{vehicle.licenseExpiry ? shortDate(vehicle.licenseExpiry) : "—"}</span>
              </div>
            </div>
          </Panel>
        </div>
      </div>

      {/* Trips + maintenance */}
      <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Panel className="overflow-hidden">
          <div className="flex items-center justify-between border-b border-border/60 px-5 py-4">
            <h3 className="text-[14px] font-semibold">Recent Trips</h3>
            <Link href="/trips" className="text-[12.5px] font-medium text-primary hover:underline">All trips</Link>
          </div>
          <div className="divide-y divide-border/50">
            {vehicleTrips.length === 0 && (
              <div className="p-8 text-center text-[13px] text-muted-foreground">No recorded trips yet.</div>
            )}
            {vehicleTrips.map((t) => (
              <div key={t.id} className="flex items-center gap-3 px-5 py-3">
                <RouteIcon className="size-4 shrink-0 text-primary" />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[12.5px] font-medium">
                    {t.startAddress} → {t.endAddress}
                  </div>
                  <div className="text-[11px] text-muted-foreground">{shortDateTime(t.startAt)}</div>
                </div>
                <div className="text-right text-[12px] tabular-nums">
                  <div className="font-semibold">{km(t.distanceKm)}</div>
                  <div className="text-muted-foreground">{Math.floor(t.durationMin / 60)}h {t.durationMin % 60}m</div>
                </div>
              </div>
            ))}
          </div>
        </Panel>

        <Panel className="overflow-hidden">
          <div className="flex items-center justify-between border-b border-border/60 px-5 py-4">
            <h3 className="text-[14px] font-semibold">Maintenance</h3>
            <Link href="/maintenance" className="text-[12.5px] font-medium text-primary hover:underline">Schedule</Link>
          </div>
          <div className="divide-y divide-border/50">
            {vehicleMaintenance.length === 0 && (
              <div className="p-8 text-center text-[13px] text-muted-foreground">No maintenance scheduled.</div>
            )}
            {vehicleMaintenance.map((m) => (
              <div key={m.id} className="flex items-center gap-3 px-5 py-3">
                <Wrench className="size-4 shrink-0 text-primary" />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[12.5px] font-medium">{m.title}</div>
                  <div className="text-[11px] text-muted-foreground">Due {shortDate(m.dueDate)}</div>
                </div>
                <Pill tone={m.status === "overdue" ? "danger" : m.status === "completed" ? "success" : "info"}>
                  {m.status}
                </Pill>
              </div>
            ))}
          </div>
        </Panel>
      </div>

      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Rename vehicle</DialogTitle>
            <DialogDescription>
              This label is what everyone sees on Live Tracking, the vehicle list and alerts —
              e.g. a registration number or &quot;Toyota Corolla ACT-7038&quot;.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="veh-name">Name</Label>
              <Input
                id="veh-name"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                placeholder="e.g. Toyota Corolla ACT-7038"
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="veh-plate">
                Plate / reg number <span className="font-normal text-muted-foreground">(optional)</span>
              </Label>
              <Input
                id="veh-plate"
                value={editPlate}
                onChange={(e) => setEditPlate(e.target.value)}
                placeholder="Leave blank if there is no plate"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button onClick={() => void saveRename()} disabled={saving || !editName.trim()}>
              {saving ? "Saving…" : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </PageContainer>
  );
}
