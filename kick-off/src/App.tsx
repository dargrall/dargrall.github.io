import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ChevronRight,
  Moon,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Star,
  Sun,
  X,
} from 'lucide-react';
import { MatchDetailSheet } from './components/MatchDetailSheet';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PWAInstallButton } from './components/PWAInstallButton';
import {
  AVAILABLE_LEAGUES,
  DEFAULT_SELECTED_LEAGUES,
  fetchSelectedLeagues,
  getMatchScore,
  isMatchLive,
} from './services/openLigaApi';
import type {
  LeagueFetchStatus,
  OpenLigaMatch,
  ThemeMode,
  TimeWindowDays,
  ViewMode,
} from './types/match';

const STORAGE_LEAGUES_KEY = 'anstoss_selected_leagues';
const STORAGE_FAV_TEAMS_KEY = 'anstoss_favorite_teams';
const STORAGE_THEME_KEY = 'anstoss_theme';
const STORAGE_WINDOW_KEY = 'anstoss_time_window';

function readStoredArray<T>(key: string, fallback: T[]): T[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : fallback;
  } catch {
    return fallback;
  }
}

function getInitialTheme(): ThemeMode {
  try {
    const saved = localStorage.getItem(STORAGE_THEME_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // ignore
  }
  return 'dark';
}

function getInitialWindow(): TimeWindowDays {
  try {
    const saved = Number(localStorage.getItem(STORAGE_WINDOW_KEY));
    if (saved === 7 || saved === 14 || saved === 30) return saved;
  } catch {
    // ignore
  }
  return 14;
}

function formatDayHeading(date: Date, now: Date): string {
  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diffDays = Math.round((startOfDay(date) - startOfDay(now)) / (1000 * 60 * 60 * 24));

  const base = date.toLocaleDateString('de-DE', {
    weekday: 'long',
    day: '2-digit',
    month: '2-digit',
  });

  if (diffDays === 0) return `Heute · ${base}`;
  if (diffDays === 1) return `Morgen · ${base}`;
  return base;
}

function getDayKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export default function App() {
  const [selectedLeagues, setSelectedLeagues] = useState<string[]>(() =>
    readStoredArray<string>(STORAGE_LEAGUES_KEY, DEFAULT_SELECTED_LEAGUES)
  );
  const [favoriteTeamIds, setFavoriteTeamIds] = useState<number[]>(() =>
    readStoredArray<number>(STORAGE_FAV_TEAMS_KEY, [])
  );
  const [theme, setTheme] = useState<ThemeMode>(getInitialTheme);
  const [timeWindow, setTimeWindow] = useState<TimeWindowDays>(getInitialWindow);
  const [viewMode, setViewMode] = useState<ViewMode>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [allMatches, setAllMatches] = useState<OpenLigaMatch[]>([]);
  const [statuses, setStatuses] = useState<LeagueFetchStatus[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<number | null>(null);

  const [selectedMatch, setSelectedMatch] = useState<OpenLigaMatch | null>(null);
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);

  // Sync theme class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(STORAGE_THEME_KEY, theme);
    } catch {
      // ignore
    }
  }, [theme]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_LEAGUES_KEY, JSON.stringify(selectedLeagues));
    } catch {
      // ignore
    }
  }, [selectedLeagues]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_FAV_TEAMS_KEY, JSON.stringify(favoriteTeamIds));
    } catch {
      // ignore
    }
  }, [favoriteTeamIds]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_WINDOW_KEY, String(timeWindow));
    } catch {
      // ignore
    }
  }, [timeWindow]);

  const loadMatches = useCallback(
    async (forceRefresh = false) => {
      if (selectedLeagues.length === 0) {
        setAllMatches([]);
        setStatuses([]);
        setIsLoading(false);
        setIsRefreshing(false);
        setErrorMessage(null);
        return;
      }

      if (forceRefresh) {
        setIsRefreshing(true);
      } else {
        setIsLoading(true);
      }
      setErrorMessage(null);

      try {
        const { matches, statuses: nextStatuses } = await fetchSelectedLeagues(
          selectedLeagues,
          forceRefresh
        );
        setAllMatches(matches);
        setStatuses(nextStatuses);

        const latestUpdate = nextStatuses.reduce(
          (max, item) => Math.max(max, item.updatedAt),
          0
        );
        if (latestUpdate > 0) setLastUpdatedAt(latestUpdate);

        if (matches.length === 0 && nextStatuses.every((s) => !s.ok)) {
          setErrorMessage(
            'Die Spielpläne konnten gerade nicht von OpenLigaDB geladen werden.'
          );
        }
      } catch {
        setErrorMessage('Fehler beim Abrufen der Anstoßzeiten.');
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [selectedLeagues]
  );

  useEffect(() => {
    void loadMatches(false);
  }, [loadMatches]);

  const toggleLeague = (leagueId: string) => {
    setSelectedLeagues((prev) =>
      prev.includes(leagueId) ? prev.filter((id) => id !== leagueId) : [...prev, leagueId]
    );
  };

  const toggleFavoriteTeam = (teamId: number) => {
    if (!teamId) return;
    setFavoriteTeamIds((prev) =>
      prev.includes(teamId) ? prev.filter((id) => id !== teamId) : [...prev, teamId]
    );
  };

  const leagueConfigMap = useMemo(() => {
    const map = new Map<string, (typeof AVAILABLE_LEAGUES)[number]>();
    AVAILABLE_LEAGUES.forEach((l) => map.set(l.id, l));
    return map;
  }, []);

  const matchesInWindow = useMemo(() => {
    const now = Date.now();
    const cutoffPast = now - 1000 * 60 * 120; // 2 Stunden Puffer für laufende Spiele
    const effectiveDays = viewMode === 'soon' ? 2 : timeWindow;
    const cutoffFuture =
      viewMode === 'soon'
        ? (() => {
            const d = new Date(now);
            d.setHours(23, 59, 59, 999);
            d.setDate(d.getDate() + 1);
            return d.getTime();
          })()
        : now + effectiveDays * 24 * 60 * 60 * 1000;

    return allMatches
      .filter((m) => {
        const ms = new Date(m.matchDateTimeUTC).getTime();
        return !Number.isNaN(ms) && ms >= cutoffPast && ms <= cutoffFuture;
      })
      .sort(
        (a, b) =>
          new Date(a.matchDateTimeUTC).getTime() - new Date(b.matchDateTimeUTC).getTime()
      );
  }, [allMatches, timeWindow, viewMode]);

  const leagueCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    matchesInWindow.forEach((m) => {
      const id = m.uiLeagueId || m.leagueShortcut?.toLowerCase() || '';
      counts[id] = (counts[id] || 0) + 1;
    });
    return counts;
  }, [matchesInWindow]);

  const filteredMatches = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return matchesInWindow.filter((m) => {
      if (viewMode === 'favorites') {
        const isFav =
          favoriteTeamIds.includes(m.team1.teamId) ||
          favoriteTeamIds.includes(m.team2.teamId);
        if (!isFav) return false;
      }

      if (query) {
        const haystack = [
          m.team1.teamName,
          m.team1.shortName,
          m.team2.teamName,
          m.team2.shortName,
          m.leagueName,
          m.location?.locationCity,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(query)) return false;
      }

      return true;
    });
  }, [matchesInWindow, viewMode, favoriteTeamIds, searchQuery]);

  const groupedByDay = useMemo(() => {
    const now = new Date();
    const groups: { key: string; label: string; matches: OpenLigaMatch[] }[] = [];
    const groupMap = new Map<string, { key: string; label: string; matches: OpenLigaMatch[] }>();

    filteredMatches.forEach((match) => {
      const d = new Date(match.matchDateTimeUTC);
      const key = getDayKey(d);
      let group = groupMap.get(key);
      if (!group) {
        group = {
          key,
          label: formatDayHeading(d, now),
          matches: [],
        };
        groupMap.set(key, group);
        groups.push(group);
      }
      group.matches.push(match);
    });

    return groups;
  }, [filteredMatches]);

  const failedLeagues = useMemo(
    () =>
      statuses
        .filter((s) => !s.ok && !s.fromCache)
        .map((s) => leagueConfigMap.get(s.leagueId)?.label ?? s.leagueId),
    [statuses, leagueConfigMap]
  );

  const pageTitle =
    viewMode === 'soon'
      ? 'Heute & Morgen'
      : viewMode === 'favorites'
      ? 'Meine Favoriten'
      : 'Kommende Anstoßzeiten';

  const lastUpdatedLabel = lastUpdatedAt
    ? new Date(lastUpdatedAt).toLocaleTimeString('de-DE', {
        hour: '2-digit',
        minute: '2-digit',
      })
    : null;

  const getLeagueConfigForMatch = (m: OpenLigaMatch) => {
    const key = m.uiLeagueId || m.leagueShortcut?.toLowerCase() || '';
    return leagueConfigMap.get(key);
  };

  return (
    <div id="top" className="min-h-screen bg-neutral-50 dark:bg-[#121212] text-neutral-900 dark:text-neutral-100">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-30 h-14 border-b border-neutral-200 dark:border-neutral-800 bg-white/90 dark:bg-[#121212]/90 backdrop-blur-md">
        <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-8">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setViewMode('all');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="font-display text-lg font-bold tracking-tight text-neutral-900 dark:text-neutral-100 whitespace-nowrap shrink-0"
          >
            Anstoßzeiten
          </a>

          <nav
            aria-label="Ansichten"
            className="hidden md:flex items-center gap-6 h-full"
          >
            <button
              type="button"
              onClick={() => setViewMode('all')}
              className={`h-full inline-flex items-center text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                viewMode === 'all'
                  ? 'border-pitch-500 text-neutral-900 dark:text-neutral-100'
                  : 'border-transparent text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100'
              }`}
            >
              Alle Spiele
            </button>
            <button
              type="button"
              onClick={() => setViewMode('soon')}
              className={`h-full inline-flex items-center text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                viewMode === 'soon'
                  ? 'border-pitch-500 text-neutral-900 dark:text-neutral-100'
                  : 'border-transparent text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100'
              }`}
            >
              Heute &amp; Morgen
            </button>
            <button
              type="button"
              onClick={() => setViewMode('favorites')}
              className={`h-full inline-flex items-center text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                viewMode === 'favorites'
                  ? 'border-pitch-500 text-neutral-900 dark:text-neutral-100'
                  : 'border-transparent text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100'
              }`}
            >
              Favoriten
            </button>
          </nav>

          <div className="flex items-center shrink-0">
            <PWAInstallButton
              onFallbackRefresh={() => void loadMatches(true)}
              isRefreshing={isRefreshing}
            />
          </div>
        </div>
      </header>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 sm:py-6">
        {/* Mobile Navigation Tabs & Quick League Filter Strip (< md) */}
        <div className="md:hidden mb-4 flex items-center gap-1 p-1 rounded-xl bg-neutral-200/70 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800">
          {(
            [
              { id: 'all', label: 'Alle Spiele' },
              { id: 'soon', label: 'Heute & Morgen' },
              { id: 'favorites', label: 'Favoriten' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setViewMode(tab.id)}
              className={`flex-1 min-h-[40px] px-2 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                viewMode === tab.id
                  ? 'bg-white dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 shadow-xs'
                  : 'text-neutral-600 dark:text-neutral-400'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="md:hidden mb-5 space-y-3">
          <div className="flex items-center gap-2 overflow-x-auto pb-1 -mx-4 px-4">
            {AVAILABLE_LEAGUES.map((league) => {
              const active = selectedLeagues.includes(league.id);
              return (
                <button
                  key={league.id}
                  type="button"
                  onClick={() => toggleLeague(league.id)}
                  className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-pitch-600 border-pitch-600 text-white'
                      : 'bg-white dark:bg-neutral-900 border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-300'
                  }`}
                >
                  {league.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Verein filtern…"
                aria-label="Verein filtern"
                className="w-full min-h-[44px] pl-10 pr-9 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-sm text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 focus:outline-none focus:border-pitch-500"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Suche löschen"
                  className="absolute right-2 top-1/2 -translate-y-1/2 min-h-[36px] min-w-[36px] flex items-center justify-center text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => setMobileFilterOpen(true)}
              aria-label="Zeitraum und Darstellung"
              className="min-h-[44px] px-3.5 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-xs font-medium text-neutral-700 dark:text-neutral-200 inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <SlidersHorizontal className="w-4 h-4" />
              <span>{timeWindow} Tage</span>
            </button>
          </div>
        </div>

        {/* 2-Column Layout from md (768px) upwards + scrollable sticky sidebar for short laptop viewports */}
        <div className="md:grid md:grid-cols-[248px_minmax(0,1fr)] lg:grid-cols-[272px_minmax(0,1fr)] md:gap-6 lg:gap-10 md:items-start">
          {/* Left Navigation Sidebar */}
          <aside className="hidden md:block md:sticky md:top-18 md:max-h-[calc(100vh-5.25rem)] md:overflow-y-auto md:pr-1 space-y-3.5">
            <section className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-sm font-bold text-neutral-900 dark:text-neutral-100">
                  Wettbewerbe
                </h2>
                <button
                  type="button"
                  onClick={() =>
                    setSelectedLeagues(
                      selectedLeagues.length === AVAILABLE_LEAGUES.length
                        ? DEFAULT_SELECTED_LEAGUES
                        : AVAILABLE_LEAGUES.map((l) => l.id)
                    )
                  }
                  className="text-xs font-medium text-pitch-600 dark:text-pitch-400 hover:underline cursor-pointer"
                >
                  {selectedLeagues.length === AVAILABLE_LEAGUES.length
                    ? 'Standard'
                    : 'Alle wählen'}
                </button>
              </div>

              <div className="space-y-1">
                {AVAILABLE_LEAGUES.map((league) => {
                  const active = selectedLeagues.includes(league.id);
                  const count = leagueCounts[league.id] ?? 0;
                  return (
                    <button
                      key={league.id}
                      type="button"
                      onClick={() => toggleLeague(league.id)}
                      className={`w-full min-h-[36px] px-2.5 py-1.5 rounded-lg text-left text-[13px] flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                        active
                          ? 'bg-pitch-600 text-white font-medium'
                          : 'text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                      }`}
                    >
                      <span className="truncate">{league.label}</span>
                      {active && (
                        <span className="font-mono tabular-nums text-xs opacity-90 shrink-0">
                          {count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </section>

            <section className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-4 space-y-3">
              <h2 className="font-display text-sm font-bold text-neutral-900 dark:text-neutral-100">
                Vorschau-Zeitraum
              </h2>
              <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-neutral-100 dark:bg-neutral-800">
                {([7, 14, 30] as TimeWindowDays[]).map((days) => (
                  <button
                    key={days}
                    type="button"
                    onClick={() => setTimeWindow(days)}
                    className={`min-h-[34px] rounded-lg text-xs font-medium tabular-nums transition-colors cursor-pointer ${
                      timeWindow === days
                        ? 'bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 shadow-xs'
                        : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-200'
                    }`}
                  >
                    {days} Tage
                  </button>
                ))}
              </div>

              <div className="relative">
                <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Verein filtern…"
                  aria-label="Verein filtern"
                  className="w-full min-h-[38px] pl-9 pr-8 rounded-xl bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-sm text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 focus:outline-none focus:border-pitch-500"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Suche löschen"
                    className="absolute right-2 top-1/2 -translate-y-1/2 min-h-[30px] min-w-[30px] flex items-center justify-center text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </section>

            <section className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-neutral-600 dark:text-neutral-300">
                  Darstellung
                </span>
                <div className="flex items-center gap-1 p-0.5 rounded-lg bg-neutral-100 dark:bg-neutral-800">
                  <button
                    type="button"
                    onClick={() => setTheme('light')}
                    aria-label="Heller Modus"
                    className={`min-h-[30px] px-2.5 rounded-md text-xs font-medium inline-flex items-center gap-1 transition-colors cursor-pointer ${
                      theme === 'light'
                        ? 'bg-white text-neutral-900 shadow-xs'
                        : 'text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-100'
                    }`}
                  >
                    <Sun className="w-3.5 h-3.5" />
                    <span>Hell</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setTheme('dark')}
                    aria-label="Dunkler Modus"
                    className={`min-h-[30px] px-2.5 rounded-md text-xs font-medium inline-flex items-center gap-1 transition-colors cursor-pointer ${
                      theme === 'dark'
                        ? 'bg-neutral-900 text-neutral-100 shadow-xs'
                        : 'text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-100'
                    }`}
                  >
                    <Moon className="w-3.5 h-3.5" />
                    <span>Dunkel</span>
                  </button>
                </div>
              </div>

              <div className="pt-2.5 border-t border-neutral-100 dark:border-neutral-800 flex items-center justify-between text-xs text-neutral-500 dark:text-neutral-400">
                <span className="tabular-nums">
                  {lastUpdatedLabel ? `Stand: ${lastUpdatedLabel} Uhr` : 'OpenLigaDB'}
                </span>
                <button
                  type="button"
                  onClick={() => void loadMatches(true)}
                  disabled={isRefreshing}
                  className="inline-flex items-center gap-1.5 font-medium text-pitch-600 dark:text-pitch-400 hover:underline disabled:opacity-50 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
                  <span>Neu laden</span>
                </button>
              </div>
            </section>
          </aside>

          {/* Main Timetable Column */}
          <main className="min-w-0">
            <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
              <div>
                <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-neutral-900 dark:text-neutral-100 text-balance">
                  {pageTitle}
                </h1>
                <p className="mt-1.5 text-sm text-neutral-500 dark:text-neutral-400 tabular-nums">
                  <span>{filteredMatches.length} Spiele</span>
                  <span aria-hidden="true"> · </span>
                  <span>{selectedLeagues.length} Ligen</span>
                  {viewMode !== 'soon' && (
                    <>
                      <span aria-hidden="true"> · </span>
                      <span>Nächste {timeWindow} Tage</span>
                    </>
                  )}
                </p>
              </div>
            </div>

            {failedLeagues.length > 0 && !errorMessage && (
              <div className="mb-5 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs sm:text-sm text-amber-800 dark:text-amber-200">
                Für {failedLeagues.join(', ')} liegen aktuell keine abrufbaren Spieldaten vor.
              </div>
            )}

            {isLoading ? (
              <div className="space-y-6" aria-busy="true" aria-label="Lade Spielpläne">
                {[0, 1].map((group) => (
                  <div key={group} className="space-y-2.5">
                    <div className="h-4 w-44 rounded bg-neutral-200 dark:bg-neutral-800 animate-pulse" />
                    <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 divide-y divide-neutral-100 dark:divide-neutral-800">
                      {[0, 1, 2].map((row) => (
                        <div key={row} className="px-4 sm:px-5 py-4 flex items-center gap-4">
                          <div className="h-5 w-14 rounded bg-neutral-200 dark:bg-neutral-800 animate-pulse" />
                          <div className="flex-1 space-y-2">
                            <div className="h-4 w-48 rounded bg-neutral-200 dark:bg-neutral-800 animate-pulse" />
                            <div className="h-3 w-32 rounded bg-neutral-100 dark:bg-neutral-800/70 animate-pulse" />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            ) : errorMessage ? (
              <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-8 text-center">
                <p className="text-sm text-neutral-600 dark:text-neutral-300">{errorMessage}</p>
                <button
                  type="button"
                  onClick={() => void loadMatches(true)}
                  className="mt-4 min-h-[44px] px-5 py-2 rounded-xl bg-pitch-600 text-white text-sm font-medium hover:bg-pitch-500 transition-colors cursor-pointer"
                >
                  Erneut versuchen
                </button>
              </div>
            ) : selectedLeagues.length === 0 ? (
              <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-8 text-center">
                <p className="text-base font-medium text-neutral-900 dark:text-neutral-100">
                  Keine Liga ausgewählt
                </p>
                <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
                  Wähle mindestens einen Wettbewerb aus, um die kommenden Anstoßzeiten zu sehen.
                </p>
                <button
                  type="button"
                  onClick={() => setSelectedLeagues(DEFAULT_SELECTED_LEAGUES)}
                  className="mt-4 min-h-[44px] px-5 py-2 rounded-xl bg-pitch-600 text-white text-sm font-medium hover:bg-pitch-500 transition-colors cursor-pointer"
                >
                  Standard-Ligen aktivieren
                </button>
              </div>
            ) : viewMode === 'favorites' && favoriteTeamIds.length === 0 ? (
              <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-8 text-center">
                <p className="text-base font-medium text-neutral-900 dark:text-neutral-100">
                  Noch keine Favoriten gespeichert
                </p>
                <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
                  Tippe auf ein Spiel, um einen Verein als Favorit zu merken.
                </p>
                <button
                  type="button"
                  onClick={() => setViewMode('all')}
                  className="mt-4 min-h-[44px] px-5 py-2 rounded-xl bg-pitch-600 text-white text-sm font-medium hover:bg-pitch-500 transition-colors cursor-pointer"
                >
                  Alle Spiele anzeigen
                </button>
              </div>
            ) : groupedByDay.length === 0 ? (
              <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-8 text-center">
                <p className="text-base font-medium text-neutral-900 dark:text-neutral-100">
                  Keine Spiele gefunden
                </p>
                <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
                  {searchQuery
                    ? `Für „${searchQuery}“ gibt es in diesem Zeitraum keine Anstoßzeiten.`
                    : 'Im gewählten Zeitraum sind keine Partien angesetzt.'}
                </p>
                <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      className="min-h-[44px] px-4 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 text-sm font-medium hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                    >
                      Filter zurücksetzen
                    </button>
                  )}
                  {timeWindow < 30 && viewMode !== 'soon' && (
                    <button
                      type="button"
                      onClick={() => setTimeWindow(30)}
                      className="min-h-[44px] px-5 py-2 rounded-xl bg-pitch-600 text-white text-sm font-medium hover:bg-pitch-500 cursor-pointer"
                    >
                      Auf 30 Tage erweitern
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-7">
                {groupedByDay.map((group) => (
                  <section key={group.key} aria-label={group.label}>
                    <div className="mb-2.5 flex items-baseline justify-between px-1">
                      <h2 className="font-display text-sm font-bold text-pitch-600 dark:text-pitch-400">
                        {group.label}
                      </h2>
                      <span className="text-xs text-neutral-500 dark:text-neutral-400 tabular-nums">
                        {group.matches.length === 1 ? '1 Spiel' : `${group.matches.length} Spiele`}
                      </span>
                    </div>

                    <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 divide-y divide-neutral-100 dark:divide-neutral-800/80 overflow-hidden">
                      {group.matches.map((match) => {
                        const kickoff = new Date(match.matchDateTimeUTC).toLocaleTimeString(
                          'de-DE',
                          {
                            hour: '2-digit',
                            minute: '2-digit',
                          }
                        );
                        const team1 =
                          match.team1.shortName || match.team1.teamName || 'TBD';
                        const team2 =
                          match.team2.shortName || match.team2.teamName || 'TBD';
                        const leagueCfg = getLeagueConfigForMatch(match);
                        const leagueShort =
                          leagueCfg?.shortLabel ||
                          (match.leagueShortcut || '').toUpperCase();
                        const leagueFull = leagueCfg?.label || match.leagueName;
                        const score = getMatchScore(match);
                        const live = isMatchLive(match);
                        const isFav =
                          favoriteTeamIds.includes(match.team1.teamId) ||
                          favoriteTeamIds.includes(match.team2.teamId);

                        const metaParts = [
                          leagueFull,
                          match.group?.groupName,
                          match.location?.locationStadium,
                        ].filter(Boolean);

                        return (
                          <button
                            key={match.matchID}
                            type="button"
                            onClick={() => setSelectedMatch(match)}
                            className="w-full text-left px-4 sm:px-5 py-3.5 min-h-[64px] flex items-center gap-3.5 sm:gap-5 hover:bg-neutral-50 dark:hover:bg-neutral-800/60 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-pitch-500"
                          >
                            <div className="w-16 sm:w-20 shrink-0">
                              <div className="font-mono tabular-nums text-base font-semibold text-neutral-900 dark:text-neutral-100">
                                {kickoff}
                              </div>
                              {(live || match.matchIsFinished || score) && (
                                <div className="mt-0.5 font-mono tabular-nums text-xs text-pitch-600 dark:text-pitch-400">
                                  {score
                                    ? `${score.t1}:${score.t2}${live ? ' · Live' : ''}`
                                    : live
                                    ? 'Läuft'
                                    : 'Beendet'}
                                </div>
                              )}
                            </div>

                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="text-[15px] sm:text-base font-medium text-neutral-900 dark:text-neutral-100 truncate">
                                  {team1} – {team2}
                                </span>
                                {isFav && (
                                  <Star
                                    className="w-3.5 h-3.5 shrink-0 text-pitch-500 fill-current"
                                    aria-label="Favorit"
                                  />
                                )}
                              </div>
                              <div className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400 truncate">
                                {metaParts.join(' · ')}
                              </div>
                            </div>

                            <div className="shrink-0 flex items-center gap-2 text-neutral-400 dark:text-neutral-500">
                              <span className="font-mono text-xs font-medium">
                                {leagueShort}
                              </span>
                              <ChevronRight className="w-4 h-4" />
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </section>
                ))}
              </div>
            )}
          </main>
        </div>
      </div>

      {/* Mobile Bottom Sheet for Zeitraum, Darstellung & Daten */}
      {mobileFilterOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end bg-black/65 backdrop-blur-sm md:hidden"
          onClick={() => setMobileFilterOpen(false)}
        >
          <div
            className="w-full rounded-t-3xl bg-white dark:bg-neutral-900 border-t border-neutral-200 dark:border-neutral-800 p-6 space-y-6 pb-safe"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="mobile-filter-title"
          >
            <div className="w-10 h-1 bg-neutral-300 dark:bg-neutral-700 rounded-full mx-auto -mt-2" />

            <div className="flex items-center justify-between">
              <h2
                id="mobile-filter-title"
                className="font-display text-lg font-bold text-neutral-900 dark:text-neutral-100"
              >
                Zeitraum &amp; Optionen
              </h2>
              <button
                type="button"
                onClick={() => setMobileFilterOpen(false)}
                aria-label="Schließen"
                className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center text-neutral-500 dark:text-neutral-400"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
                Vorschau-Zeitraum
              </p>
              <div className="grid grid-cols-3 gap-2 p-1 rounded-xl bg-neutral-100 dark:bg-neutral-800">
                {([7, 14, 30] as TimeWindowDays[]).map((days) => (
                  <button
                    key={days}
                    type="button"
                    onClick={() => setTimeWindow(days)}
                    className={`min-h-[44px] rounded-lg text-sm font-medium tabular-nums transition-colors ${
                      timeWindow === days
                        ? 'bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 shadow-xs'
                        : 'text-neutral-600 dark:text-neutral-400'
                    }`}
                  >
                    {days} Tage
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-neutral-700 dark:text-neutral-300">
                Darstellung
              </span>
              <div className="flex items-center gap-1 p-1 rounded-xl bg-neutral-100 dark:bg-neutral-800">
                <button
                  type="button"
                  onClick={() => setTheme('light')}
                  className={`min-h-[40px] px-3.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 ${
                    theme === 'light'
                      ? 'bg-white text-neutral-900 shadow-xs'
                      : 'text-neutral-500 dark:text-neutral-400'
                  }`}
                >
                  <Sun className="w-4 h-4" />
                  <span>Hell</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTheme('dark')}
                  className={`min-h-[40px] px-3.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 ${
                    theme === 'dark'
                      ? 'bg-neutral-900 text-neutral-100 shadow-xs'
                      : 'text-neutral-500 dark:text-neutral-400'
                  }`}
                >
                  <Moon className="w-4 h-4" />
                  <span>Dunkel</span>
                </button>
              </div>
            </div>

            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  void loadMatches(true);
                  setMobileFilterOpen(false);
                }}
                className="flex-1 min-h-[44px] rounded-xl border border-neutral-200 dark:border-neutral-700 text-sm font-medium inline-flex items-center justify-center gap-2"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Daten neu laden</span>
              </button>
              <button
                type="button"
                onClick={() => setMobileFilterOpen(false)}
                className="flex-1 min-h-[44px] rounded-xl bg-pitch-600 text-white text-sm font-semibold"
              >
                Fertig
              </button>
            </div>
          </div>
        </div>
      )}

      <MatchDetailSheet
        match={selectedMatch}
        leagueConfig={selectedMatch ? getLeagueConfigForMatch(selectedMatch) : undefined}
        leagueLabel={
          selectedMatch
            ? getLeagueConfigForMatch(selectedMatch)?.label || selectedMatch.leagueName
            : ''
        }
        favoriteTeamIds={favoriteTeamIds}
        onToggleFavoriteTeam={toggleFavoriteTeam}
        onClose={() => setSelectedMatch(null)}
      />

      <OfflineIndicator />
    </div>
  );
}
