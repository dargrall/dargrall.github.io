export interface OpenLigaTeam {
  teamId: number;
  teamName: string;
  shortName: string | null;
}

export interface OpenLigaGroup {
  groupName: string;
  groupOrderID: number;
}

export interface OpenLigaLocation {
  locationCity?: string | null;
  locationStadium?: string | null;
}

export interface OpenLigaResult {
  resultTypeID: number;
  resultName: string;
  pointsTeam1: number;
  pointsTeam2: number;
}

export interface OpenLigaMatch {
  matchID: number;
  matchDateTimeUTC: string;
  leagueId?: number;
  leagueName: string;
  leagueShortcut: string;
  group?: OpenLigaGroup | null;
  team1: OpenLigaTeam;
  team2: OpenLigaTeam;
  matchIsFinished: boolean;
  matchResults?: OpenLigaResult[];
  location?: OpenLigaLocation | null;
  uiLeagueId?: string;
}

export interface OpenLigaTableRow {
  teamInfoId: number;
  teamId?: number;
  teamName: string;
  shortName: string | null;
  points: number;
  matches: number;
  won: number;
  draw: number;
  lost: number;
  goals: number;
  opponentGoals: number;
  goalDiff: number;
}

export interface LeagueConfig {
  id: string;
  label: string;
  shortLabel: string;
  hasTable: boolean;
  getApiPaths: (season: number) => string[];
}

export type TimeWindowDays = 7 | 14 | 30;
export type ViewMode = 'all' | 'soon' | 'favorites';
export type ThemeMode = 'light' | 'dark';

export interface LeagueFetchStatus {
  leagueId: string;
  ok: boolean;
  fromCache: boolean;
  updatedAt: number;
}
