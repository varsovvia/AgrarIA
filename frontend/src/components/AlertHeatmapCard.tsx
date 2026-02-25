import { useEffect, useRef, useMemo } from "react";
import { motion } from "framer-motion";
import { L } from "../lib/leafletHeatSetup";
import RegionSelector from "./RegionSelector";
import { REGION_CENTROIDS } from "../utils/regionCoordinates";

const DARK_TILES = "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png";
const MAP_CENTER: [number, number] = [33.9, -117.9];
const MAP_ZOOM_DEFAULT = 9;
const MAP_ZOOM_REGION = 11;

export type HeatmapIncident = {
  id: string;
  region: string;
  lat?: number | null;
  lon?: number | null;
  problem_type?: string;
  severity?: string;
};

export type HeatmapSummary = {
  by_region: Record<string, number>;
  by_type: Record<string, number>;
};

interface AlertHeatmapCardProps {
  incidents: HeatmapIncident[];
  summary: HeatmapSummary | null;
  selectedRegion: string;
  onRegionChange: (region: string) => void;
}

function getHeatPoints(
  incidents: HeatmapIncident[],
  regionFilter: string
): [number, number, number][] {
  const filtered =
    regionFilter === "All"
      ? incidents
      : incidents.filter((i) => i.region === regionFilter);
  return filtered
    .map((inc) => {
      let lat: number;
      let lon: number;
      if (inc.lat != null && inc.lon != null) {
        lat = inc.lat;
        lon = inc.lon;
      } else {
        const [la, lo] = REGION_CENTROIDS[inc.region] ?? REGION_CENTROIDS.Unknown;
        lat = la;
        lon = lo;
      }
      const intensity =
        inc.severity === "high" ? 2.2 : inc.severity === "medium" ? 1.4 : 1;
      return [lat, lon, intensity] as [number, number, number];
    })
    .filter((p) => Number.isFinite(p[0]) && Number.isFinite(p[1]));
}

function buildRegionTooltip(
  region: string,
  incidents: HeatmapIncident[],
  summary: HeatmapSummary | null
): string {
  const count = summary?.by_region?.[region] ?? incidents.filter((i) => i.region === region).length;
  const regionIncidents = incidents.filter((i) => i.region === region);
  const byType: Record<string, number> = {};
  const bySeverity: Record<string, number> = {};
  regionIncidents.forEach((i) => {
    if (i.problem_type) byType[i.problem_type] = (byType[i.problem_type] ?? 0) + 1;
    if (i.severity) bySeverity[i.severity] = (bySeverity[i.severity] ?? 0) + 1;
  });
  const typeStr =
    Object.keys(byType).length > 0
      ? Object.entries(byType)
          .map(([k, v]) => `${k.replace(/_/g, " ")}: ${v}`)
          .join("; ")
      : "—";
  const sevStr =
    Object.keys(bySeverity).length > 0
      ? Object.entries(bySeverity)
          .map(([k, v]) => `${k}: ${v}`)
          .join("; ")
      : "—";
  return `<div style="font-size:12px;color:#f1f5f9;min-width:160px"><strong>${region}</strong><br/>Alerts (7d): ${count}<br/>By type: ${typeStr}<br/>By severity: ${sevStr}</div>`;
}

export default function AlertHeatmapCard({
  incidents,
  summary,
  selectedRegion,
  onRegionChange,
}: AlertHeatmapCardProps) {
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const heatLayerRef = useRef<L.Layer | null>(null);
  const markersRef = useRef<L.Layer[]>([]);

  const heatPoints = useMemo(
    () => getHeatPoints(incidents, selectedRegion),
    [incidents, selectedRegion]
  );

  useEffect(() => {
    if (!mapRef.current) return;
    const map = L.map(mapRef.current, {
      center: MAP_CENTER,
      zoom: MAP_ZOOM_DEFAULT,
      zoomControl: false,
      attributionControl: false,
    });
    L.tileLayer(DARK_TILES, {
      attribution: "&copy; OpenStreetMap, © CartoDB",
    }).addTo(map);
    L.control
      .zoom({ position: "bottomright" })
      .addTo(map);
    mapInstanceRef.current = map;
    return () => {
      map.remove();
      mapInstanceRef.current = null;
      heatLayerRef.current = null;
      markersRef.current = [];
    };
  }, []);

  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;
    if (heatLayerRef.current) {
      map.removeLayer(heatLayerRef.current);
      heatLayerRef.current = null;
    }
    const heatLayerFn = (L as unknown as { heatLayer: (points: [number, number, number][], opts?: object) => L.Layer }).heatLayer;
    if (heatPoints.length > 0 && heatLayerFn) {
      const heat = heatLayerFn(heatPoints, {
        radius: 40,
        blur: 22,
        maxZoom: 16,
        minOpacity: 0.35,
        max: 2,
        gradient: {
          0.15: "#166534",
          0.4: "#22c55e",
          0.65: "#eab308",
          0.9: "#ef4444",
        },
      });
      heat.addTo(map);
      heatLayerRef.current = heat;
    }
  }, [heatPoints]);

  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;
    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];
    const regions = ["North", "South", "Central", "Unknown"];
    regions.forEach((region) => {
      const coords = REGION_CENTROIDS[region];
      if (!coords) return;
      const circle = L.circle([coords[0], coords[1]], {
        radius: 8000,
        fillOpacity: 0,
        opacity: 0,
        interactive: true,
      });
      const tip = buildRegionTooltip(region, incidents, summary);
      circle.bindTooltip(tip, {
        direction: "top",
        opacity: 1,
        className: "heatmap-region-tooltip",
      });
      circle.addTo(map);
      markersRef.current.push(circle);
    });
  }, [incidents, summary]);

  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;
    if (selectedRegion !== "All") {
      const coords = REGION_CENTROIDS[selectedRegion];
      if (coords) {
        map.flyTo([coords[0], coords[1]], MAP_ZOOM_REGION, { duration: 0.6 });
      }
    } else {
      map.flyTo(MAP_CENTER, MAP_ZOOM_DEFAULT, { duration: 0.6 });
    }
  }, [selectedRegion]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
        <h3 className="text-sm font-medium text-[var(--text-primary)]">
          Regional Alert Heatmap
        </h3>
        <RegionSelector
          value={selectedRegion}
          onChange={onRegionChange}
          includeAll={true}
          variant="select"
          className="min-w-[120px]"
        />
      </div>
      <div
        ref={mapRef}
        className="w-full min-h-[50vh] h-[min(70vh,800px)] rounded-lg overflow-hidden border border-[var(--border-subtle)]"
        aria-label="Regional incident heatmap"
      />
    </motion.div>
  );
}
