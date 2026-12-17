import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  Download,
  FileJson,
  Github,
  Loader2,
  Radio,
  Share2,
  Upload,
  XCircle
} from 'lucide-react';
import { SimulationConfig } from '../types';
import {
  buildRelayRequestUrl,
  isValidTrackerCode,
  normalizeTraccarServerUrl,
  TraccarSendResult
} from '../services/traccarService';
import { Button, Card, CardDescription, CardTitle, InfoHint, Input, cn } from './ui';

export interface TransmitterTelemetry {
  timestamp: Date;
  deviceId: string;
  status?: number;
  serverStatus?: 'ok' | 'ignored' | 'error';
  reason?: string;
  error?: string;
  targetEndpoint?: string;
  retryAfterSeconds?: number;
}

interface ServerConfigTabProps {
  config: SimulationConfig;
  activeTestDeviceId: string;
  lastTxTelemetry?: TransmitterTelemetry | null;
  onChangeConfig: (updater: (prev: SimulationConfig) => SimulationConfig) => void;
  onApplyServerUrl: (serverUrl: string) => Promise<TraccarSendResult>;
  onShareConfig: () => void;
  onToggleTestMode: () => void;
  onExportSettings: () => void;
  onImportSettings: (e: React.ChangeEvent<HTMLInputElement>) => void;
  labels: {
    sectionServer: string;
    serverSectionSubtitle: string;
    labelServerUrl: string;
    tooltipServerUrl: string;
    labelHttpMethod: string;
    tooltipHttpMethod: string;
    httpMethodGetDesc: string;
    httpMethodPostDesc: string;
    btnApplyServer: string;
    btnCheckingServer: string;
    serverUrlPendingHint: string;
    serverConnectedPrefix: string;
    serverFailedPrefix: string;
    labelInterval: string;
    tooltipInterval: string;
    labelSpeed: string;
    tooltipSpeed: string;
    btnShare: string;
    btnDiagnostic: string;
    backupTitle: string;
    backupDesc: string;
    btnExportJson: string;
    btnImportJson: string;
    authorCredit: string;
  };
}

const INTERVAL_PRESETS_MS = [
  { label: '10 s', ms: 10000 },
  { label: '15 s (zal.)', ms: 15000 },
  { label: '30 s', ms: 30000 }
];

