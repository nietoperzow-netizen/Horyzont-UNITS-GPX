import dns from 'node:dns/promises';
import type { IncomingMessage, ServerResponse } from 'node:http';
import net from 'node:net';

const REQUEST_TIMEOUT_MS = 8000;
const MAX_BODY_BYTES = 16 * 1024;
const MAX_URL_BYTES = 2048;
const TRACKER_CODE_REGEX = /^[A-Za-z0-9._:-]{1,64}$/;
const MAX_PAST_TIME_SECONDS = 24 * 60 * 60;
const MAX_FUTURE_TIME_SECONDS = 5 * 60;

type VercelRequest = IncomingMessage & {
  body?: unknown;
  method?: string;
};

function sendJson(res: ServerResponse, statusCode: number, payload: Record<string, unknown>) {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

async function readJsonBody(req: VercelRequest): Promise<Record<string, unknown>> {
  if (req.body !== undefined && req.body !== null) {
    if (typeof req.body === 'string') {
      if (Buffer.byteLength(req.body, 'utf8') > MAX_BODY_BYTES) {
        throw new Error('Zbyt duży ładunek żądania.');
      }
      return JSON.parse(req.body || '{}');
    }
    if (typeof req.body === 'object') {
      return req.body as Record<string, unknown>;
    }
  }

  const chunks: Buffer[] = [];
  let totalBytes = 0;

  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    totalBytes += buf.length;
    if (totalBytes > MAX_BODY_BYTES) {
      throw new Error('Zbyt duży ładunek żądania.');
    }
    chunks.push(buf);
  }

  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) return {};
  return JSON.parse(raw);
}

function isPrivateOrBlockedIpv4(ip: string): boolean {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;

  if (a === 0) return true; // 0.0.0.0/8
  if (a === 10) return true; // 10.0.0.0/8
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 CGNAT
  if (a === 127) return true; // 127.0.0.0/8 loopback
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local & cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12 private
  if (a === 192 && b === 0 && parts[2] === 0) return true; // 192.0.0.0/24
  if (a === 192 && b === 0 && parts[2] === 2) return true; // 192.0.2.0/24 TEST-NET-1
  if (a === 192 && b === 168) return true; // 192.168.0.0/16 private
  if (a === 198 && (b === 18 || b === 19)) return true; // 198.18.0.0/15 benchmarking
  if (a >= 224) return true; // Multicast & reserved

  return false;
}

function isPrivateOrBlockedIp(rawIp: string): boolean {
  const ip = rawIp.trim().toLowerCase();
  if (!ip) return true;

  if (net.isIPv4(ip)) {
    return isPrivateOrBlockedIpv4(ip);
  }

  if (net.isIPv6(ip)) {
    if (ip === '::' || ip === '::1') return true;
    if (ip.startsWith('::ffff:')) {
      const mapped = ip.slice('::ffff:'.length);
      if (net.isIPv4(mapped)) {
        return isPrivateOrBlockedIpv4(mapped);
      }
    }
    if (ip.startsWith('fc') || ip.startsWith('fd')) return true;
    if (/^fe[89ab]/.test(ip)) return true;
    if (ip.startsWith('ff')) return true;
    return false;
  }

  return true;
}

async function validateRelayServerUrl(rawServerUrl: unknown): Promise<URL> {
  if (typeof rawServerUrl !== 'string') {
    throw new Error('Brak adresu serwera.');
  }

  const trimmed = rawServerUrl.trim();
  if (!trimmed || trimmed.length > 512) {
    throw new Error('Nieprawidłowy adres serwera.');
  }

  const withScheme = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : trimmed.includes('://')
      ? trimmed
      : `https://${trimmed}`;

  let parsed: URL;
  try {
    parsed = new URL(withScheme);
  } catch {
    throw new Error('Nieprawidłowy format adresu URL serwera.');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Dozwolone są wyłącznie protokoły HTTP oraz HTTPS.');
  }

  if (parsed.username || parsed.password) {
    throw new Error('Adres serwera nie może zawierać danych logowania.');
  }

  const hostname = parsed.hostname.toLowerCase();
  if (
    !hostname ||
    hostname === 'localhost' ||
    hostname.endsWith('.localhost') ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal')
  ) {
    throw new Error('Niedozwolony host docelowy.');
  }

  if (net.isIP(hostname)) {
    if (isPrivateOrBlockedIp(hostname)) {
      throw new Error('Adresy prywatne i lokalne są zablokowane.');
    }
    return parsed;
  }

  const resolved = await dns.lookup(hostname, { all: true });
  if (!resolved || resolved.length === 0) {
    throw new Error('Nie udało się rozwiązać nazwy domeny serwera.');
  }

  for (const record of resolved) {
    if (isPrivateOrBlockedIp(record.address)) {
      throw new Error('Docelowy adres IP serwera jest zablokowany.');
    }
  }

  return parsed;
}

