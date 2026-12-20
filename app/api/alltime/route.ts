type Member = {
  id: string;
  displayName?: string;
  firstName?: string;
  lastName?: string;
};

type Team = {
  id: number;
  name?: string;
  location?: string;
  nickname?: string;
  primaryOwner?: string;
    playoffSeed?: number;
  owners?: string[];
  record?: {
    overall?: {
      wins?: number;
      losses?: number;
      ties?: number;
      pointsFor?: number;
            pointsAgainst?: number;
    };
  };
};

type Side = { teamId?: number; totalPoints?: number };

type Matchup = {
  matchupPeriodId?: number;
  winner?: string;
  playoffTierType?: string;
  home?: Side;
  away?: Side;
};

type ManagerStats = {
  ownerId: string;
  manager: string;
  latestTeam: string;
  seasons: number;
  wins: number;
  losses: number;
  ties: number;
  pointsFor: number;
  titles: number;
  finals: number;
  championYears: number[];
    playoffYears: number[];
  playoffWins: number;
  playoffLosses: number;
  playoffPoints: number;
    history: {
    year: number;
    team: string;
    wins: number;
    losses: number;
    ties: number;
    pointsFor: number;
    seed: number | null;
    result: string;
  }[];
};

const YEARS = [2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026];

const isDone = (m: Matchup) =>
  (m.winner === "HOME" || m.winner === "AWAY" || m.winner === "TIE") &&
  typeof m.home?.totalPoints === "number" &&
  typeof m.away?.totalPoints === "number" &&
  m.home?.teamId !== undefined &&
  m.away?.teamId !== undefined;

// Same championship logic as the Records page.
function findFinal(schedule: Matchup[]) {
  const bracket = schedule.filter(
    (m) => m.playoffTierType === "WINNERS_BRACKET"
  );
  if (bracket.length === 0) return null;

  const finalPeriod = Math.max(...bracket.map((m) => m.matchupPeriodId ?? 0));
  const finals = bracket.filter((m) => m.matchupPeriodId === finalPeriod);

  const winnerId = (m: Matchup) =>
    m.winner === "HOME" ? m.home?.teamId : m.winner === "AWAY" ? m.away?.teamId : undefined;

  const semiWinners = new Set(
    bracket
      .filter((m) => m.matchupPeriodId === finalPeriod - 1)
      .map(winnerId)
      .filter((id) => id !== undefined)
  );

  const game =
    finals.length === 1
      ? finals[0]
      : finals.find((m) => {
          const homeId = m.home?.teamId;
          const awayId = m.away?.teamId;
          return (
            homeId !== undefined &&
            awayId !== undefined &&
            semiWinners.has(homeId) &&
            semiWinners.has(awayId)
          );
        });

  if (!game || (game.winner !== "HOME" && game.winner !== "AWAY")) return null;

  const homeWon = game.winner === "HOME";
  const w = homeWon ? game.home! : game.away!;
  const l = homeWon ? game.away! : game.home!;

  return {
    winnerId: w.teamId!,
    loserId: l.teamId!,
    winnerPoints: w.totalPoints ?? 0,
    loserPoints: l.totalPoints ?? 0,
  };
}

