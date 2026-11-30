import React, { useEffect, useState } from 'react';
import { CalendarPlus, MapPin, Star, X } from 'lucide-react';
import {
  exportMatchToICS,
  fetchLeagueTable,
  getMatchScore,
  isMatchLive,
} from '../services/openLigaApi';
import type { LeagueConfig, OpenLigaMatch, OpenLigaTableRow } from '../types/match';

interface MatchDetailSheetProps {
  match: OpenLigaMatch | null;
  leagueConfig: LeagueConfig | undefined;
  leagueLabel: string;
  favoriteTeamIds: number[];
  onToggleFavoriteTeam: (teamId: number) => void;
  onClose: () => void;
}

type DetailTab = 'details' | 'table';

export const MatchDetailSheet: React.FC<MatchDetailSheetProps> = ({
  match,
  leagueConfig,
  leagueLabel,
  favoriteTeamIds,
  onToggleFavoriteTeam,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<DetailTab>('details');
  const [tableRows, setTableRows] = useState<OpenLigaTableRow[]>([]);
  const [tableLoading, setTableLoading] = useState(false);
  const [tableError, setTableError] = useState(false);

  // Reset tab when switching matches
  useEffect(() => {
    setActiveTab('details');
    setTableRows([]);
    setTableError(false);
  }, [match?.matchID]);

  // Close on Escape
  useEffect(() => {
    if (!match) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [match, onClose]);

  // Load league table when Tabelle tab is opened
  useEffect(() => {
    if (!match || activeTab !== 'table') return;
    if (leagueConfig && !leagueConfig.hasTable) {
      setTableRows([]);
      setTableLoading(false);
      return;
    }

    let cancelled = false;
    setTableLoading(true);
    setTableError(false);

    fetchLeagueTable(leagueConfig, match.leagueShortcut)
      .then((rows) => {
        if (cancelled) return;
        setTableRows(rows);
      })
      .catch(() => {
        if (cancelled) return;
        setTableError(true);
      })
      .finally(() => {
        if (!cancelled) setTableLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [match, activeTab, leagueConfig]);

  if (!match) return null;

  const kickoffDate = new Date(match.matchDateTimeUTC);
  const dateLabel = kickoffDate.toLocaleDateString('de-DE', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
  const timeLabel = kickoffDate.toLocaleTimeString('de-DE', {
    hour: '2-digit',
    minute: '2-digit',
  });

  const score = getMatchScore(match);
  const live = isMatchLive(match);
  const isHomeFav = favoriteTeamIds.includes(match.team1.teamId);
  const isAwayFav = favoriteTeamIds.includes(match.team2.teamId);

  const venue = [match.location?.locationStadium, match.location?.locationCity]
    .filter(Boolean)
    .join(', ');

  const supportsTable = leagueConfig ? leagueConfig.hasTable : true;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/65 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 p-5 sm:p-6 shadow-2xl pb-safe max-h-[88vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="match-detail-heading"
      >
        <div className="w-10 h-1 bg-neutral-300 dark:bg-neutral-700 rounded-full mx-auto mb-3 sm:hidden shrink-0" />

        <div className="flex items-start justify-between gap-4 shrink-0">
          <div className="text-xs text-neutral-500 dark:text-neutral-400">
            <span>{leagueLabel}</span>
            {match.group?.groupName && (
              <>
                <span aria-hidden="true"> · </span>
                <span>{match.group.groupName}</span>
              </>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Details schließen"
            className="min-h-[44px] min-w-[44px] -mt-2 -mr-2 flex items-center justify-center rounded-lg text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <h2
          id="match-detail-heading"
          className="mt-1 font-display text-lg sm:text-xl font-bold text-neutral-900 dark:text-neutral-100 leading-snug text-balance shrink-0"
        >
          {match.team1.teamName} – {match.team2.teamName}
        </h2>

        {/* Tab Switch: Spieldetails | Tabelle */}
        <div
          role="tablist"
          aria-label="Spielansicht"
          className="mt-4 grid grid-cols-2 gap-1 p-1 rounded-xl bg-neutral-100 dark:bg-neutral-800/90 shrink-0"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'details'}
            onClick={() => setActiveTab('details')}
            className={`min-h-[40px] rounded-lg text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
              activeTab === 'details'
                ? 'bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 shadow-xs'
                : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-200'
            }`}
          >
            Spieldetails
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'table'}
            onClick={() => setActiveTab('table')}
            className={`min-h-[40px] rounded-lg text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
              activeTab === 'table'
                ? 'bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 shadow-xs'
                : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-200'
            }`}
          >
            Tabelle
          </button>
        </div>

        {activeTab === 'details' ? (
          <div className="mt-4 overflow-y-auto">
            <div className="flex items-baseline gap-3 border-y border-neutral-100 dark:border-neutral-800 py-4">
              <span className="font-mono tabular-nums text-2xl font-bold text-neutral-900 dark:text-neutral-100">
                {timeLabel} Uhr
              </span>
              <span className="text-sm text-neutral-600 dark:text-neutral-400">
                {dateLabel}
              </span>
            </div>

            {(score || live || match.matchIsFinished) && (
              <div className="mt-4 flex items-center justify-between text-sm">
                <span className="text-neutral-500 dark:text-neutral-400">
                  {live ? 'Aktueller Spielstand' : 'Endstand'}
                </span>
                <span className="font-mono tabular-nums font-bold text-base text-pitch-600 dark:text-pitch-400">
                  {score ? `${score.t1} : ${score.t2}` : 'Läuft'}
                </span>
              </div>
            )}

            {venue && (
              <div className="mt-3 flex items-center gap-2 text-sm text-neutral-600 dark:text-neutral-300">
                <MapPin className="w-4 h-4 shrink-0 text-neutral-400" />
                <span>{venue}</span>
              </div>
            )}

            <div className="mt-6 space-y-2.5">
              <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
                Vereine als Favorit merken
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => onToggleFavoriteTeam(match.team1.teamId)}
                  className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                    isHomeFav
                      ? 'border-pitch-500 bg-pitch-500/12 text-pitch-700 dark:text-pitch-300'
                      : 'border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800'
                  }`}
                >
                  <Star className={`w-3.5 h-3.5 shrink-0 ${isHomeFav ? 'fill-current' : ''}`} />
                  <span className="truncate">{match.team1.shortName || match.team1.teamName}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onToggleFavoriteTeam(match.team2.teamId)}
                  className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                    isAwayFav
                      ? 'border-pitch-500 bg-pitch-500/12 text-pitch-700 dark:text-pitch-300'
                      : 'border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800'
                  }`}
                >
                  <Star className={`w-3.5 h-3.5 shrink-0 ${isAwayFav ? 'fill-current' : ''}`} />
                  <span className="truncate">{match.team2.shortName || match.team2.teamName}</span>
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={() => exportMatchToICS(match, leagueLabel)}
              className="mt-5 w-full min-h-[44px] rounded-xl bg-neutral-900 dark:bg-pitch-600 text-white text-sm font-semibold flex items-center justify-center gap-2 hover:opacity-90 active:scale-[0.99] transition-all cursor-pointer"
            >
              <CalendarPlus className="w-4 h-4 shrink-0" />
              <span>In Kalender speichern (.ics)</span>
            </button>
          </div>
        ) : (
          <div className="mt-4 flex-1 min-h-0 overflow-y-auto [scrollbar-gutter:stable] pr-3">
            {!supportsTable ? (
              <div className="py-8 text-center text-sm text-neutral-500 dark:text-neutral-400">
                Für diesen K.-o.-Wettbewerb gibt es keine Ligatabelle.
              </div>
            ) : tableLoading ? (
              <div className="space-y-2 py-2" aria-busy="true">
                {[0, 1, 2, 3, 4, 5].map((i) => (
                  <div
                    key={i}
                    className="h-9 rounded-lg bg-neutral-100 dark:bg-neutral-800 animate-pulse"
                  />
                ))}
              </div>
            ) : tableError || tableRows.length === 0 ? (
              <div className="py-8 text-center text-sm text-neutral-500 dark:text-neutral-400">
                Aktuell liegt für diesen Wettbewerb keine Tabelle bei OpenLigaDB vor.
              </div>
            ) : (
              <table className="w-full text-left border-collapse text-xs sm:text-sm">
                <thead className="sticky top-0 bg-white dark:bg-neutral-900 border-b border-neutral-200 dark:border-neutral-800 text-neutral-500 dark:text-neutral-400">
                  <tr>
                    <th className="py-2 pr-2 font-medium w-8 text-right">#</th>
                    <th className="py-2 px-2 font-medium">Verein</th>
                    <th className="py-2 px-2 font-medium text-right tabular-nums">Sp</th>
                    <th className="hidden sm:table-cell py-2 px-2 font-medium text-right tabular-nums">
                      Tore
                    </th>
                    <th className="py-2 px-2 font-medium text-right tabular-nums">Diff</th>
                    <th className="py-2 pl-2 pr-2 font-medium text-right tabular-nums">Pkt</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800/80">
                  {tableRows.map((row, idx) => {
                    const rowId = row.teamInfoId || row.teamId;
                    const isPlaying =
                      rowId === match.team1.teamId || rowId === match.team2.teamId;
                    const diffFormatted =
                      row.goalDiff > 0 ? `+${row.goalDiff}` : `${row.goalDiff}`;

                    return (
                      <tr
                        key={rowId || idx}
                        className={
                          isPlaying
                            ? 'bg-pitch-500/12 text-pitch-800 dark:text-pitch-300 font-semibold'
                            : 'text-neutral-800 dark:text-neutral-200'
                        }
                      >
                        <td className="py-2.5 pr-2 font-mono tabular-nums text-right text-neutral-500 dark:text-neutral-400">
                          {idx + 1}
                        </td>
                        <td className="py-2.5 px-2 max-w-[140px] sm:max-w-[200px] truncate">
                          {row.shortName || row.teamName}
                        </td>
                        <td className="py-2.5 px-2 font-mono tabular-nums text-right">
                          {row.matches}
                        </td>
                        <td className="hidden sm:table-cell py-2.5 px-2 font-mono tabular-nums text-right text-neutral-500 dark:text-neutral-400">
                          {row.goals}:{row.opponentGoals}
                        </td>
                        <td className="py-2.5 px-2 font-mono tabular-nums text-right">
                          {diffFormatted}
                        </td>
                        <td className="py-2.5 pl-2 pr-2 font-mono tabular-nums text-right font-bold">
                          {row.points}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