function parseRetryAfterSeconds(headerValue: string | null): number | undefined {
  if (!headerValue) return undefined;
  const trimmed = headerValue.trim();
  if (/^\d+$/.test(trimmed)) {
    const secs = Number.parseInt(trimmed, 10);
    if (Number.isFinite(secs) && secs > 0) {
      return Math.min(3600, secs);
    }
  }
  const parsedDate = Date.parse(trimmed);
  if (Number.isFinite(parsedDate)) {
    const delta = Math.ceil((parsedDate - Date.now()) / 1000);
    if (delta > 0) {
      return Math.min(3600, delta);
    }
  }
  return undefined;
}

export default async function handler(req: VercelRequest, res: ServerResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return sendJson(res, 405, { ok: false, status: 405, serverStatus: 'error', error: 'Method Not Allowed' });
  }

  try {
    const body = await readJsonBody(req);
    const {
      serverUrl,
      method,
      deviceId,
      lat,
      lon,
      timestamp,
      time,
      speed, // m/s (omit if unknown)
      bearing, // 0..360 (omit if unknown)
      alt, // meters -500..10000 (omit if unknown)
      altitude,
      batt // 0..100 (omit if unknown)
    } = body;

    // GPS Relay only accepts HTTP GET
    if (typeof method === 'string' && method.trim().toUpperCase() !== 'GET') {
      return sendJson(res, 405, {
        ok: false,
        status: 405,
        method: 'GET',
        serverStatus: 'error',
        error: 'Serwer GPS Relay przyjmuje wyłącznie żądania HTTP GET (405).'
      });
    }

    const cleanId = typeof deviceId === 'string' ? deviceId.trim() : '';
    if (!TRACKER_CODE_REGEX.test(cleanId)) {
      return sendJson(res, 400, {
        ok: false,
        status: 400,
        serverStatus: 'error',
        error: 'Nieprawidłowy kod trackera (id): dozwolone litery, cyfry, . _ : - (maks. 64 znaki).'
      });
    }

    const numLat = Number(lat);
    const numLon = Number(lon);
    if (!Number.isFinite(numLat) || numLat < -90 || numLat > 90 || !Number.isFinite(numLon) || numLon < -180 || numLon > 180) {
      return sendJson(res, 400, {
        ok: false,
        status: 400,
        serverStatus: 'error',
        error: 'Nieprawidłowe współrzędne geograficzne (-90..90, -180..180).'
      });
    }

    // GPS Relay rejects lat=0 and lon=0 (400)
    if (numLat === 0 && numLon === 0) {
      return sendJson(res, 400, {
        ok: false,
        status: 400,
        serverStatus: 'error',
        error: 'Współrzędne 0,0 są odrzucane przez serwer (brak sygnału GPS).'
      });
    }

    // Time/timestamp: epoch seconds (< 1e11) or milliseconds; must be fresh (-24h .. +5m)
    const nowSeconds = Math.floor(Date.now() / 1000);
    const rawTime = time ?? timestamp;
    let numTimestamp = nowSeconds;
    if (rawTime !== undefined && rawTime !== null && String(rawTime).trim() !== '') {
      const parsedTime = Number(rawTime);
      if (!Number.isFinite(parsedTime) || parsedTime <= 0) {
        return sendJson(res, 400, {
          ok: false,
          status: 400,
          serverStatus: 'error',
          error: 'Nieprawidłowy znacznik czasu (time).'
        });
      }
      const epochSec = parsedTime < 1e11 ? Math.floor(parsedTime) : Math.floor(parsedTime / 1000);
      if (epochSec < nowSeconds - MAX_PAST_TIME_SECONDS || epochSec > nowSeconds + MAX_FUTURE_TIME_SECONDS) {
        return sendJson(res, 400, {
          ok: false,
          status: 400,
          serverStatus: 'error',
          error: 'Znacznik czasu poza dopuszczalnym oknem (-24h / +5 min).'
        });
      }
      numTimestamp = epochSec;
    }

    const parsedUrl = await validateRelayServerUrl(serverUrl);

    // Strip trailing slashes; if root path, default to /osmand
    const cleanPath = parsedUrl.pathname.replace(/\/+$/, '');
    const targetPath = cleanPath || '/osmand';

    // Build exact GET query string: required id, lat, lon, time; optional alt, speed, bearing, batt (omitted when absent)
    const params = new URLSearchParams();
    params.set('id', cleanId);
    params.set('lat', String(Math.round(numLat * 1000000) / 1000000));
    params.set('lon', String(Math.round(numLon * 1000000) / 1000000));
    params.set('time', String(numTimestamp));

    const resolvedAlt = alt ?? altitude;
    if (resolvedAlt !== undefined && resolvedAlt !== null && resolvedAlt !== '' && Number.isFinite(Number(resolvedAlt))) {
      const numAlt = Math.min(10000, Math.max(-500, Number(resolvedAlt)));
      params.set('alt', String(Math.round(numAlt * 10) / 10));
    }

    if (speed !== undefined && speed !== null && speed !== '' && Number.isFinite(Number(speed))) {
      const numSpeed = Math.min(1000, Math.max(0, Number(speed)));
      params.set('speed', String(Math.round(numSpeed * 1000) / 1000));
    }

    if (bearing !== undefined && bearing !== null && bearing !== '' && Number.isFinite(Number(bearing))) {
      let numBearing = ((Number(bearing) % 360) + 360) % 360;
      if (numBearing === 360) numBearing = 0;
      params.set('bearing', String(Math.round(numBearing * 10) / 10));
    }

    if (batt !== undefined && batt !== null && batt !== '' && Number.isFinite(Number(batt))) {
      const numBatt = Math.min(100, Math.max(0, Number(batt)));
      params.set('batt', String(Math.round(numBatt * 10) / 10));
    }

    const targetEndpoint = `${parsedUrl.origin}${targetPath}?${params.toString()}`;
    if (Buffer.byteLength(targetEndpoint, 'utf8') > MAX_URL_BYTES) {
      return sendJson(res, 414, {
        ok: false,
        status: 414,
        method: 'GET',
        serverStatus: 'error',
        error: 'Adres żądania przekracza limit 2048 bajtów (414).',
        targetEndpoint
      });
    }

    // GPS Relay ONLY accepts HTTP GET with parameters in query string (no body)
    const upstreamRes = await fetch(targetEndpoint, {
      method: 'GET',
      headers: {
        Accept: 'application/json'
      },
      redirect: 'manual',
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
    });

    const responseText = await upstreamRes.text().catch(() => '');
    let payload: Record<string, any> = {};
    try {
      payload = responseText ? JSON.parse(responseText) : {};
    } catch {
      payload = { raw: responseText };
    }

    if (upstreamRes.ok) {
      const serverStatus = payload.status === 'ignored' ? 'ignored' : 'ok';
      return sendJson(res, 200, {
        ok: true,
        status: upstreamRes.status,
        method: 'GET',
        serverStatus,
        reason: typeof payload.reason === 'string' ? payload.reason : undefined,
        targetEndpoint
      });
    }

    const retryAfterSeconds = upstreamRes.status === 429
      ? parseRetryAfterSeconds(upstreamRes.headers.get('retry-after')) ?? 15
      : undefined;

    if (retryAfterSeconds !== undefined) {
      res.setHeader('Retry-After', String(retryAfterSeconds));
    }

    const errorReason =
      payload.reason ||
      payload.error ||
      `HTTP ${upstreamRes.status}: ${upstreamRes.statusText || 'Błąd serwera'}`;

    return sendJson(res, upstreamRes.status, {
      ok: false,
      status: upstreamRes.status,
      method: 'GET',
      serverStatus: 'error',
      error: errorReason,
      reason: typeof payload.reason === 'string' ? payload.reason : undefined,
      retryAfterSeconds,
      targetEndpoint
    });
  } catch (error: any) {
    const message = error?.name === 'TimeoutError'
      ? 'Przekroczono czas oczekiwania na odpowiedź serwera GPS Relay.'
      : (error?.message || 'Nie udało się połączyć z serwerem GPS Relay.');
    return sendJson(res, 502, { ok: false, status: 502, serverStatus: 'error', error: message });
  }
}
