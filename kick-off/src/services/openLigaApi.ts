import type {
  LeagueConfig,
  LeagueFetchStatus,
  OpenLigaMatch,
  OpenLigaTableRow,
} from '../types/match';

export const AVAILABLE_LEAGUES: LeagueConfig[] = [
  {
    id: 'bl1',
    label: '1. Bundesliga',
    shortLabel: '1. BL',
    hasTable: true,
    getApiPaths: (season) => [`bl1/${season}`, 'bl1'],
  },
  {
    id: 'bl2',
    label: '2. Bundesliga',
    shortLabel: '2. BL',
    hasTable: true,
    getApiPaths: (season) => [`bl2/${season}`, 'bl2'],
  },
  {
    id: 'bl3',
    label: '3. Liga',
    shortLabel: '3. Liga',
    hasTable: true,
    getApiPaths: (season) => [`bl3/${season}`, 'bl3'],
  },
  {
    id: 'dfb',
    label: 'DFB-Pokal',
    shortLabel: 'DFB',
    hasTable: false,
    getApiPaths: (season) => [`dfb/${season}`, 'dfb'],
  },
  {
    id: 'ucl',
    label: 'Champions League',
    shortLabel: 'UCL',
    hasTable: true,
    getApiPaths: (season) => [`ucl/${season}`, `ucl${season}/${season}`, 'ucl'],
  },
  {
    id: 'uel',
    label: 'Europa League',
    shortLabel: 'UEL',
    hasTable: true,
    getApiPaths: (season) => [`uel${season}/${season}`, `uel/${season}`, 'uel'],
  },
  {
    id: 'uecl',
    label: 'Conference League',
    shortLabel: 'UECL',
    hasTable: true,
    getApiPaths: (season) => [`uecl${season}/${season}`, `uecl/${season}`, 'uecl'],
  },
  {
    id: 'ffb1',
    label: 'Frauen-Bundesliga',
    shortLabel: 'FBL',
    hasTable: true,
    getApiPaths: (season) => [`ffb1/${season}`, `fbl1/${season}`, 'ffb1'],
  },
];

export const DEFAULT_SELECTED_LEAGUES = ['bl1', 'bl2', 'dfb', 'ucl'];

const CACHE_PREFIX = 'anstoss_league_v2_';
const CACHE_TTL_MS = 1000 * 60 * 60 * 6; // 6 Stunden
const TABLE_CACHE_PREFIX = 'anstoss_table_v1_';
const TABLE_CACHE_TTL_MS = 1000 * 60 * 30; // 30 Minuten

export function getCurrentSeason(referenceDate = new Date()): number {
  return referenceDate.getMonth() >= 6
    ? referenceDate.getFullYear()
    : referenceDate.getFullYear() - 1;
}

interface CachedPayload<T> {
  timestamp: number;
  data: T;
}

function slimMatch(raw: OpenLigaMatch, uiLeagueId: string): OpenLigaMatch {
  return {
    matchID: raw.matchID,
    matchDateTimeUTC: raw.matchDateTimeUTC,
    leagueId: raw.leagueId,
    leagueName: raw.leagueName,
    leagueShortcut: raw.leagueShortcut,
    uiLeagueId,
    group: raw.group
      ? {
          groupName: raw.group.groupName,
          groupOrderID: raw.group.groupOrderID,
        }
      : null,
    team1: {
      teamId: raw.team1?.teamId ?? 0,
      teamName: raw.team1?.teamName ?? 'TBD',
      shortName: raw.team1?.shortName ?? null,
    },
    team2: {
      teamId: raw.team2?.teamId ?? 0,
      teamName: raw.team2?.teamName ?? 'TBD',
      shortName: raw.team2?.shortName ?? null,
    },
    matchIsFinished: Boolean(raw.matchIsFinished),
    matchResults: Array.isArray(raw.matchResults)
      ? raw.matchResults.map((r) => ({
          resultTypeID: r.resultTypeID,
          resultName: r.resultName,
          pointsTeam1: r.pointsTeam1,
          pointsTeam2: r.pointsTeam2,
        }))
      : [],
    location: raw.location
      ? {
          locationCity: raw.location.locationCity ?? null,
          locationStadium: raw.location.locationStadium ?? null,
        }
      : null,
  };
}

