import {
  TacticalUnit,
  TrackerInstance,
  UnitEchelon,
  UnitRolePresetKey,
  Waypoint
} from '../types';
import { haversineDistanceMeters } from './gpxService';
import { createTrackerBatteryState } from './batteryService';

export interface UnitTemplateMemberSpec {
  rolePreset: UnitRolePresetKey;
  name: string;
  nameKey: string;
  callsignSuffix: string;
  idSuffix: string;
}

export interface UnitTemplateSpec {
  id: string;
  name: string;
  nameKey: string;
  description: string;
  descriptionKey: string;
  echelon: UnitEchelon;
  rolePreset: UnitRolePresetKey;
  defaultCallsign: string;
  color: string;
  members: UnitTemplateMemberSpec[];
}

export const MILITARY_ROLE_BADGES: Record<UnitRolePresetKey, string> = {
  light_infantry_company: 'KOMP',
  mechanized_company: 'ZMECH',
  command_group: 'DOW-K',
  infantry_platoon: 'PLUT',
  wot_light_infantry_platoon: 'PLUT',
  support_platoon: 'WSP',
  logistics_section: 'LOG',
  uav_recon_platoon: 'BSP-P',
  fpv_strike_platoon: 'FPV-P',
  loitering_strike_platoon: 'BSU-P',
  recon_squad: 'ROZP',
  platoon_hq: 'DOW-P',
  infantry_squad: 'DRUŻ',
  wot_section_12: 'SEKC',
  uav_flyeye_team: 'FLY',
  fpv_crew: 'FPV',
  warmate_team: 'WAR',
  uav_tech_section: 'TECH',
  mortar_section: 'MOŹDZ',
  antitank_section: 'PPANC',
  transport_squad: 'TRAN',
  patrol_pair: 'SZPIC',
  company_commander: 'DKOM',
  company_deputy: 'Z-DK',
  company_sergeant_major: 'SZEF',
  platoon_leader: 'DPLU',
  platoon_sergeant: 'Z-DP',
  squad_leader: 'DD',
  assistant_squad_leader: 'Z-DD',
  section_leader: 'DS',
  assistant_section_leader: 'Z-DS',
  machine_gunner: 'UKM',
  mg_gunner: 'KM',
  ammo_bearer: 'AMUN',
  grenadier: 'GREN',
  at_grenadier: 'RPG',
  sharpshooter: 'SW',
  senior_marksman: 'ST-SW',
  combat_medic: 'TCCC',
  senior_medic: 'ST-MED',
  radiotelephone_uav: 'RAD',
  senior_radiotelephone: 'ST-RAD',
  radiotelephone: 'RAD',
  senior_sapper: 'ST-SAP',
  sapper: 'SAP',
  uav_operator: 'BSP',
  uav_payload_operator: 'EO/IR',
  fpv_pilot: 'PILOT',
  fpv_navigator: 'NAWI',
  uav_technician: 'TECH',
  rifleman: 'STRZ',
  driver_mechanic: 'KIER',
  custom: 'OPR'
};