const ServerConfigTab: React.FC<ServerConfigTabProps> = ({
  config,
  activeTestDeviceId,
  lastTxTelemetry,
  onChangeConfig,
  onApplyServerUrl,
  onShareConfig,
  onToggleTestMode,
  onExportSettings,
  onImportSettings,
  labels
}) => {
  const [draftServerUrl, setDraftServerUrl] = useState(config.serverUrl);
  const [isApplying, setIsApplying] = useState(false);
  const [applyResult, setApplyResult] = useState<(TraccarSendResult & { testedUrl: string; deviceId: string }) | null>(null);

  useEffect(() => {
    setDraftServerUrl(config.serverUrl);
  }, [config.serverUrl]);

  const normalizedDraft = normalizeTraccarServerUrl(draftServerUrl);
  const normalizedSaved = normalizeTraccarServerUrl(config.serverUrl);
  const hasPendingChange = normalizedDraft !== normalizedSaved;
  const isCodeValid = isValidTrackerCode(activeTestDeviceId);

  const previewGetUrl = useMemo(() => {
    return buildRelayRequestUrl(normalizedDraft, {
      deviceId: activeTestDeviceId || 'sec1_dow',
      lat: 54.607866,
      lon: 18.032646,
      time: 1765195200,
      alt: 75,
      speedMps: 8.333,
      bearing: 90,
      batt: 100
    });
  }, [normalizedDraft, activeTestDeviceId]);

  const previewUrlBytes = useMemo(() => new TextEncoder().encode(previewGetUrl).length, [previewGetUrl]);

  // Effective packet rate per tracker (App simulation loop enforces >= 1000ms floor)
  const effectiveDelayMs = useMemo(() => {
    const safeInterval = Math.max(200, Number(config.interval) || 15000);
    const safeMult = Math.max(0.1, Number(config.speedMultiplier) || 1);
    return Math.max(1000, safeInterval / safeMult);
  }, [config.interval, config.speedMultiplier]);

  const packetsPerMinute = useMemo(() => Math.round((60000 / effectiveDelayMs) * 10) / 10, [effectiveDelayMs]);
  const isHighRateWarning = packetsPerMinute > 60;

  const handleConfirmServer = async () => {
    if (!normalizedDraft || isApplying) return;
    setIsApplying(true);
    setApplyResult(null);
    try {
      const result = await onApplyServerUrl(normalizedDraft);
      setApplyResult({
        ...result,
        testedUrl: normalizedDraft,
        deviceId: activeTestDeviceId
      });
    } finally {
      setIsApplying(false);
    }
  };

  return (
    <div className="space-y-4">
      <Card className="p-4 space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <CardTitle>{labels.sectionServer}</CardTitle>
            <CardDescription className="mt-0.5">{labels.serverSectionSubtitle}</CardDescription>
          </div>
          <span className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-[5px] text-[10px] font-mono font-semibold bg-[#eff6ff] text-[#0070f3] border border-[#bfdbfe]">
            HTTP GET · /osmand
          </span>
        </div>

        {/* Server URL + Apply */}
        <div className="space-y-1.5">
          <label className="flex items-center text-xs font-medium text-[#666666]">
            {labels.labelServerUrl}
            <InfoHint text={labels.tooltipServerUrl} />
          </label>
          <div className="flex items-center gap-2">
            <Input
              type="text"
              inputSize="md"
              mono
              placeholder="https://horizongps.bieda.it/osmand"
              value={draftServerUrl}
              onChange={(e) => {
                setDraftServerUrl(e.target.value);
                if (applyResult) setApplyResult(null);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleConfirmServer();
                }
              }}
              className="flex-1 min-w-0"
            />
            <Button
              type="button"
              variant={hasPendingChange ? 'primary' : 'secondary'}
              size="md"
              onClick={handleConfirmServer}
              disabled={!normalizedDraft || isApplying}
              className="shrink-0"
            >
              {isApplying ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Check className="w-3.5 h-3.5" />
              )}
              <span>{isApplying ? labels.btnCheckingServer : labels.btnApplyServer}</span>
            </Button>
          </div>

          {hasPendingChange && !isApplying && (
            <p className="text-[11px] text-[#d97706] leading-snug">
              {labels.serverUrlPendingHint}
            </p>
          )}

          {!isCodeValid && (
            <div className="flex items-start gap-1.5 text-[11px] leading-snug p-2 rounded-[6px] border text-[#b45309] bg-[#fffbeb] border-[#fde68a]">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span>
                Aktywny kod trackera (<code className="font-mono font-semibold">{activeTestDeviceId || '—'}</code>) nie spełnia reguły protokołu (<code className="font-mono">A-Z, a-z, 0-9, . _ : -</code>, maks. 64 znaki).
              </span>
            </div>
          )}

          {applyResult && !hasPendingChange && (
            <div
              className={`flex items-start gap-1.5 text-[11px] leading-snug p-2 rounded-[6px] border ${
                applyResult.ok
                  ? 'text-[#059669] bg-[#f0fdf4] border-[#bbf7d0]'
                  : 'text-[#ef4444] bg-[#fef2f2] border-[#fecaca]'
              }`}
            >
              {applyResult.ok ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              ) : (
                <XCircle className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <div className="flex-1 min-w-0">
                {applyResult.ok ? (
                  <div>
                    <span className="font-semibold">
                      {labels.serverConnectedPrefix} (HTTP {applyResult.status ?? 200})
                    </span>
                    <span className="text-[#15803d] ml-1">
                      {applyResult.serverStatus === 'ignored'
                        ? `· status: ignored (${applyResult.reason || `kod ${applyResult.deviceId} oczekuje na register w Horyzoncie`})`
                        : '· status: ok (pozycja przekazana do operacji)'}
                    </span>
                  </div>
                ) : (
                  <span>
                    {labels.serverFailedPrefix}: {applyResult.error || `HTTP ${applyResult.status}`}
                  </span>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Live Telemetry of Last Virtual Tracker Transmission */}
        {lastTxTelemetry && (
          <div
            className={cn(
              'p-2.5 rounded-[6px] border text-[11px] space-y-1',
              lastTxTelemetry.serverStatus === 'ok'
                ? 'bg-[#f0fdf4] border-[#bbf7d0] text-[#166534]'
                : lastTxTelemetry.serverStatus === 'ignored'
                  ? 'bg-[#fafafa] border-[#e4e4e7] text-[#3f3f46]'
                  : 'bg-[#fef2f2] border-[#fecaca] text-[#991b1b]'
            )}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold flex items-center gap-1.5">
                <Radio className="w-3.5 h-3.5 shrink-0" />
                Ostatnia transmisja ({lastTxTelemetry.deviceId})
              </span>
              <span className="font-mono text-[10px] opacity-80 flex items-center gap-1">
                <Clock className="w-3 h-3" />
                {lastTxTelemetry.timestamp.toLocaleTimeString()}
              </span>
            </div>
            <div className="leading-snug">
              {lastTxTelemetry.serverStatus === 'ok' && (
                <span>
                  HTTP {lastTxTelemetry.status ?? 200} · <code className="font-mono font-semibold">status: ok</code> — pozycja przyjęta i przekazana.
                </span>
              )}
              {lastTxTelemetry.serverStatus === 'ignored' && (
                <span>
                  HTTP {lastTxTelemetry.status ?? 200} · <code className="font-mono font-semibold">status: ignored</code> —{' '}
                  {lastTxTelemetry.reason || 'brak aktywnej operacji dla tego kodu (to nie błąd; zarejestruj kod w Horyzoncie).'}
                </span>
              )}
              {lastTxTelemetry.serverStatus === 'error' && (
                <span>
                  HTTP {lastTxTelemetry.status ?? 'ERR'} — {lastTxTelemetry.error || 'Błąd wysyłki'}
                  {lastTxTelemetry.retryAfterSeconds
                    ? ` (odczekiwanie ${lastTxTelemetry.retryAfterSeconds}s wg Retry-After)`
                    : ''}
                </span>
              )}
            </div>
          </div>
        )}

        {/* Transmitter Protocol Specification & Live GET Preview */}
        <div className="p-3 bg-[#fafafa] border border-[#eaeaea] rounded-[6px] space-y-2.5 text-xs">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 font-semibold text-[#171717]">
              <Radio className="w-3.5 h-3.5 text-[#0070f3]" />
              <span>Podgląd nadajnika (wyłącznie GET)</span>
            </div>
            <span
              className={cn(
                'font-mono text-[10px]',
                previewUrlBytes > 2048 ? 'text-[#ef4444] font-semibold' : 'text-[#888888]'
              )}
            >
              {previewUrlBytes}/2048 B
            </span>
          </div>

          <div className="font-mono text-[10px] text-[#4d4d4d] bg-white p-2 rounded-[4px] border border-[#eaeaea] break-all select-all leading-relaxed">
            GET {previewGetUrl}
          </div>

          <div className="text-[11px] text-[#666666] leading-relaxed space-y-1">
            <p>
              • <strong>Metoda i ścieżka:</strong> wyłącznie <code className="font-mono font-semibold text-[#171717]">GET /osmand</code> z parametrami w query string (bez POST, bez body). Wysyłka z proxy serwera omija CORS.
            </p>
            <p>
              • <strong>Pola wymagane:</strong> <code className="font-mono">id</code> (≤64 znaki), <code className="font-mono">lat</code>, <code className="font-mono">lon</code> (0,0 odrzucane), <code className="font-mono">time</code> (epoch z <code className="font-mono">Date.now()</code>).
            </p>
            <p>
              • <strong>Pola opcjonalne:</strong> <code className="font-mono">alt</code> (m), <code className="font-mono">speed</code> (<strong>m/s</strong>), <code className="font-mono">bearing</code> (0–360°), <code className="font-mono">batt</code> (%) — brak danych = parametr pominięty.
            </p>
            <p>
              • <strong>Obsługa odpowiedzi:</strong> <code className="font-mono">200 ok/ignored</code> kontynuuje wg interwału; <code className="font-mono">429</code> czeka wg <code className="font-mono">Retry-After</code>; błędy <code className="font-mono">4xx</code> zatrzymują ponawianie dla danego trackera.
            </p>
          </div>
        </div>

        {/* Interval & Speed Multiplier */}
        <div className="space-y-2">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="flex items-center text-xs font-medium text-[#666666] mb-1.5">
                {labels.labelInterval}
                <InfoHint text={labels.tooltipInterval} />
              </label>
              <Input
                type="number"
                min={1000}
                step={1000}
                inputSize="md"
                mono
                value={config.interval}
                onChange={(e) =>
                  onChangeConfig((prev) => ({
                    ...prev,
                    httpMethod: 'GET',
                    interval: Math.max(1000, Number(e.target.value) || 1000)
                  }))
                }
              />
            </div>
            <div>
              <label className="flex items-center text-xs font-medium text-[#666666] mb-1.5">
                {labels.labelSpeed}
                <InfoHint text={labels.tooltipSpeed} />
              </label>
              <Input
                type="number"
                step="0.5"
                min="0.1"
                inputSize="md"
                mono
                value={config.speedMultiplier}
                onChange={(e) =>
                  onChangeConfig((prev) => ({
                    ...prev,
                    httpMethod: 'GET',
                    speedMultiplier: Math.max(0.1, Number(e.target.value) || 1)
                  }))
                }
              />
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-1">
              {INTERVAL_PRESETS_MS.map((preset) => {
                const isActive = Number(config.interval) === preset.ms;
                return (
                  <button
                    key={preset.ms}
                    type="button"
                    onClick={() =>
                      onChangeConfig((prev) => ({ ...prev, httpMethod: 'GET', interval: preset.ms }))
                    }
                    className={cn(
                      'px-2 py-0.5 rounded-[4px] text-[10px] font-mono border transition-colors cursor-pointer',
                      isActive
                        ? 'bg-[#171717] text-white border-[#171717]'
                        : 'bg-white text-[#666666] border-[#eaeaea] hover:border-[#d4d4d8] hover:text-[#171717]'
                    )}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
            <span
              className={cn(
                'text-[10px] font-mono',
                isHighRateWarning ? 'text-[#ef4444] font-semibold' : 'text-[#888888]'
              )}
            >
              ~{packetsPerMinute} pkt/min / tracker (limit 60/min)
            </span>
          </div>
        </div>

        <div id="tour-share-btn" className="grid grid-cols-2 gap-2.5 pt-2 border-t border-[#eaeaea]">
          <Button variant="outline" size="md" onClick={onShareConfig}>
            <Share2 className="w-3.5 h-3.5 text-[#666666]" />
            {labels.btnShare}
          </Button>

          <Button variant="outline" size="md" onClick={onToggleTestMode}>
            <Radio className="w-3.5 h-3.5 text-[#0070f3]" />
            {labels.btnDiagnostic}
          </Button>
        </div>
      </Card>

      {/* Settings Backup & Restore */}
      <Card className="p-4 space-y-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-[#171717] tracking-tight">
          <FileJson className="w-4 h-4 text-[#0070f3]" />
          {labels.backupTitle}
        </div>
        <p className="text-xs text-[#666666] leading-relaxed">{labels.backupDesc}</p>
        <div className="grid grid-cols-2 gap-2.5 pt-1">
          <Button variant="primary" size="md" onClick={onExportSettings}>
            <Download className="w-3.5 h-3.5" />
            {labels.btnExportJson}
          </Button>
          <label className="py-2 px-3 bg-white hover:bg-[#fafafa] border border-[#eaeaea] hover:border-[#d4d4d8] rounded-md text-xs font-medium text-[#171717] flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap">
            <Upload className="w-3.5 h-3.5 text-[#666666]" />
            {labels.btnImportJson}
            <input
              type="file"
              accept=".json,application/json"
              onChange={onImportSettings}
              className="hidden"
            />
          </label>
        </div>
      </Card>

      {/* Author Credit */}
      <div className="pt-2 flex justify-center">
        <a
          href="https://github.com/spooky-bat"
          target="_blank"
          rel="noopener noreferrer"
          className="group flex items-center gap-1.5 text-xs text-[#888888] hover:text-[#171717] transition-colors"
        >
          <Github className="w-3.5 h-3.5" />
          <span className="font-medium">{labels.authorCredit}</span>
        </a>
      </div>
    </div>
  );
};

export default ServerConfigTab;