function slimTableRow(raw: OpenLigaTableRow): OpenLigaTableRow {
  return {
    teamInfoId: raw.teamInfoId,
    teamId: raw.teamId ?? raw.teamInfoId,
    teamName: raw.teamName,
    shortName: raw.shortName ?? null,
    points: raw.points,
    matches: raw.matches,
    won: raw.won,
    draw: raw.draw,
    lost: raw.lost,
    goals: raw.goals,
    opponentGoals: raw.opponentGoals,
    goalDiff: raw.goalDiff,
  };
}

function readCache<T>(cacheKey: string): CachedPayload<T> | null {
  try {
    const raw = localStorage.getItem(cacheKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedPayload<T> & { matches?: T };
    if (!parsed || typeof parsed.timestamp !== 'number') {
      return null;
    }
    const data = parsed.data ?? parsed.matches;
    if (!Array.isArray(data)) return null;
    return { timestamp: parsed.timestamp, data: data as T };
  } catch {
    return null;
  }
}

function writeCache<T>(cacheKey: string, payload: CachedPayload<T>): void {
  try {
    localStorage.setItem(cacheKey, JSON.stringify(payload));
  } catch {
    try {
      const keysToRemove: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (
          key &&
          (key.startsWith(CACHE_PREFIX) || key.startsWith(TABLE_CACHE_PREFIX)) &&
          key !== cacheKey
        ) {
          keysToRemove.push(key);
        }
      }
      keysToRemove.forEach((k) => localStorage.removeItem(k));
      localStorage.setItem(cacheKey, JSON.stringify(payload));
    } catch {
      // Speicher voll – App funktioniert auch ohne Cache weiter
    }
  }
}

export async function fetchLeagueMatches(
  league: LeagueConfig,
  season: number,
  forceRefresh = false
): Promise<{ matches: OpenLigaMatch[]; status: LeagueFetchStatus }> {
  const cacheKey = `${CACHE_PREFIX}${league.id}_${season}`;
  const cached = readCache<OpenLigaMatch[]>(cacheKey);

  if (!forceRefresh && cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
    return {
      matches: cached.data,
      status: {
        leagueId: league.id,
        ok: true,
        fromCache: true,
        updatedAt: cached.timestamp,
      },
    };
  }

  const paths = league.getApiPaths(season);
  for (const path of paths) {
    try {
      const response = await fetch(`https://api.openligadb.de/getmatchdata/${path}`);
      if (!response.ok) continue;
      const data: unknown = await response.json();
      if (Array.isArray(data) && data.length > 0) {
        const slimmed = (data as OpenLigaMatch[])
          .filter((m) => Boolean(m && m.matchDateTimeUTC))
          .map((m) => slimMatch(m, league.id));
        const now = Date.now();
        writeCache(cacheKey, { timestamp: now, data: slimmed });
        return {
          matches: slimmed,
          status: {
            leagueId: league.id,
            ok: true,
            fromCache: false,
            updatedAt: now,
          },
        };
      }
    } catch {
      // Nächsten Fallback-Pfad versuchen
    }
  }

  if (cached) {
    return {
      matches: cached.data,
      status: {
        leagueId: league.id,
        ok: false,
        fromCache: true,
        updatedAt: cached.timestamp,
      },
    };
  }

  return {
    matches: [],
    status: {
      leagueId: league.id,
      ok: false,
      fromCache: false,
      updatedAt: Date.now(),
    },
  };
}