export async function GET() {
  const leagueId = process.env.ESPN_LEAGUE_ID;
  const espnS2 = process.env.ESPN_S2;
  const swid = process.env.ESPN_SWID;

  if (!leagueId || !espnS2 || !swid) {
    return Response.json({ error: "ESPN configuration missing" }, { status: 500 });
  }

  // Load all seasons at the same time.
  const seasons = await Promise.all(
    YEARS.map(async (year) => {
      try {
        const url = `https://lm-api-reads.fantasy.espn.com/apis/v3/games/ffl/seasons/${year}/segments/0/leagues/${leagueId}?view=mMatchupScore&view=mTeam`;

        const res = await fetch(url, {
          headers: {
            Cookie: `espn_s2=${espnS2}; SWID=${swid}`,
            Accept: "application/json",
          },
          cache: "no-store",
        });

        if (!res.ok) return null;
        return { year, data: await res.json() };
      } catch {
        return null;
      }
    })
  );

  const managers = new Map<string, ManagerStats>();
    type H2H = {
    ownerId: string;
    opponentId: string;
    wins: number;
    losses: number;
    ties: number;
    playoffWins: number;
    playoffLosses: number;
    pointsFor: number;
    pointsAgainst: number;
    lastMeeting: { year: number; week: number; score: string; result: string; playoff: boolean } | null;
  };

  const h2h = new Map<string, H2H>();

    type GameRow = {
    year: number;
    week: number;
    team: string;
    opponent: string;
    score: string;
    points: number;
  };
  const lossScores: GameRow[] = [];
  const winScores: GameRow[] = [];
  const unluckySeasons: {
    year: number;
    team: string;
    manager: string;
    pointsAgainst: number;
    perGame: number;
    wins: number;
    losses: number;
  }[] = [];
  const gameLog = new Map<string, { year: number; week: number; result: string }[]>();

    const playoffScores: {
    year: number;
    week: number;
    team: string;
    manager: string;
    points: number;
  }[] = [];

  const addH2H = (
    ownerId: string,
    opponentId: string,
    myPts: number,
    oppPts: number,
    playoff: boolean,
    year: number,
    week: number
  ) => {
    const key = `${ownerId}|${opponentId}`;
    const r = h2h.get(key) ?? {
      ownerId,
      opponentId,
      wins: 0,
      losses: 0,
      ties: 0,
      playoffWins: 0,
      playoffLosses: 0,
      pointsFor: 0,
      pointsAgainst: 0,
      lastMeeting: null,
    };

    const result = myPts > oppPts ? "W" : myPts < oppPts ? "L" : "T";

    if (playoff) {
      if (result === "W") r.playoffWins += 1;
      if (result === "L") r.playoffLosses += 1;
    } else {
      if (result === "W") r.wins += 1;
      if (result === "L") r.losses += 1;
      if (result === "T") r.ties += 1;
    }

    r.pointsFor += myPts;
    r.pointsAgainst += oppPts;

    // Seasons load oldest → newest, so the latest game wins.
    if (
      !r.lastMeeting ||
      year > r.lastMeeting.year ||
      (year === r.lastMeeting.year && week >= r.lastMeeting.week)
    ) {
      r.lastMeeting = {
        year,
        week,
        score: `${myPts.toFixed(2)} – ${oppPts.toFixed(2)}`,
        result,
        playoff,
      };
    }

    h2h.set(key, r);
  };
  const champions: {
    year: number;
    team: string;
    manager: string;
    runnerUp: string;
    score: string;
  }[] = [];
  const scores: { year: number; week: number; team: string; manager: string; points: number }[] = [];
  const margins: {
    year: number;
    week: number;
    winner: string;
    loser: string;
    margin: number;
    score: string;
  }[] = [];

  for (const season of seasons) {
    if (!season) continue;

    const { year, data } = season;
    const teams: Team[] = Array.isArray(data.teams) ? data.teams : [];
    const members: Member[] = Array.isArray(data.members) ? data.members : [];
    const schedule: Matchup[] = Array.isArray(data.schedule) ? data.schedule : [];

    const teamName = (id: number) => {
      const t = teams.find((x) => x.id === id);
      return (
        t?.name ||
        [t?.location, t?.nickname].filter(Boolean).join(" ") ||
        `Team ${id}`
      );
    };

    const ownerIdOf = (id: number) => {
      const t = teams.find((x) => x.id === id);
      return t?.primaryOwner ?? t?.owners?.[0] ?? `${year}-team-${id}`;
    };

    const managerName = (ownerId: string) => {
      const m = members.find((x) => x.id === ownerId);
      const full = [m?.firstName, m?.lastName].filter(Boolean).join(" ");
      return full || m?.displayName || "Unknown Manager";
    };

    // Add each team's regular-season record to its manager.
    for (const t of teams) {
      const ownerId = ownerIdOf(t.id);
      const r = t.record?.overall;
      const seasonGames = (r?.wins ?? 0) + (r?.losses ?? 0) + (r?.ties ?? 0);
      if (seasonGames > 0) {
        unluckySeasons.push({
          year,
          team: teamName(t.id),
          manager: managerName(ownerId),
          pointsAgainst: r?.pointsAgainst ?? 0,
          perGame: (r?.pointsAgainst ?? 0) / seasonGames,
          wins: r?.wins ?? 0,
          losses: r?.losses ?? 0,
        });
      }
      const stats = managers.get(ownerId) ?? {
        ownerId,
        manager: managerName(ownerId),
        latestTeam: teamName(t.id),
        seasons: 0,
        wins: 0,
        losses: 0,
        ties: 0,
        pointsFor: 0,
        titles: 0,
        finals: 0,
        championYears: [],
        playoffYears: [],
        playoffWins: 0,
        playoffLosses: 0,
        playoffPoints: 0,
        history: [],
      };

      stats.seasons += 1;
      stats.wins += r?.wins ?? 0;
      stats.losses += r?.losses ?? 0;
      stats.ties += r?.ties ?? 0;
      stats.pointsFor += r?.pointsFor ?? 0;
            stats.history.push({
        year,
        team: teamName(t.id),
        wins: r?.wins ?? 0,
        losses: r?.losses ?? 0,
        ties: r?.ties ?? 0,
        pointsFor: r?.pointsFor ?? 0,
        seed: t.playoffSeed ?? null,
        result: "Missed Playoffs",
      });
      stats.manager = managerName(ownerId);

      managers.set(ownerId, stats);
    }

    // Regular-season games for all-time records.
    const regular = schedule.filter(
      (m) => isDone(m) && (!m.playoffTierType || m.playoffTierType === "NONE")
    );

        // Head-to-head: regular season + real playoffs (no consolation).
    const h2hGames = schedule.filter(
      (m) =>
        isDone(m) &&
        (!m.playoffTierType ||
          m.playoffTierType === "NONE" ||
          m.playoffTierType === "WINNERS_BRACKET")
    );

    for (const m of h2hGames) {
      const homeOwner = ownerIdOf(m.home!.teamId!);
      const awayOwner = ownerIdOf(m.away!.teamId!);
      const playoff = m.playoffTierType === "WINNERS_BRACKET";
      const week = m.matchupPeriodId ?? 0;
      const hp = m.home!.totalPoints!;
      const ap = m.away!.totalPoints!;

      addH2H(homeOwner, awayOwner, hp, ap, playoff, year, week);
      addH2H(awayOwner, homeOwner, ap, hp, playoff, year, week);
      
      if (playoff) {
        const sides = [
          { ownerId: homeOwner, teamId: m.home!.teamId!, pts: hp, opp: ap },
          { ownerId: awayOwner, teamId: m.away!.teamId!, pts: ap, opp: hp },
        ];

        for (const s of sides) {
          const stats = managers.get(s.ownerId);
          if (!stats) continue;

          if (!stats.playoffYears.includes(year)) stats.playoffYears.push(year);
                    const season = stats.history.find((h) => h.year === year);
          if (season && season.result === "Missed Playoffs") {
            season.result = "Made Playoffs";
          }
          if (s.pts > s.opp) stats.playoffWins += 1;
          else if (s.pts < s.opp) stats.playoffLosses += 1;
          stats.playoffPoints += s.pts;

          playoffScores.push({
            year,
            week,
            team: teamName(s.teamId),
            manager: stats.manager,
            points: s.pts,
          });
        }
      }
    }
        // Seasons still in progress: mark teams in the playoff bracket
    // (scheduled, in progress or on a bye) as "In Playoffs".
    for (const m of schedule) {
      if (m.playoffTierType !== "WINNERS_BRACKET") continue;
      if (isDone(m)) continue;

      for (const side of [m.home, m.away]) {
        if (!side?.teamId) continue;
        const stats = managers.get(ownerIdOf(side.teamId));
        const season = stats?.history.find((h) => h.year === year);
        if (season && season.result === "Missed Playoffs") {
          season.result = "In Playoffs";
        }
      }
    }

    for (const m of regular) {
            const pairs: [Side, Side][] = [
        [m.home!, m.away!],
        [m.away!, m.home!],
      ];

      for (const [me, opp] of pairs) {
        const myPts = me.totalPoints!;
        const oppPts = opp.totalPoints!;
        const res = myPts > oppPts ? "W" : myPts < oppPts ? "L" : "T";
        const week = m.matchupPeriodId ?? 0;

        const row = {
          year,
          week,
          team: teamName(me.teamId!),
          opponent: teamName(opp.teamId!),
          score: `${myPts.toFixed(2)} – ${oppPts.toFixed(2)}`,
          points: myPts,
        };

        if (res === "L") lossScores.push(row);
        if (res === "W") winScores.push(row);

        const oid = ownerIdOf(me.teamId!);
        const log = gameLog.get(oid) ?? [];
        log.push({ year, week, result: res });
        gameLog.set(oid, log);
      }

      for (const side of [m.home!, m.away!]) {
        scores.push({
          year,
          week: m.matchupPeriodId ?? 0,
          team: teamName(side.teamId!),
          manager: managerName(ownerIdOf(side.teamId!)),
          points: side.totalPoints!,
        });
      }

      const h = m.home!.totalPoints!;
      const a = m.away!.totalPoints!;
      if (h === a) continue;

      const homeWon = h > a;
      margins.push({
        year,
        week: m.matchupPeriodId ?? 0,
        winner: teamName(homeWon ? m.home!.teamId! : m.away!.teamId!),
        loser: teamName(homeWon ? m.away!.teamId! : m.home!.teamId!),
        margin: Math.abs(h - a),
        score: `${Math.max(h, a).toFixed(2)} – ${Math.min(h, a).toFixed(2)}`,
      });
    }

    // Champion for this season.
    const final = findFinal(schedule);
    if (final) {
      const champOwner = ownerIdOf(final.winnerId);
      const runnerOwner = ownerIdOf(final.loserId);

      const champ = managers.get(champOwner);
      if (champ) {
        champ.titles += 1;
        champ.finals += 1;
        champ.championYears.push(year);
                const champSeason = champ.history.find((h) => h.year === year);
        if (champSeason) champSeason.result = "Champion";
      }

      const runner = managers.get(runnerOwner);
            if (runner) {
        runner.finals += 1;
        const runnerSeason = runner.history.find((h) => h.year === year);
        if (runnerSeason) runnerSeason.result = "Runner-up";
      }

      champions.push({
        year,
        team: teamName(final.winnerId),
        manager: managerName(champOwner),
        runnerUp: teamName(final.loserId),
        score: `${final.winnerPoints.toFixed(2)} – ${final.loserPoints.toFixed(2)}`,
      });
    }
  }
  const longestStreak = (type: "W" | "L") => {
    let best = { length: 0, manager: "", start: "", end: "" };

    for (const [oid, log] of gameLog) {
      const games = [...log].sort((a, b) => a.year - b.year || a.week - b.week);
      let length = 0;
      let startIdx = 0;

      games.forEach((g, i) => {
        if (g.result === type) {
          if (length === 0) startIdx = i;
          length += 1;
          if (length > best.length) {
            best = {
              length,
              manager: managers.get(oid)?.manager ?? "Unknown",
              start: `${games[startIdx].year} Wk ${games[startIdx].week}`,
              end: `${g.year} Wk ${g.week}`,
            };
          }
        } else {
          length = 0;
        }
      });
    }

    return best;
  };

  const standings = [...managers.values()]
    .map((s) => {
      const games = s.wins + s.losses + s.ties;
      return {
        ...s,
                latestTeam:
          [...s.history].sort((a, b) => b.year - a.year)[0]?.team ?? s.latestTeam,
        games,
        winPercentage: games > 0 ? (s.wins + s.ties * 0.5) / games : 0,
        pointsPerGame: games > 0 ? s.pointsFor / games : 0,
                playoffWinPercentage:
          s.playoffWins + s.playoffLosses > 0
            ? s.playoffWins / (s.playoffWins + s.playoffLosses)
            : 0,
      };
    })
    .sort(
      (a, b) =>
        b.titles - a.titles ||
        b.winPercentage - a.winPercentage ||
        b.pointsPerGame - a.pointsPerGame
    );

  return Response.json(
    {
      seasonsLoaded: seasons.filter(Boolean).map((s) => s!.year),
      champions: champions.sort((a, b) => b.year - a.year),
            standings,
      headToHead: [...h2h.values()],
            trashTalk: {
        mostPointsInLoss: [...lossScores].sort((a, b) => b.points - a.points)[0] ?? null,
        fewestPointsInWin: [...winScores].sort((a, b) => a.points - b.points)[0] ?? null,
        unluckiestSeason: [...unluckySeasons].sort((a, b) => b.perGame - a.perGame)[0] ?? null,
        longestWinStreak: longestStreak("W"),
        longestLosingStreak: longestStreak("L"),
      },
            highestPlayoffScore:
        [...playoffScores].sort((a, b) => b.points - a.points)[0] ?? null,
      highestScore: [...scores].sort((a, b) => b.points - a.points)[0] ?? null,
      lowestScore: [...scores].sort((a, b) => a.points - b.points)[0] ?? null,
      biggestBlowout: [...margins].sort((a, b) => b.margin - a.margin)[0] ?? null,
      closestVictory: [...margins].sort((a, b) => a.margin - b.margin)[0] ?? null,
    },
    { headers: { "Cache-Control": "private, no-store" } }
  );
}