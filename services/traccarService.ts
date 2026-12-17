import { OsmAndHttpMethod, Waypoint } from "../types";

export const TRACKER_CODE_REGEX = /^[A-Za-z0-9._:-]{1,64}$/;

export const isValidTrackerCode = (deviceId: string): boolean => {
  return TRACKER_CODE_REGEX.test(deviceId.trim());
};

export interface TraccarSendResult {
  ok: boolean;
  status?: number;
  serverStatus?: 'ok' | 'ignored' | 'error';
  reason?: string;
  method?: OsmAndHttpMethod;
  error?: string;
  retryAfterSeconds?: number;
  targetEndpoint?: string;
  speedMps?: number;
}

export class TraccarTxError extends Error {
  status?: number;
  retryAfterSeconds?: number;
  isClientError: boolean;
  targetEndpoint?: string;

  constructor(
    message: string,
    options?: {
      status?: number;
      retryAfterSeconds?: number;
      targetEndpoint?: string;
    }
  ) {
    super(message);
    this.name = 'TraccarTxError';
    this.status = options?.status;
    this.retryAfterSeconds = options?.retryAfterSeconds;
    this.isClientError =
      typeof options?.status === 'number' &&
      options.status >= 400 &&
      options.status < 500 &&
      options.status !== 429;
    this.targetEndpoint = options?.targetEndpoint;
  }
}

export const normalizeTraccarServerUrl = (serverUrl: string): string => {
  const trimmed = serverUrl.trim().replace(/\/+$/, '');
  if (!trimmed) return 'https://horizongps.bieda.it/osmand';

  const withScheme = /^https?:\/\//i.test(trimmed) || trimmed.includes('://')
    ? trimmed
    : `https://${trimmed}`;

  // Default root path to /osmand for GPS Relay
  try {
    const parsed = new URL(withScheme);
    const cleanPath = parsed.pathname.replace(/\/+$/, '');
    parsed.pathname = cleanPath || '/osmand';
    return parsed.toString();
  } catch {
    if (!withScheme.includes('/osmand') && !withScheme.slice(8).includes('/')) {
      return `${withScheme}/osmand`;
    }
  }

  return withScheme;
};

export interface BuildRelayUrlOptions {
  deviceId: string;
  lat: number;
  lon: number;
  time?: number;
  alt?: number;
  speedMps?: number;
  bearing?: number;
  batt?: number;
}

export const buildRelayRequestUrl = (
  serverUrl: string,
  options: BuildRelayUrlOptions
): string => {
  const cleanUrl = normalizeTraccarServerUrl(serverUrl);
  const params = new URLSearchParams();
  params.set('id', options.deviceId.trim() || 'sec1_dow');
  params.set('lat', String(Math.round(options.lat * 1000000) / 1000000));
  params.set('lon', String(Math.round(options.lon * 1000000) / 1000000));
  params.set('time', String(options.time ?? Math.floor(Date.now() / 1000)));

  if (options.alt !== undefined && Number.isFinite(options.alt)) {
    const clampedAlt = Math.min(10000, Math.max(-500, options.alt));
    params.set('alt', String(Math.round(clampedAlt * 10) / 10));
  }
  if (options.speedMps !== undefined && Number.isFinite(options.speedMps)) {
    const clampedSpeed = Math.min(1000, Math.max(0, options.speedMps));
    params.set('speed', String(Math.round(clampedSpeed * 1000) / 1000));
  }
  if (options.bearing !== undefined && Number.isFinite(options.bearing)) {
    let normBearing = ((options.bearing % 360) + 360) % 360;
    if (normBearing === 360) normBearing = 0;
    params.set('bearing', String(Math.round(normBearing * 10) / 10));
  }
  if (options.batt !== undefined && Number.isFinite(options.batt)) {
    const clampedBatt = Math.min(100, Math.max(0, options.batt));
    params.set('batt', String(Math.round(clampedBatt * 10) / 10));
  }

  return `${cleanUrl}?${params.toString()}`;
};

