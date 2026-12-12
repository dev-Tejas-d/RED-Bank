/**
 * Curated city/area coordinate table so location search works reliably offline
 * and in hackathon demos even without external geocoding APIs.
 */
export const CITY_COORDINATES = {
  bangalore: { lat: 12.9716, lng: 77.5946, label: 'Bangalore' },
  bengaluru: { lat: 12.9716, lng: 77.5946, label: 'Bengaluru' },
  indiranagar: { lat: 12.9784, lng: 77.6408, label: 'Indiranagar, Bengaluru' },
  koramangala: { lat: 12.9352, lng: 77.6245, label: 'Koramangala, Bengaluru' },
  whitefield: { lat: 12.9698, lng: 77.75, label: 'Whitefield, Bengaluru' },
  mumbai: { lat: 19.076, lng: 72.8777, label: 'Mumbai' },
  'navi mumbai': { lat: 19.033, lng: 73.0297, label: 'Navi Mumbai' },
  panvel: { lat: 18.9894, lng: 73.1175, label: 'Panvel, Navi Mumbai' },
  vashi: { lat: 19.0771, lng: 72.9986, label: 'Vashi, Navi Mumbai' },
  kharghar: { lat: 19.0473, lng: 73.0699, label: 'Kharghar, Navi Mumbai' },
  thane: { lat: 19.2183, lng: 72.9781, label: 'Thane' },
  bandra: { lat: 19.0596, lng: 72.8295, label: 'Bandra, Mumbai' },
  andheri: { lat: 19.1136, lng: 72.8697, label: 'Andheri, Mumbai' },
  delhi: { lat: 28.6139, lng: 77.209, label: 'New Delhi' },
  'new delhi': { lat: 28.6139, lng: 77.209, label: 'New Delhi' },
  gurugram: { lat: 28.4595, lng: 77.0266, label: 'Gurugram' },
  noida: { lat: 28.5355, lng: 77.391, label: 'Noida' },
  hyderabad: { lat: 17.385, lng: 78.4867, label: 'Hyderabad' },
  chennai: { lat: 13.0827, lng: 80.2707, label: 'Chennai' },
  pune: { lat: 18.5204, lng: 73.8567, label: 'Pune' },
  kolkata: { lat: 22.5726, lng: 88.3639, label: 'Kolkata' },
  ahmedabad: { lat: 23.0225, lng: 72.5714, label: 'Ahmedabad' },
  jaipur: { lat: 26.9124, lng: 75.7873, label: 'Jaipur' },
  'san francisco': { lat: 37.7749, lng: -122.4194, label: 'San Francisco' },
  'new york': { lat: 40.7128, lng: -74.006, label: 'New York' },
  london: { lat: 51.5074, lng: -0.1278, label: 'London' },
};

/**
 * Great-circle distance between two coordinates in kilometers.
 */
export function haversineDistanceKm(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

/**
 * Resolve a location string to coordinates.
 * Checks curated table first, then optionally queries OpenStreetMap Nominatim.
 */
export async function resolveLocationToCoords(locationText) {
  if (!locationText || typeof locationText !== 'string') {
    return null;
  }

  const normalized = locationText.trim().toLowerCase();
  if (!normalized) return null;

  // 1. Exact match in curated table
  if (CITY_COORDINATES[normalized]) {
    return CITY_COORDINATES[normalized];
  }

  // 2. Try OpenStreetMap Nominatim first for specific areas/suburbs (skip in unit tests)
  if (process.env.NODE_ENV !== 'test') {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3000);
      const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(locationText)}`;
      const res = await fetch(url, {
        signal: controller.signal,
        headers: { 'User-Agent': 'redBank-Hackathon-App/1.0' },
      });
      clearTimeout(timer);
      if (res.ok) {
        const results = await res.json();
        if (Array.isArray(results) && results.length > 0) {
          return {
            lat: Number(results[0].lat),
            lng: Number(results[0].lon),
            label: results[0].display_name.split(',').slice(0, 2).join(', '),
          };
        }
      }
    } catch {
      // Offline or timeout — fall back to curated substring lookup below
    }
  }

  // 3. Offline fallback: match longest known city/area key first (so "navi mumbai" wins over "mumbai")
  const sortedEntries = Object.entries(CITY_COORDINATES).sort((a, b) => b[0].length - a[0].length);
  for (const [key, coords] of sortedEntries) {
    if (normalized.includes(key) || key.includes(normalized)) {
      return coords;
    }
  }

  return null;
}

/**
 * Reverse-geocode coordinates into { city, area, label }.
 * Uses OpenStreetMap Nominatim when online, with nearest known city fallback offline.
 */
export async function reverseGeocodeCoords(lat, lng) {
  const numLat = Number(lat);
  const numLng = Number(lng);
  if (!Number.isFinite(numLat) || !Number.isFinite(numLng)) {
    return null;
  }

  if (process.env.NODE_ENV !== 'test') {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 4000);
      const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(numLat)}&lon=${encodeURIComponent(numLng)}&addressdetails=1`;
      const res = await fetch(url, {
        signal: controller.signal,
        headers: { 'User-Agent': 'redBank-Hackathon-App/1.0' },
      });
      clearTimeout(timer);
      if (res.ok) {
        const data = await res.json();
        const addr = data?.address || {};
        const city =
          addr.city ||
          addr.town ||
          addr.municipality ||
          addr.state_district ||
          addr.county ||
          addr.state ||
          '';
        const area =
          addr.suburb ||
          addr.neighbourhood ||
          addr.quarter ||
          addr.residential ||
          addr.village ||
          addr.city_district ||
          addr.road ||
          '';

        if (city || area) {
          return {
            city: city || area,
            area: area && area !== city ? area : '',
            label: [area, city].filter(Boolean).join(', '),
          };
        }
      }
    } catch {
      // Offline or timeout — fall back to nearest known city below
    }
  }

  // Offline fallback: find nearest curated city/area within 35 km
  let best = null;
  for (const coords of Object.values(CITY_COORDINATES)) {
    const dist = haversineDistanceKm(numLat, numLng, coords.lat, coords.lng);
    if (dist <= 35 && (!best || dist < best.dist)) {
      best = { dist, label: coords.label };
    }
  }

  if (best) {
    const parts = best.label.split(',').map((s) => s.trim());
    if (parts.length >= 2) {
      return { area: parts[0], city: parts.slice(1).join(', '), label: best.label };
    }
    return { area: '', city: parts[0], label: best.label };
  }

  return null;
}
