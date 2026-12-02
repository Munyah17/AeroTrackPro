"use client";

import { useEffect, useRef } from "react";
import maplibregl, { Map as MlMap, Marker } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { MAP_CENTER } from "@aerotrack/shared";
import { DEFAULT_PROVIDER, styleFor } from "@/lib/map-providers";
import { moduleLiveStatus } from "@/lib/live-status";
import type { ModuleDevice } from "@/hooks/use-module-trackers";

/**
 * Lightweight live map for phone/laptop module trackers. Devices with a
 * fresh fix get a colored flag marker; clicking a marker selects the module.
 */

const ONLINE_HEX = "#16a34a";
const OFFLINE_HEX = "#dc2626";
const UNKNOWN_HEX = "#64748b";

function pinElement(color: string, label: string, sub: string): HTMLDivElement {
  const el = document.createElement("div");
  el.className = "cursor-pointer";
  el.innerHTML = `
    <div style="display:flex;flex-direction:column;align-items:flex-start;">
      <div style="background:${color};color:#fff;font-size:10px;font-weight:600;padding:2px 6px;border-radius:6px;white-space:nowrap;box-shadow:0 1px 4px rgb(0 0 0/.3);margin-bottom:1px;max-width:160px;overflow:hidden;text-overflow:ellipsis;">${label}</div>
      ${sub ? `<div style="background:rgba(255,255,255,.92);color:#0f172a;font-size:9px;font-weight:500;padding:1px 5px;border-radius:5px;white-space:nowrap;box-shadow:0 1px 3px rgb(0 0 0/.25);margin-bottom:2px;">${sub}</div>` : ""}
      <svg width="14" height="20" viewBox="0 0 14 20">
        <line x1="2.5" y1="1" x2="2.5" y2="20" stroke="${color}" stroke-width="2.2" stroke-linecap="round"/>
        <path d="M4 1.5h9l-2.6 3.4L13 8.5H4z" fill="${color}"/>
      </svg>
    </div>`;
  return el;
}

function statusColor(d: ModuleDevice): string {
  switch (moduleLiveStatus(d)) {
    case "online":
      return ONLINE_HEX;
    case "sleeping":
      return "#d97706";
    case "offline":
      return OFFLINE_HEX;
    default:
      return UNKNOWN_HEX;
  }
}

function subLabel(d: ModuleDevice): string {
  if (d.lastSpeedKmh != null && d.lastSpeedKmh > 1) return `${Math.round(d.lastSpeedKmh)} km/h`;
  if (d.batteryLevel != null) return `${d.batteryLevel}%`;
  return "";
}

export function ModuleMap({
  devices,
  selectedId,
  onSelect,
  className,
}: {
  devices: ModuleDevice[];
  selectedId?: string | null;
  onSelect?: (id: string) => void;
  className?: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MlMap | null>(null);
  const markersRef = useRef<Map<string, Marker>>(new Map());
  const fittedRef = useRef(false);
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;

  // Init once.
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const dark = document.documentElement.classList.contains("dark");
    const map = new maplibregl.Map({
      container: containerRef.current,
      style: styleFor(DEFAULT_PROVIDER, dark),
      center: MAP_CENTER as [number, number],
      zoom: 11,
      attributionControl: { compact: true },
    });
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
    mapRef.current = map;
    const markers = markersRef.current;
    return () => {
      map.remove();
      mapRef.current = null;
      markers.clear();
      fittedRef.current = false;
    };
  }, []);

  // Sync markers whenever the device list changes.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const seen = new Set<string>();
    const points: [number, number][] = [];

    for (const d of devices) {
      if (d.lastLat == null || d.lastLng == null) continue;
      seen.add(d.id);
      const pos: [number, number] = [d.lastLng, d.lastLat];
      points.push(pos);

      let marker = markersRef.current.get(d.id);
      if (!marker) {
        const el = pinElement(statusColor(d), d.name || "Tracker", subLabel(d));
        el.addEventListener("click", () => onSelectRef.current?.(d.id));
        marker = new maplibregl.Marker({ element: el, anchor: "bottom" }).setLngLat(pos).addTo(map);
        markersRef.current.set(d.id, marker);
      } else {
        marker.setLngLat(pos);
        const el = marker.getElement();
        el.innerHTML = pinElement(statusColor(d), d.name || "Tracker", subLabel(d)).innerHTML;
        el.classList.add("cursor-pointer");
        el.onclick = () => onSelectRef.current?.(d.id);
      }
    }

    for (const [id, m] of markersRef.current) {
      if (!seen.has(id)) {
        m.remove();
        markersRef.current.delete(id);
      }
    }

    // Fit bounds once when the first fixes arrive.
    if (!fittedRef.current && points.length > 0) {
      fittedRef.current = true;
      if (points.length === 1) {
        map.easeTo({ center: points[0], zoom: 14 });
      } else {
        const bounds = new maplibregl.LngLatBounds();
        points.forEach((p) => bounds.extend(p));
        map.fitBounds(bounds, { padding: 60, maxZoom: 13, duration: 600 });
      }
    }
  }, [devices]);

  // Selected ring — rebuild marker element for the selected device.
  useEffect(() => {
    if (!selectedId) return;
    const d = devices.find((x) => x.id === selectedId);
    const marker = markersRef.current.get(selectedId ?? "");
    const map = mapRef.current;
    if (d?.lastLat != null && d.lastLng != null && marker) {
      marker.setLngLat([d.lastLng, d.lastLat]);
      map?.easeTo({ center: [d.lastLng, d.lastLat], zoom: Math.max(map.getZoom(), 13), duration: 400 });
    }
  }, [selectedId, devices]);

  return <div ref={containerRef} className={className ?? "h-[320px] w-full rounded-2xl sm:h-[380px]"} />;
}
