import type {
  CardinalDirection,
  DirectionalRadarSummary,
  FirstDegreeNode,
  GeoPoint,
  NearbyConnectionItem,
  SecondDegreeNode,
} from "../types/domain";

const EARTH_RADIUS_M = 6_371_000;

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

function toDeg(rad: number): number {
  return (rad * 180) / Math.PI;
}

/**
 * Computes great-circle distance in meters using the Haversine formula.
 */
export function haversineDistanceMeters(origin: GeoPoint, target: GeoPoint): number {
  const dLat = toRad(target.lat - origin.lat);
  const dLng = toRad(target.lng - origin.lng);
  const lat1 = toRad(origin.lat);
  const lat2 = toRad(target.lat);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(EARTH_RADIUS_M * c);
}

/**
 * Computes initial compass bearing in degrees [0, 360) from origin to target.
 * 0 = North, 90 = East, 180 = South, 270 = West.
 */
export function bearingDegrees(origin: GeoPoint, target: GeoPoint): number {
  const lat1 = toRad(origin.lat);
  const lat2 = toRad(target.lat);
  const dLng = toRad(target.lng - origin.lng);

  const y = Math.sin(dLng) * Math.cos(lat2);
  const x =
    Math.cos(lat1) * Math.sin(lat2) -
    Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  const brng = (toDeg(Math.atan2(y, x)) + 360) % 360;
  return brng;
}

/**
 * Maps compass bearing [0, 360) to 4 cardinal directions (N / E / S / W).
 */
export function bearingToCardinal(bearing: number): CardinalDirection {
  const normalized = ((bearing % 360) + 360) % 360;
  if (normalized >= 315 || normalized < 45) return "N";
  if (normalized >= 45 && normalized < 135) return "E";
  if (normalized >= 135 && normalized < 225) return "S";
  return "W";
}

export function formatDistanceMeters(meters: number): string {
  if (meters < 1000) {
    return `${Math.max(10, Math.round(meters / 10) * 10)}m`;
  }
  return `${(meters / 1000).toFixed(1)}km`;
}

/**
 * Formats credit amount using 1 cent = 1 Credit ($0.00 .. $10.00 for 0..1000).
 */
export function formatCreditsUsd(credits: number): string {
  const clamped = Math.max(0, Math.round(credits));
  return `$${(clamped / 100).toFixed(2)}`;
}

/**
 * Groups nearby 1st-degree and 2nd-degree connections into North / South / East / West
 * relative to the user's current position, sorting each direction from closest to farthest.
 */
export function buildDirectionalRadar(params: {
  viewerPosition: GeoPoint;
  firstDegree: FirstDegreeNode[];
  secondDegree: SecondDegreeNode[];
}): DirectionalRadarSummary {
  const { viewerPosition, firstDegree, secondDegree } = params;
  const buckets: Record<CardinalDirection, NearbyConnectionItem[]> = {
    N: [],
    S: [],
    E: [],
    W: [],
  };

  for (const node of firstDegree) {
    if (
      typeof node.card.locationLat !== "number" ||
      typeof node.card.locationLng !== "number"
    ) {
      continue;
    }
    const targetPos = { lat: node.card.locationLat, lng: node.card.locationLng };
    const distanceMeters = haversineDistanceMeters(viewerPosition, targetPos);
    const direction = bearingToCardinal(bearingDegrees(viewerPosition, targetPos));

    buckets[direction].push({
      uid: node.uid,
      degree: 1,
      name: node.card.name,
      company: node.card.company,
      title: node.card.title,
      locationTag: node.locationTag ?? node.card.locationTag,
      direction,
      distanceMeters,
      distanceLabel: formatDistanceMeters(distanceMeters),
      isContactAvailable: true,
      phone: node.card.phone,
      email: node.card.email,
    });
  }

  for (const node of secondDegree) {
    if (
      typeof node.locationLat !== "number" ||
      typeof node.locationLng !== "number"
    ) {
      continue;
    }
    const targetPos = { lat: node.locationLat, lng: node.locationLng };
    const distanceMeters = haversineDistanceMeters(viewerPosition, targetPos);
    const direction = bearingToCardinal(bearingDegrees(viewerPosition, targetPos));

    buckets[direction].push({
      uid: node.uid,
      degree: 2,
      name: node.name,
      company: node.company,
      title: node.title,
      locationTag: node.locationTag,
      direction,
      distanceMeters,
      distanceLabel: formatDistanceMeters(distanceMeters),
      mutualCount: node.mutualCount,
      bridgeNames: node.bridgeNames,
      isContactAvailable: node.isUnlocked,
      phone: node.isUnlocked ? node.unlockedPhone : undefined,
      email: node.isUnlocked ? node.unlockedEmail : undefined,
    });
  }

  for (const dir of ["N", "S", "E", "W"] as const) {
    buckets[dir].sort(
      (a, b) => a.distanceMeters - b.distanceMeters || a.degree - b.degree
    );
  }

  const totalNearby =
    buckets.N.length + buckets.S.length + buckets.E.length + buckets.W.length;

  return { buckets, totalNearby };
}
