export interface Waypoint {
  lat: number;
  lon: number;
  ele?: number;
  time?: string;
}

export type OsmAndHttpMethod = 'GET' | 'POST';
export type BatteryTier = 'high' | 'medium' | 'low';

export interface SimulationConfig {
  serverUrl: string;
  httpMethod: OsmAndHttpMethod;
  deviceId: string;
  interval: number; // in milliseconds
  speedMultiplier: number; // 1x, 2x, etc.
  isLooping: boolean;
}

export type DrawingTool = 'cursor' | 'freehand' | 'road' | 'polyline' | 'ellipse' | 'eraser';
export type RoadProfile = 'car' | 'bike' | 'foot';
export type RouteShapeType = 'freehand' | 'polyline' | 'ellipse' | 'road' | 'mixed' | 'imported';
export type RouteSourceOrigin = 'drawn' | 'local_file' | 'github';

export type DrawingSegment =
  | {
      id: string;
      type: 'freehand';
      points: Waypoint[];
      isFinished?: boolean;
      mode?: 'drag' | 'click';
      densityFactor?: number;
    }
  | {
      id: string;
      type: 'road';
      anchors: Waypoint[];
      points: Waypoint[];
      anchorPointCounts?: number[];
      profile: RoadProfile;
      isFinished: boolean;
      mode?: 'click' | 'drag';
      densityFactor?: number;
    }
  | {
      id: string;
      type: 'polyline';
      vertices: Waypoint[];
      isFinished: boolean;
      densityFactor?: number;
    }
  | {
      id: string;
      type: 'ellipse';
      center: Waypoint;
      radiusLatDeg: number;
      radiusLonDeg: number;
      startAngleRad: number;
      densityFactor?: number;
    };

export interface SavedRoute {
  id: string;
  name: string;
  route: Waypoint[];
  shapeType: RouteShapeType;
  distanceKm: number;
  createdAt: string;
  segments?: DrawingSegment[];
  densityLevel?: number;
  sourceOrigin?: RouteSourceOrigin;
  sourceRepo?: string;
  sourcePath?: string;
  gpxFileName?: string;
}

export type UnitEchelon = 'company' | 'platoon' | 'squad' | 'role_slot';

export type UnitRolePresetKey =
  | 'light_infantry_company'
  | 'mechanized_company'
  | 'command_group'
  | 'infantry_platoon'
  | 'wot_light_infantry_platoon'
  | 'support_platoon'
  | 'logistics_section'
  | 'uav_recon_platoon'
  | 'fpv_strike_platoon'
  | 'loitering_strike_platoon'
  | 'recon_squad'
  | 'platoon_hq'
  | 'infantry_squad'
  | 'wot_section_12'
  | 'uav_flyeye_team'
  | 'fpv_crew'
  | 'warmate_team'
  | 'uav_tech_section'
  | 'mortar_section'
  | 'antitank_section'
  | 'transport_squad'
  | 'patrol_pair'
  | 'company_commander'
  | 'company_deputy'
  | 'company_sergeant_major'
  | 'platoon_leader'
  | 'platoon_sergeant'
  | 'squad_leader'
  | 'assistant_squad_leader'
  | 'section_leader'
  | 'assistant_section_leader'
  | 'machine_gunner'
  | 'mg_gunner'
  | 'ammo_bearer'
  | 'grenadier'
  | 'at_grenadier'
  | 'sharpshooter'
  | 'senior_marksman'
  | 'combat_medic'
  | 'senior_medic'
  | 'radiotelephone_uav'
  | 'senior_radiotelephone'
  | 'radiotelephone'
  | 'senior_sapper'
  | 'sapper'
  | 'uav_operator'
  | 'uav_payload_operator'
  | 'fpv_pilot'
  | 'fpv_navigator'
  | 'uav_technician'
  | 'rifleman'
  | 'driver_mechanic'
  | 'custom';

export type UnitRouteMode = 'shared' | 'individual';

export interface TacticalUnit {
  id: string; // e.g. UNIT-0001
  name: string; // Display name, e.g. "1 Sekcja Lekkiej Piechoty WOT"
  callsign?: string; // Tactical callsign, e.g. "KROGULEC-1"
  echelon: UnitEchelon;
  rolePreset: UnitRolePresetKey;
  templateId?: string;
  color: string;
  routeMode: UnitRouteMode;
  sharedRouteId?: string;
  sharedGpxFileName?: string;
  formationSpacingMeters?: number; // Distance in meters between soldiers in column formation (default: 10)
  isCollapsed?: boolean;
  order: number;
  createdAt: string;
}

export interface TrackerInstance {
  uid: string; // Stable internal key for React/Leaflet layers
  id: string; // Device ID for Traccar (OsmAnd protocol)
  name: string; // Display name
  route: Waypoint[];
  savedRouteId?: string;
  gpxFileName?: string;
  currentIndex: number;
  isRunning: boolean;
  isWaitingToLoop?: boolean;
  lastSentTime: Date | null;
  color: string;
  speedMultiplier: number;
  battery: number;
  batteryTier?: BatteryTier;
  batteryStart?: number;
  isCollapsed?: boolean;
  unitId?: string | null; // Tactical unit ID if assigned to a group
  rolePreset?: UnitRolePresetKey; // Military role slot
  callsign?: string; // Operator / tracker tactical callsign (e.g. "KROGULEC-1-1")
  personnelName?: string; // Optional soldier name or duty position
  formationOffsetMeters?: number; // Position offset along shared route in meters
}

export type TrackerConfig = TrackerInstance;
export type TrackerStatus = TrackerInstance;

export interface ExportedTrackerSettings {
  id: string;
  name: string;
  color: string;
  speedMultiplier: number;
  battery: number;
  batteryTier?: BatteryTier;
  batteryStart?: number;
  savedRouteId?: string;
  gpxFileName?: string;
  route?: Waypoint[];
  isCollapsed?: boolean;
  unitId?: string | null;
  rolePreset?: UnitRolePresetKey;
  callsign?: string;
  personnelName?: string;
  formationOffsetMeters?: number;
}

export interface ExportedSettings {
  version: number;
  exportedAt: string;
  config: SimulationConfig;
  globalPrefix: string;
  globalSuffix: string;
  trackers: ExportedTrackerSettings[];
  tacticalUnits?: TacticalUnit[];
  savedRoutes?: SavedRoute[];
}

export interface SimulationStatus {
  isRunning: boolean;
  currentIndex: number;
  totalPoints: number;
  lastSentTime: Date | null;
  isWaitingToLoop?: boolean;
}

export interface LogEntry {
  id: string;
  timestamp: Date;
  message: string;
  type: 'info' | 'success' | 'error';
}

export enum AppMode {
  MANUAL_GPX = 'MANUAL_GPX',
  AI_GENERATED = 'AI_GENERATED'
}