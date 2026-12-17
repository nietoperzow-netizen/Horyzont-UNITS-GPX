import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Play,
  Pause,
  Square,
  Trash2,
  Users,
  Route as RouteIcon,
  Plus,
  Compass,
  Pencil,
  ShieldAlert,
  ArrowRight
} from 'lucide-react';
import {
  SavedRoute,
  TacticalUnit,
  TrackerInstance,
  UnitRolePresetKey,
  UnitRouteMode
} from '../types';
import {
  MILITARY_ROLE_BADGES,
  createTrackerUid
} from '../services/unitTacticalService';
import { Language } from '../translations';
import TrackerBatteryControl from './TrackerBatteryControl';
import { Button, Card, FieldLabel, Input, StatusDot, cn } from './ui';

interface TacticalUnitCardProps {
  unit: TacticalUnit;
  trackers: TrackerInstance[];
  savedRoutes: SavedRoute[];
  selectedTrackerUid: string | null;
  lang: Language;
  onSelectTracker: (uid: string) => void;
  onToggleUnitRunning: (unitId: string, run: boolean) => void;
  onStopUnit: (unitId: string) => void;
  onUpdateUnit: (unitId: string, updates: Partial<TacticalUnit>) => void;
  onDeleteUnit: (unitId: string) => void;
  onAddMemberToUnit: (unitId: string) => void;
  onRemoveTracker: (uid: string) => void;
  onUpdateTrackerField: <K extends keyof TrackerInstance>(
    uid: string,
    field: K,
    value: TrackerInstance[K]
  ) => void;
  onCycleBatteryTier: (uid: string) => void;
  onToggleTrackerRunning: (uid: string) => void;
  onAssignSharedRoute: (unitId: string, routeId: string) => void;
  onStartDrawingForUnit: (unitId: string) => void;
  t: (key: string) => string;
}

const SPEED_MULTIPLIERS = [0.5, 0.7, 1, 1.5, 2, 3, 5];