export const testConnection = async (
  serverUrl: string,
  deviceId: string = 'sec1_dow'
): Promise<TraccarSendResult> => {
  const cleanUrl = normalizeTraccarServerUrl(serverUrl);
  const cleanId = deviceId.trim() || 'sec1_dow';
  const timestamp = Math.floor(Date.now() / 1000);

  if (!isValidTrackerCode(cleanId)) {
    return {
      ok: false,
      status: 400,
      method: 'GET',
      serverStatus: 'error',
      error: 'Nieprawidłowy kod trackera (dozwolone: litery, cyfry, . _ : -, maks. 64 znaki).'
    };
  }

  try {
    const response = await fetch('/api/traccar/send', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        serverUrl: cleanUrl,
        method: 'GET',
        deviceId: cleanId,
        lat: 54.607866,
        lon: 18.032646,
        time: timestamp,
        speed: 1.4,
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
        serverStatus: payload.serverStatus === 'ignored' ? 'ignored' : 'ok',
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
      reason: payload?.reason,
      retryAfterSeconds: payload?.retryAfterSeconds,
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
  speedKmh?: number,
  bearing?: number,
  battery?: number
): Promise<{
  ok: boolean;
  status: number;
  serverStatus: 'ok' | 'ignored';
  reason?: string;
  speedMps?: number;
  targetEndpoint?: string;
}> => {
  const cleanUrl = normalizeTraccarServerUrl(serverUrl);
  const cleanId = deviceId.trim();

  if (!isValidTrackerCode(cleanId)) {
    throw new TraccarTxError(
      'Nieprawidłowy kod trackera (dozwolone: litery, cyfry, . _ : -, maks. 64 znaki).',
      { status: 400 }
    );
  }

  if (
    !Number.isFinite(point.lat) ||
    !Number.isFinite(point.lon) ||
    (point.lat === 0 && point.lon === 0)
  ) {
    throw new TraccarTxError('Brak poprawnej pozycji GPS (współrzędne 0,0 odrzucane).', {
      status: 400
    });
  }

  const timestamp = Math.floor(Date.now() / 1000);

  // Convert speed from km/h to m/s ONLY when provided; omit if absent
  const hasSpeed = typeof speedKmh === 'number' && Number.isFinite(speedKmh) && speedKmh >= 0;
  const speedMps = hasSpeed ? Math.round((speedKmh / 3.6) * 1000) / 1000 : undefined;

  const hasBearing = typeof bearing === 'number' && Number.isFinite(bearing);
  const normBearing = hasBearing
    ? (() => {
        const b = Math.round(((bearing % 360) + 360) % 360 * 10) / 10;
        return b === 360 ? 0 : b;
      })()
    : undefined;

  const hasAlt = typeof point.ele === 'number' && Number.isFinite(point.ele);
  const cleanAlt = hasAlt ? Math.round(Math.min(10000, Math.max(-500, point.ele!)) * 10) / 10 : undefined;

  const hasBatt = typeof battery === 'number' && Number.isFinite(battery);
  const cleanBatt = hasBatt ? Math.round(Math.min(100, Math.max(0, battery)) * 10) / 10 : undefined;

  const bodyPayload: Record<string, unknown> = {
    serverUrl: cleanUrl,
    method: 'GET',
    deviceId: cleanId,
    lat: point.lat,
    lon: point.lon,
    time: timestamp
  };

  if (speedMps !== undefined) bodyPayload.speed = speedMps;
  if (normBearing !== undefined) bodyPayload.bearing = normBearing;
  if (cleanAlt !== undefined) bodyPayload.alt = cleanAlt;
  if (cleanBatt !== undefined) bodyPayload.batt = cleanBatt;

  const response = await fetch('/api/traccar/send', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(bodyPayload)
  });

  const payload = await response.json().catch(() => null);
  if (!response.ok || !payload?.ok) {
    const status = payload?.status ?? response.status;
    throw new TraccarTxError(payload?.error || `HTTP ${status}`, {
      status,
      retryAfterSeconds: payload?.retryAfterSeconds,
      targetEndpoint: payload?.targetEndpoint
    });
  }

  return {
    ok: true,
    status: payload.status ?? 200,
    serverStatus: payload.serverStatus === 'ignored' ? 'ignored' : 'ok',
    reason: payload.reason,
    speedMps,
    targetEndpoint: payload.targetEndpoint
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