export const UNIT_TEMPLATES: UnitTemplateSpec[] = [
  {
    id: 'TPL-WOT-12',
    name: 'Sekcja Lekkiej Piechoty WOT (12-os.)',
    nameKey: 'units.templates.wotSection12Name',
    description: 'Tradycyjna sekcja WOT („Wspaniała Dwunastka”): dowódca, z-ca, strzelcy wyborowi, KM, granatnik ppanc, radiotelefoniści, saperzy i ratownicy TCCC.',
    descriptionKey: 'units.templates.wotSection12Desc',
    echelon: 'squad',
    rolePreset: 'wot_section_12',
    defaultCallsign: 'KROGULEC-1',
    color: '#10b981', // emerald
    members: [
      { rolePreset: 'section_leader', name: 'Dowódca sekcji', nameKey: 'units.presets.section_leader', callsignSuffix: '1', idSuffix: 'DOW' },
      { rolePreset: 'assistant_section_leader', name: 'Zastępca dowódcy', nameKey: 'units.presets.assistant_section_leader', callsignSuffix: '2', idSuffix: 'ZDOW' },
      { rolePreset: 'senior_marksman', name: 'Starszy strzelec wyborowy', nameKey: 'units.presets.senior_marksman', callsignSuffix: '3', idSuffix: 'SW1' },
      { rolePreset: 'sharpshooter', name: 'Strzelec wyborowy', nameKey: 'units.presets.sharpshooter', callsignSuffix: '4', idSuffix: 'SW2' },
      { rolePreset: 'mg_gunner', name: 'Celowniczy KM', nameKey: 'units.presets.mg_gunner', callsignSuffix: '5', idSuffix: 'KM' },
      { rolePreset: 'at_grenadier', name: 'Strzelec granatnika ppanc', nameKey: 'units.presets.at_grenadier', callsignSuffix: '6', idSuffix: 'RPG' },
      { rolePreset: 'senior_radiotelephone', name: 'Starszy radiotelefonista', nameKey: 'units.presets.senior_radiotelephone', callsignSuffix: '7', idSuffix: 'RAD1' },
      { rolePreset: 'radiotelephone', name: 'Radiotelefonista', nameKey: 'units.presets.radiotelephone', callsignSuffix: '8', idSuffix: 'RAD2' },
      { rolePreset: 'senior_sapper', name: 'Starszy saper', nameKey: 'units.presets.senior_sapper', callsignSuffix: '9', idSuffix: 'SAP1' },
      { rolePreset: 'sapper', name: 'Saper', nameKey: 'units.presets.sapper', callsignSuffix: '10', idSuffix: 'SAP2' },
      { rolePreset: 'senior_medic', name: 'Starszy ratownik TCCC', nameKey: 'units.presets.senior_medic', callsignSuffix: '11', idSuffix: 'MED1' },
      { rolePreset: 'combat_medic', name: 'Ratownik TCCC', nameKey: 'units.presets.combat_medic', callsignSuffix: '12', idSuffix: 'MED2' }
    ]
  },
  {
    id: 'TPL-INF-SQUAD',
    name: 'Drużyna Piechoty (8-os.)',
    nameKey: 'units.templates.infantrySquadName',
    description: 'Klasyczna drużyna lekkiej piechoty: dowódca, pomocnik, celowniczy KM z amunicyjnym, strzelec granatnika, strzelec wyborowy, medyk i strzelec.',
    descriptionKey: 'units.templates.infantrySquadDesc',
    echelon: 'squad',
    rolePreset: 'infantry_squad',
    defaultCallsign: 'GROT-1',
    color: '#3b82f6', // blue
    members: [
      { rolePreset: 'squad_leader', name: 'Dowódca drużyny', nameKey: 'units.presets.squad_leader', callsignSuffix: '1', idSuffix: 'DD' },
      { rolePreset: 'assistant_squad_leader', name: 'Zastępca dowódcy', nameKey: 'units.presets.assistant_squad_leader', callsignSuffix: '2', idSuffix: 'ZDD' },
      { rolePreset: 'machine_gunner', name: 'Celowniczy KM', nameKey: 'units.presets.machine_gunner', callsignSuffix: '3', idSuffix: 'KM' },
      { rolePreset: 'ammo_bearer', name: 'Amunicyjny', nameKey: 'units.presets.ammo_bearer', callsignSuffix: '4', idSuffix: 'AMUN' },
      { rolePreset: 'grenadier', name: 'Strzelec granatnika', nameKey: 'units.presets.grenadier', callsignSuffix: '5', idSuffix: 'GREN' },
      { rolePreset: 'sharpshooter', name: 'Strzelec wyborowy', nameKey: 'units.presets.sharpshooter', callsignSuffix: '6', idSuffix: 'SW' },
      { rolePreset: 'combat_medic', name: 'Ratownik pola walki', nameKey: 'units.presets.combat_medic', callsignSuffix: '7', idSuffix: 'MED' },
      { rolePreset: 'rifleman', name: 'Strzelec', nameKey: 'units.presets.rifleman', callsignSuffix: '8', idSuffix: 'STRZ' }
    ]
  },
  {
    id: 'TPL-PATROL-4',
    name: 'Szpica / Zespół Rozpoznawczy (4-os.)',
    nameKey: 'units.templates.patrolPairName',
    description: 'Mobilna 4-osobowa szpica ubezpieczająca marsz: dowódca szpicy, zwiadowca, strzelec wyborowy i radiotelefonista.',
    descriptionKey: 'units.templates.patrolPairDesc',
    echelon: 'squad',
    rolePreset: 'patrol_pair',
    defaultCallsign: 'SZPIC-1',
    color: '#f59e0b', // amber
    members: [
      { rolePreset: 'squad_leader', name: 'Dowódca szpicy', nameKey: 'units.presets.squad_leader', callsignSuffix: '1', idSuffix: 'SZP1' },
      { rolePreset: 'rifleman', name: 'Zwiadowca / Szperacz', nameKey: 'units.presets.rifleman', callsignSuffix: '2', idSuffix: 'SZP2' },
      { rolePreset: 'sharpshooter', name: 'Strzelec wyborowy', nameKey: 'units.presets.sharpshooter', callsignSuffix: '3', idSuffix: 'SW' },
      { rolePreset: 'radiotelephone', name: 'Radiotelefonista', nameKey: 'units.presets.radiotelephone', callsignSuffix: '4', idSuffix: 'RAD' }
    ]
  },
  {
    id: 'TPL-UAV-FLYEYE',
    name: 'Załoga BSP / Dronów (4-os.)',
    nameKey: 'units.templates.uavTeamName',
    description: 'Załoga bezzałogowych statków powietrznych: dowódca załogi, pilot/operator lotu, operator głowicy EO/IR oraz kierowca-mechanik.',
    descriptionKey: 'units.templates.uavTeamDesc',
    echelon: 'squad',
    rolePreset: 'uav_flyeye_team',
    defaultCallsign: 'FLY-1',
    color: '#8b5cf6', // violet
    members: [
      { rolePreset: 'squad_leader', name: 'Dowódca zespołu BSP', nameKey: 'units.presets.squad_leader', callsignSuffix: '1', idSuffix: 'DOW' },
      { rolePreset: 'uav_operator', name: 'Pilot / Operator BSP', nameKey: 'units.presets.uav_operator', callsignSuffix: '2', idSuffix: 'PILOT' },
      { rolePreset: 'uav_payload_operator', name: 'Operator głowicy EO/IR', nameKey: 'units.presets.uav_payload_operator', callsignSuffix: '3', idSuffix: 'KAM' },
      { rolePreset: 'driver_mechanic', name: 'Kierowca-mechanik', nameKey: 'units.presets.driver_mechanic', callsignSuffix: '4', idSuffix: 'KIER' }
    ]
  }
];

