export const radarRadii = [500, 1000, 5000, 10000] as const;
export type Radius = (typeof radarRadii)[number];
export const compassPoints = ["N", "E", "S", "W", "C"] as const;
export type CompassPoint = (typeof compassPoints)[number];
export type DirectionCount = { first: number; second: number };
export type RadarCounts = Record<Radius, Record<CompassPoint, DirectionCount>>;
export type RadarResponse = { counts: RadarCounts; deadline: number };
export type RadarOperation = { op: "withdraw" | "read" } |
  { op: "share"; lat: number; lng: number; accepted: true };

type LocationFix = {
  coords: { latitude: number; longitude: number; accuracy: number | null };
  timestamp: number;
  mocked?: boolean;
};

export function coarseShare(fix: LocationFix, now: number): RadarOperation {
  const { latitude, longitude, accuracy } = fix.coords;
  if (fix.mocked || !Number.isFinite(latitude) || !Number.isFinite(longitude) ||
    Math.abs(latitude) > 90 || Math.abs(longitude) > 180 ||
    accuracy === null || !Number.isFinite(accuracy) || accuracy < 0 || accuracy > 500 ||
    !Number.isFinite(fix.timestamp) || Math.abs(now - fix.timestamp) > 60_000) {
    throw new Error("Location unavailable");
  }
  return { op: "share", accepted: true, lat: Math.round(latitude * 1000) / 1000,
    lng: Math.round(longitude * 1000) / 1000 };
}

// Only counters survive the network boundary, never identities or coordinates.
export function readRadar(value: unknown, requestedAt: number): RadarResponse | null {
  const data = value as { active?: boolean; expiresAtMs: number; serverTimeMs: number; counts?: RadarCounts } | null;
  if (data?.active === false) return null;
  if (!data?.active || data.active !== true || !Number.isSafeInteger(data.expiresAtMs) || !Number.isSafeInteger(data.serverTimeMs))
    throw new Error("Invalid response");
  const remaining = data.expiresAtMs - data.serverTimeMs;
  if (remaining <= 0 || remaining > 900_000) throw new Error("Invalid lifetime");
  const counts = {} as RadarCounts;
  for (const radius of radarRadii) {
    counts[radius] = {} as RadarCounts[Radius];
    for (const dir of compassPoints) {
      const item = data.counts?.[radius]?.[dir];
      if (!item || !Number.isSafeInteger(item.first) || item.first < 0 ||
          !Number.isSafeInteger(item.second) || item.second < 0) throw new Error("Invalid count");
      counts[radius][dir] = { first: item.first, second: item.second };
    }
  }
  return { counts, deadline: requestedAt + remaining };
}
