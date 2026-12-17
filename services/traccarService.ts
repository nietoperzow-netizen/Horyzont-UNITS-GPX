import { OsmAndHttpMethod, Waypoint } from "../types";

export interface TraccarSendResult {
  ok: boolean;
  status?: number;
  serverStatus?: 'ok' | 'ignored' | 'error';
  reason?: string;
  method?: OsmAndHttpMethod;
  error?: string;
  targetEndpoint?: string;
}

export const normalizeTraccarServerUrl = (serverUrl: string): string => {
  const trimmed = serverUrl.trim().replace(/\/+$/, '');
  if (!trimmed) return 'https://horizongps.bieda.it/osmand';
  
  let withScheme = /^https?:\/\//i.test(trimmed) || trimmed.includes('://')
    ? trimmed
    : `https://${trimmed}`;

  // If path is missing or just host, append /osmand for Node_GPS_Relay
  try {
    const parsed = new URL(withScheme);
    if (!parsed.pathname || parsed.pathname === '/') {
      parsed.pathname = '/osmand';
      return parsed.toString();
    }
  } catch {
    // fallback string logic
    if (!withScheme.includes('/osmand') && !withScheme.slice(8).includes('/')) {
      return `${withScheme}/osmand`;
    }
  }

  return withScheme;
};

export const testConnection = async (
  serverUrl: string,
  deviceId: string = 'sec1_dow',
  method: OsmAndHttpMethod = 'GET'
): Promise<TraccarSendResult> => {
  const cleanUrl = normalizeTraccarServerUrl(serverUrl);
  const timestamp = Math.floor(Date.now() / 1000);

  try {
    const response = await fetch('/api/traccar/send', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        serverUrl: cleanUrl,
        method: 'GET',
        deviceId: deviceId.trim() || 'sec1_dow',
        lat: 54.607866,
        lon: 18.032646,
        time: timestamp,
        speed: 1.4, // ~5 km/h in m/s
        bearing: 90,
        alt: 75,
        batt: 100
      })
    });

    const payload = await response.json().catch(() => null);
    if (response.ok && payload?.ok) {
      return {
        ok: true,
        status: payload.status ?? 200,
        serverStatus: payload.serverStatus ?? 'ok',
        reason: payload.reason,
        method: 'GET',
        targetEndpoint: payload.targetEndpoint
      };
    }
    return {
      ok: false,
      status: payload?.status ?? response.status,
      serverStatus: 'error',
      method: 'GET',
      error: payload?.error || `HTTP ${response.status}`,
      targetEndpoint: payload?.targetEndpoint
    };
  } catch (err: any) {
    return {
      ok: false,
      method: 'GET',
      serverStatus: 'error',
      error: err?.message || 'Błąd połączenia sieciowego'
    };
  }
};

export const sendLocationUpdate = async (
  serverUrl: string,
  deviceId: string,
  point: Waypoint,
  speedKmh: number = 0,
  bearing: number = 0,
  battery: number = 100,
  _method: OsmAndHttpMethod = 'GET'
): Promise<{ ok: boolean; serverStatus: 'ok' | 'ignored'; reason?: string; speedMps: number }> => {
  const cleanUrl = normalizeTraccarServerUrl(serverUrl);
  const timestamp = Math.floor(Date.now() / 1000);

  // Convert speed from km/h to m/s (Node_GPS_Relay expects RAW_SPEED_UNIT = 'm/s')
  const speedMps = Math.round((Math.max(0, speedKmh) / 3.6) * 1000) / 1000;

  const response = await fetch('/api/traccar/send', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      serverUrl: cleanUrl,
      deviceId: deviceId.trim(),
      lat: point.lat,
      lon: point.lon,
      time: timestamp,
      speed: speedMps,
      bearing: Math.round(((bearing % 360) + 360) % 360 * 10) / 10,
      alt: point.ele !== undefined ? Math.round(point.ele * 10) / 10 : undefined,
      batt: Math.round(battery)
    })
  });

  const payload = await response.json().catch(() => null);
  if (!response.ok || !payload?.ok) {
    throw new Error(payload?.error || `HTTP ${response.status}`);
  }

  return {
    ok: true,
    serverStatus: payload.serverStatus === 'ignored' ? 'ignored' : 'ok',
    reason: payload.reason,
    speedMps
  };
};

export const calculateBearing = (startLat: number, startLon: number, destLat: number, destLon: number): number => {
  const startLatRad = toRadians(startLat);
  const startLonRad = toRadians(startLon);
  const destLatRad = toRadians(destLat);
  const destLonRad = toRadians(destLon);

  const y = Math.sin(destLonRad - startLonRad) * Math.cos(destLatRad);
  const x = Math.cos(startLatRad) * Math.sin(destLatRad) -
            Math.sin(startLatRad) * Math.cos(destLatRad) * Math.cos(destLonRad - startLonRad);
  
  let brng = Math.atan2(y, x);
  brng = toDegrees(brng);
  return (brng + 360) % 360;
};

const toRadians = (degrees: number) => degrees * Math.PI / 180;
const toDegrees = (radians: number) => radians * 180 / Math.PI;