export const TacticalUnitCard: React.FC<TacticalUnitCardProps> = ({
  unit,
  trackers,
  savedRoutes,
  selectedTrackerUid,
  lang: _lang,
  onSelectTracker,
  onToggleUnitRunning,
  onStopUnit,
  onUpdateUnit,
  onDeleteUnit,
  onAddMemberToUnit,
  onRemoveTracker,
  onUpdateTrackerField,
  onCycleBatteryTier,
  onToggleTrackerRunning,
  onAssignSharedRoute,
  onStartDrawingForUnit,
  t
}) => {
  const isCollapsed = unit.isCollapsed ?? false;
  const unitTrackers = trackers.filter((trk) => trk.unitId === unit.id);
  const activeCount = unitTrackers.filter((trk) => trk.isRunning).length;
  const isAnyRunning = activeCount > 0;
  const isAllRunning = unitTrackers.length > 0 && activeCount === unitTrackers.length;

  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [editedName, setEditedName] = useState(unit.name);
  const [editedCallsign, setEditedCallsign] = useState(unit.callsign || '');

  const handleSaveTitle = () => {
    onUpdateUnit(unit.id, {
      name: editedName.trim() || unit.name,
      callsign: editedCallsign.trim() || unit.callsign
    });
    setIsEditingTitle(false);
  };

  const handleToggleCollapse = () => {
    onUpdateUnit(unit.id, { isCollapsed: !isCollapsed });
  };

  const handleRouteSelect = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const routeId = e.target.value;
    onAssignSharedRoute(unit.id, routeId);
  };

  return (
    <Card className="border-[#eaeaea] bg-[#ffffff] overflow-hidden transition-all shadow-[0_2px_8px_rgba(0,0,0,0.04)]">
      {/* Unit Header Bar */}
      <div className="p-3.5 bg-[#fafafa] border-b border-[#eaeaea] flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <button
            type="button"
            onClick={handleToggleCollapse}
            className="w-7 h-7 rounded-[4px] flex items-center justify-center text-[#666666] hover:text-[#171717] hover:bg-[#eaeaea] transition-colors shrink-0"
            aria-label={isCollapsed ? 'Rozwiń jednostkę' : 'Zwiń jednostkę'}
          >
            {isCollapsed ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
          </button>

          <span
            className="w-3.5 h-3.5 rounded-full shrink-0 shadow-xs ring-1 ring-black/10"
            style={{ backgroundColor: unit.color }}
          />

          <div className="min-w-0 flex-1">
            {isEditingTitle ? (
              <div className="flex items-center gap-2 max-w-sm">
                <input
                  type="text"
                  value={editedName}
                  onChange={(e) => setEditedName(e.target.value)}
                  className="h-7 px-2 text-xs font-semibold rounded-[4px] border border-[#171717] bg-white text-[#171717] flex-1 min-w-0"
                  placeholder="Nazwa sekcji"
                  autoFocus
                />
                <input
                  type="text"
                  value={editedCallsign}
                  onChange={(e) => setEditedCallsign(e.target.value)}
                  className="h-7 px-2 text-xs font-mono rounded-[4px] border border-[#eaeaea] bg-white text-[#171717] w-28 shrink-0"
                  placeholder="Kryptonim"
                />
                <button
                  type="button"
                  onClick={handleSaveTitle}
                  className="h-7 px-2 text-xs bg-[#171717] text-white rounded-[4px] shrink-0"
                >
                  OK
                </button>
              </div>
            ) : (
              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                <button
                  type="button"
                  onClick={handleToggleCollapse}
                  className="text-left text-xs sm:text-sm font-bold text-[#171717] hover:underline truncate"
                >
                  {unit.name}
                </button>
                {unit.callsign && (
                  <span className="font-mono text-[11px] font-semibold text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded-[4px] border border-emerald-200 shrink-0">
                    {unit.callsign}
                  </span>
                )}
                <span className="text-[11px] font-mono text-[#888888] shrink-0">
                  {unitTrackers.length} {t('badgeTrackersCount')} ·{' '}
                  <span className={activeCount > 0 ? 'text-[#0070f3] font-semibold' : ''}>
                    {activeCount} {t('badgeActiveCount')}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => setIsEditingTitle(true)}
                  className="text-[#888888] hover:text-[#171717] p-0.5"
                  title={t('titleEditUnit')}
                >
                  <Pencil className="w-3 h-3" />
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Group Simulation Actions */}
        <div className="flex items-center gap-1.5 shrink-0">
          <Button
            size="sm"
            variant={isAllRunning ? 'outline' : 'default'}
            onClick={() => onToggleUnitRunning(unit.id, !isAllRunning)}
            className="h-8 px-2.5 text-xs font-medium flex items-center gap-1.5 min-h-[36px]"
            title={isAllRunning ? t('btnPauseAllInUnit') : t('btnStartAllInUnit')}
          >
            {isAllRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 fill-current" />}
            <span className="hidden sm:inline">
              {isAllRunning ? t('btnPauseAllInUnit') : t('btnStartAllInUnit')}
            </span>
          </Button>

          {isAnyRunning && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => onStopUnit(unit.id)}
              className="h-8 px-2 text-xs text-[#ef4444] hover:bg-red-50 border-red-200 min-h-[36px]"
              title={t('btnStopAllInUnit')}
            >
              <Square className="w-3.5 h-3.5 fill-current" />
            </Button>
          )}

          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              if (window.confirm(t('confirmDeleteUnit'))) {
                onDeleteUnit(unit.id);
              }
            }}
            className="h-8 w-8 p-0 text-[#888888] hover:text-[#ef4444] min-h-[36px]"
            title={t('titleDeleteUnit')}
          >
            <Trash2 className="w-3.5 h-3.5" />
          </Button>
        </div>
      </div>

      {/* Expanded Section: Route, Formation & Soldier Trackers */}
      {!isCollapsed && (
        <div className="p-3.5 space-y-3.5">
          {/* Unit Shared Route & Formation Config Bar */}
          <div className="bg-[#fafafa] border border-[#eaeaea] rounded-[6px] p-3 space-y-2.5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 font-semibold text-[#171717]">
                <RouteIcon className="w-3.5 h-3.5 text-[#0070f3]" />
                <span>{t('labelSharedRoute')}</span>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => onStartDrawingForUnit(unit.id)}
                  className="h-7 px-2 text-[11px] gap-1"
                >
                  <Pencil className="w-3 h-3" />
                  <span>{t('btnDrawRoute')}</span>
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <FieldLabel>{t('labelPresetGpx')}</FieldLabel>
                <select
                  value={unit.sharedRouteId || ''}
                  onChange={handleRouteSelect}
                  className="w-full h-8 px-2 rounded-[4px] border border-[#eaeaea] bg-white text-xs text-[#171717] focus:outline-hidden focus:border-[#171717]"
                >
                  <option value="">{t('labelNoSharedRoute')}</option>
                  {savedRoutes.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name} ({r.distanceKm.toFixed(1)} km)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <FieldLabel>{t('labelFormationSpacing')}</FieldLabel>
                  <span className="font-mono text-[11px] font-semibold text-[#171717]">
                    {unit.formationSpacingMeters ?? 10} m
                  </span>
                </div>
                <input
                  type="range"
                  min="3"
                  max="50"
                  step="1"
                  value={unit.formationSpacingMeters ?? 10}
                  onChange={(e) =>
                    onUpdateUnit(unit.id, {
                      formationSpacingMeters: parseInt(e.target.value, 10)
                    })
                  }
                  className="w-full accent-[#171717] cursor-pointer"
                  title={t('tooltipFormationSpacing')}
                />
              </div>
            </div>
          </div>

          {/* Members / Soldier Trackers List */}
          <div className="space-y-2">
            {unitTrackers.map((tracker, index) => {
              const isSelected = selectedTrackerUid === tracker.uid;
              const rolePreset = tracker.rolePreset || 'rifleman';
              const roleBadge = MILITARY_ROLE_BADGES[rolePreset] || 'STRZ';
              const roleName = t(`units.presets.${rolePreset}`) || tracker.name;
              const offsetMeters = tracker.formationOffsetMeters ?? index * (unit.formationSpacingMeters ?? 10);

              return (
                <div
                  key={tracker.uid}
                  onClick={() => onSelectTracker(tracker.uid)}
                  className={cn(
                    'p-2.5 rounded-[6px] border transition-all flex flex-col gap-2',
                    isSelected
                      ? 'border-[#171717] bg-[#fafafa] shadow-xs'
                      : 'border-[#eaeaea] bg-[#ffffff] hover:border-[#d4d4d8]'
                  )}
                >
                  {/* Soldier header */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      <span className="font-mono font-bold text-[10px] bg-[#171717] text-white px-1.5 py-0.5 rounded-[3px] shrink-0">
                        {roleBadge}
                      </span>
                      <span className="text-xs font-semibold text-[#171717] truncate">
                        {roleName}
                      </span>
                      {tracker.callsign && (
                        <span className="font-mono text-[11px] font-medium text-emerald-700 shrink-0">
                          {tracker.callsign}
                        </span>
                      )}
                      <span className="text-[10px] font-mono text-[#888888] shrink-0">
                        +{offsetMeters}m
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <TrackerBatteryControl
                        tier={tracker.batteryTier || 'high'}
                        battery={tracker.battery}
                        onCycleTier={() => onCycleBatteryTier(tracker.uid)}
                        labels={{
                          titlePrefix: t('batteryTitlePrefix'),
                          tierHigh: t('batteryTierHigh'),
                          tierMedium: t('batteryTierMedium'),
                          tierLow: t('batteryTierLow'),
                          clickHint: t('batteryClickHint')
                        }}
                      />

                      <Button
                        size="sm"
                        variant={tracker.isRunning ? 'default' : 'outline'}
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleTrackerRunning(tracker.uid);
                        }}
                        className="h-7 w-7 p-0 min-h-[36px] min-w-[36px]"
                        title={tracker.isRunning ? t('btnPause') : t('btnStart')}
                      >
                        {tracker.isRunning ? (
                          <Pause className="w-3.5 h-3.5" />
                        ) : (
                          <Play className="w-3.5 h-3.5 fill-current" />
                        )}
                      </Button>

                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={(e) => {
                          e.stopPropagation();
                          onRemoveTracker(tracker.uid);
                        }}
                        className="h-7 w-7 p-0 text-[#888888] hover:text-[#ef4444] min-h-[36px] min-w-[36px]"
                        title={t('titleDeleteTracker')}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </div>

                  {/* Soldier details: personnel name & device ID */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs pt-1 border-t border-[#eaeaea]">
                    <div>
                      <FieldLabel>{t('labelPersonnelName')}</FieldLabel>
                      <Input
                        value={tracker.personnelName || ''}
                        onChange={(e) =>
                          onUpdateTrackerField(tracker.uid, 'personnelName', e.target.value)
                        }
                        placeholder={t('placeholderPersonnelName')}
                        className="h-7 text-xs"
                      />
                    </div>
                    <div>
                      <FieldLabel>{t('placeholderDeviceId')}</FieldLabel>
                      <Input
                        value={tracker.id}
                        onChange={(e) =>
                          onUpdateTrackerField(tracker.uid, 'id', e.target.value)
                        }
                        placeholder="Device ID (OsmAnd)"
                        className="h-7 text-xs font-mono"
                      />
                    </div>
                    <div>
                      <FieldLabel>{t('labelTrackerSpeed')}</FieldLabel>
                      <select
                        value={tracker.speedMultiplier}
                        onChange={(e) =>
                          onUpdateTrackerField(
                            tracker.uid,
                            'speedMultiplier',
                            parseFloat(e.target.value)
                          )
                        }
                        className="w-full h-7 px-2 rounded-[4px] border border-[#eaeaea] bg-white text-xs font-mono text-[#171717]"
                      >
                        {SPEED_MULTIPLIERS.map((s) => (
                          <option key={s} value={s}>
                            {s}x
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Add Soldier Button */}
          <button
            type="button"
            onClick={() => onAddMemberToUnit(unit.id)}
            className="w-full py-2 px-3 border border-dashed border-[#d4d4d8] hover:border-[#171717] hover:bg-[#fafafa] rounded-[6px] text-xs font-medium text-[#666666] hover:text-[#171717] transition-all flex items-center justify-center gap-1.5 min-h-[44px]"
          >
            <Plus className="w-4 h-4" />
            <span>+ Dodaj stanowisko / żołnierza do tej sekcji</span>
          </button>
        </div>
      )}
    </Card>
  );
};