export async function fetchLeagueTable(
  league: LeagueConfig | undefined,
  fallbackShortcut: string,
  forceRefresh = false
): Promise<OpenLigaTableRow[]> {
  if (league && !league.hasTable) {
    return [];
  }

  const season = getCurrentSeason();
  const leagueKey = league?.id ?? fallbackShortcut.toLowerCase();
  const cacheKey = `${TABLE_CACHE_PREFIX}${leagueKey}_${season}`;
  const cached = readCache<OpenLigaTableRow[]>(cacheKey);

  if (!forceRefresh && cached && Date.now() - cached.timestamp < TABLE_CACHE_TTL_MS) {
    return cached.data;
  }

  const paths = league
    ? league.getApiPaths(season)
    : [`${fallbackShortcut}/${season}`, fallbackShortcut];

  for (const path of paths) {
    try {
      const response = await fetch(`https://api.openligadb.de/getbltable/${path}`);
      if (!response.ok) continue;
      const data: unknown = await response.json();
      if (Array.isArray(data) && data.length > 0) {
        const slimmed = (data as OpenLigaTableRow[]).map(slimTableRow);
        writeCache(cacheKey, { timestamp: Date.now(), data: slimmed });
        return slimmed;
      }
    } catch {
      // Nächsten Fallback-Pfad versuchen
    }
  }

  if (cached) {
    return cached.data;
  }

  return [];
}

export async function fetchSelectedLeagues(
  leagueIds: string[],
  forceRefresh = false
): Promise<{ matches: OpenLigaMatch[]; statuses: LeagueFetchStatus[] }> {
  const season = getCurrentSeason();
  const configs = AVAILABLE_LEAGUES.filter((l) => leagueIds.includes(l.id));

  const results = await Promise.allSettled(
    configs.map((league) => fetchLeagueMatches(league, season, forceRefresh))
  );

  const matches: OpenLigaMatch[] = [];
  const statuses: LeagueFetchStatus[] = [];

  results.forEach((res, idx) => {
    if (res.status === 'fulfilled') {
      matches.push(...res.value.matches);
      statuses.push(res.value.status);
    } else {
      statuses.push({
        leagueId: configs[idx].id,
        ok: false,
        fromCache: false,
        updatedAt: Date.now(),
      });
    }
  });

  return { matches, statuses };
}

export function getMatchScore(match: OpenLigaMatch): { t1: number; t2: number } | null {
  if (!match.matchResults || match.matchResults.length === 0) return null;
  const finalResult =
    match.matchResults.find((r) => r.resultTypeID === 2) ??
    match.matchResults[match.matchResults.length - 1];
  if (!finalResult) return null;
  return {
    t1: finalResult.pointsTeam1,
    t2: finalResult.pointsTeam2,
  };
}

export function isMatchLive(match: OpenLigaMatch, nowMs = Date.now()): boolean {
  if (match.matchIsFinished) return false;
  const startMs = new Date(match.matchDateTimeUTC).getTime();
  return startMs <= nowMs && nowMs - startMs <= 1000 * 60 * 125;
}

export function exportMatchToICS(match: OpenLigaMatch, leagueLabel: string): void {
  const start = new Date(match.matchDateTimeUTC);
  const end = new Date(start.getTime() + 1000 * 60 * 110);

  const formatICSDate = (d: Date) =>
    d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');

  const t1 = match.team1.teamName || match.team1.shortName || 'Heim';
  const t2 = match.team2.teamName || match.team2.shortName || 'Gast';
  const locationParts = [
    match.location?.locationStadium,
    match.location?.locationCity,
  ].filter(Boolean);

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Anstosszeiten//DE',
    'BEGIN:VEVENT',
    `UID:openligadb-${match.matchID}@anstosszeiten`,
    `DTSTAMP:${formatICSDate(new Date())}`,
    `DTSTART:${formatICSDate(start)}`,
    `DTEND:${formatICSDate(end)}`,
    `SUMMARY:${t1} – ${t2} (${leagueLabel})`,
    `DESCRIPTION:${leagueLabel}${match.group?.groupName ? ` · ${match.group.groupName}` : ''}`,
    ...(locationParts.length > 0 ? [`LOCATION:${locationParts.join(', ')}`] : []),
    'END:VEVENT',
    'END:VCALENDAR',
  ];

  const blob = new Blob([lines.join('\r\n')], {
    type: 'text/calendar;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${t1.toLowerCase().replace(/[^a-z0-9]+/gi, '-')}-${t2
    .toLowerCase()
    .replace(/[^a-z0-9]+/gi, '-')}.ics`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