export const createTrackerUid = (): string =>
  `trk_${Math.random().toString(36).slice(2, 10)}_${Date.now().toString(36)}`;

export const generateNextUnitId = (existingUnits: TacticalUnit[]): string => {
  let maxNumber = 0;
  for (const u of existingUnits) {
    const match = /^UNIT-(\d+)$/i.exec(u.id.trim());
    if (match) {
      const parsed = parseInt(match[1], 10);
      if (!isNaN(parsed) && parsed > maxNumber) {
        maxNumber = parsed;
      }
    }
  }
  return `UNIT-${String(maxNumber + 1).padStart(3, '0')}`;
};

export const instantiateUnitFromTemplate = (
  template: UnitTemplateSpec,
  existingUnits: TacticalUnit[],
  customOptions?: {
    name?: string;
    callsign?: string;
    color?: string;
    deviceIdPrefix?: string;
  }
): { unit: TacticalUnit; trackers: TrackerInstance[] } => {
  const unitId = generateNextUnitId(existingUnits);
  const unitNumber = existingUnits.length + 1;
  const unitName = customOptions?.name?.trim() || `${template.name} #${unitNumber}`;
  const baseCallsign = customOptions?.callsign?.trim() || `${template.defaultCallsign.replace(/-1$/, '')}-${unitNumber}`;
  const unitColor = customOptions?.color || template.color;
  const devIdPrefix = customOptions?.deviceIdPrefix?.trim() || `sec${unitNumber}_`;

  const unit: TacticalUnit = {
    id: unitId,
    name: unitName,
    callsign: baseCallsign,
    echelon: template.echelon,
    rolePreset: template.rolePreset,
    templateId: template.id,
    color: unitColor,
    routeMode: 'shared',
    formationSpacingMeters: 10, // 10 meters default spacing in patrol column
    isCollapsed: false,
    order: existingUnits.length,
    createdAt: new Date().toISOString()
  };

  const trackers: TrackerInstance[] = template.members.map((member, idx) => {
    const batteryState = createTrackerBatteryState('high');
    const memberCallsign = `${baseCallsign}-${member.callsignSuffix}`;
    const deviceId = `${devIdPrefix}${member.idSuffix.toLowerCase()}`;

    return {
      uid: createTrackerUid(),
      id: deviceId,
      name: `${member.name} (${memberCallsign})`,
      route: [],
      currentIndex: 0,
      isRunning: false,
      isWaitingToLoop: false,
      lastSentTime: null,
      color: unitColor,
      speedMultiplier: 1,
      battery: batteryState.battery,
      batteryTier: 'high',
      batteryStart: batteryState.battery,
      isCollapsed: true, // Collapsed by default inside unit accordion for sleek ergonomics
      unitId: unit.id,
      rolePreset: member.rolePreset,
      callsign: memberCallsign,
      formationOffsetMeters: idx * 10
    };
  });

  return { unit, trackers };
};

/**
 * Calculates waypoints for a soldier walking in a tactical column formation.
 * Staggers or shifts the route so that soldier #i travels behind soldier #0 by offsetMeters.
 */
export const calculateFormationWaypoints = (
  baseRoute: Waypoint[],
  offsetMeters: number
): Waypoint[] => {
  if (!baseRoute || baseRoute.length === 0 || offsetMeters <= 0) {
    return [...baseRoute];
  }

  // Pre-calculate cumulative distance along base route
  const cumulativeDistances: number[] = [0];
  for (let i = 1; i < baseRoute.length; i++) {
    const segmentLen = haversineDistanceMeters(baseRoute[i - 1], baseRoute[i]);
    cumulativeDistances.push(cumulativeDistances[i - 1] + segmentLen);
  }

  const totalLength = cumulativeDistances[cumulativeDistances.length - 1];
  if (totalLength <= 0) {
    return [...baseRoute];
  }

  // Find start index where cumulative distance is >= offsetMeters
  let startIndex = 0;
  for (let i = 0; i < cumulativeDistances.length; i++) {
    if (cumulativeDistances[i] >= offsetMeters) {
      startIndex = i;
      break;
    }
  }

  // If base route is too short for the offset, wrap or return from end
  if (startIndex === 0 && cumulativeDistances[cumulativeDistances.length - 1] < offsetMeters) {
    startIndex = Math.min(baseRoute.length - 1, Math.floor(baseRoute.length / 2));
  }

  // Return route starting from startIndex onwards, then looping or following
  return baseRoute.slice(startIndex);
};
