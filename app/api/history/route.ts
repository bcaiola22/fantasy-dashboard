type Side = { teamId?: number; totalPoints?: number };

type Matchup = {
  matchupPeriodId?: number;
  winner?: string;
  playoffTierType?: string;
  home?: Side;
  away?: Side;
};

type Team = {
  id: number;
  name?: string;
  location?: string;
  nickname?: string;
  primaryOwner?: string;
  owners?: string[];
};

type Member = {
  id: string;
  firstName?: string;
  lastName?: string;
  displayName?: string;
};

const CURRENT_YEAR = 2026;
const PAST_YEARS = [2025, 2024, 2023, 2022, 2021, 2020, 2019];

export async function GET(request: Request) {
  const leagueId = process.env.ESPN_LEAGUE_ID;
  const espnS2 = process.env.ESPN_S2;
  const swid = process.env.ESPN_SWID;

  if (!leagueId || !espnS2 || !swid) {
    return Response.json({ error: "ESPN configuration missing" }, { status: 500 });
  }

  const headers = {
    Cookie: `espn_s2=${espnS2}; SWID=${swid}`,
    Accept: "application/json",
  };
  const base = "https://lm-api-reads.fantasy.espn.com/apis/v3/games/ffl/seasons";

  // Use ?week= if given, otherwise ESPN's current week.
  const { searchParams } = new URL(request.url);
  let week = Number(searchParams.get("week"));

  if (!Number.isInteger(week) || week < 1 || week > 18) {
    try {
      const res = await fetch(
        `${base}/${CURRENT_YEAR}/segments/0/leagues/${leagueId}?view=mSettings`,
        { headers, cache: "no-store" }
      );
      const d = await res.json();
      week = Number(d.status?.currentMatchupPeriod ?? d.scoringPeriodId ?? 1);
    } catch {
      week = 1;
    }
  }

  const seasons = await Promise.all(
    PAST_YEARS.map(async (year) => {
      try {
        const res = await fetch(
          `${base}/${year}/segments/0/leagues/${leagueId}?view=mMatchupScore&view=mTeam`,
          { headers, cache: "no-store" }
        );
        if (!res.ok) return null;

        const data = await res.json();
        const teams: Team[] = Array.isArray(data.teams) ? data.teams : [];
        const members: Member[] = Array.isArray(data.members) ? data.members : [];
        const schedule: Matchup[] = Array.isArray(data.schedule) ? data.schedule : [];

        const teamName = (id: number) => {
          const t = teams.find((x) => x.id === id);
          return t?.name || [t?.location, t?.nickname].filter(Boolean).join(" ") || `Team ${id}`;
        };

        const managerName = (id: number) => {
          const t = teams.find((x) => x.id === id);
          const ownerId = t?.primaryOwner ?? t?.owners?.[0];
          const m = members.find((x) => x.id === ownerId);
          return [m?.firstName, m?.lastName].filter(Boolean).join(" ") || m?.displayName || "";
        };

        // Regular season + real playoffs only (no consolation).
        const games = schedule.filter(
          (m) =>
            m.matchupPeriodId === week &&
            (m.winner === "HOME" || m.winner === "AWAY" || m.winner === "TIE") &&
            typeof m.home?.totalPoints === "number" &&
            typeof m.away?.totalPoints === "number" &&
            m.home?.teamId !== undefined &&
            m.away?.teamId !== undefined &&
            (!m.playoffTierType ||
              m.playoffTierType === "NONE" ||
              m.playoffTierType === "WINNERS_BRACKET")
        );

        const bracket = schedule.filter((m) => m.playoffTierType === "WINNERS_BRACKET");
        const finalPeriod = Math.max(0, ...bracket.map((m) => m.matchupPeriodId ?? 0));

        const phase =
          games.length === 0
            ? "No Games"
            : week === finalPeriod
            ? "Championship Week"
            : games.some((m) => m.playoffTierType === "WINNERS_BRACKET")
            ? "Playoffs"
            : "Regular Season";

        const sides = games.flatMap((m) => [
          { team: teamName(m.home!.teamId!), manager: managerName(m.home!.teamId!), points: m.home!.totalPoints! },
          { team: teamName(m.away!.teamId!), manager: managerName(m.away!.teamId!), points: m.away!.totalPoints! },
        ]);

        const results = games
          .map((m) => {
            const h = m.home!.totalPoints!;
            const a = m.away!.totalPoints!;
            const homeWon = h > a;
            return {
              winner: teamName(homeWon ? m.home!.teamId! : m.away!.teamId!),
              loser: teamName(homeWon ? m.away!.teamId! : m.home!.teamId!),
              margin: Math.abs(h - a),
              score: `${Math.max(h, a).toFixed(2)} – ${Math.min(h, a).toFixed(2)}`,
              playoff: m.playoffTierType === "WINNERS_BRACKET",
            };
          })
          .filter((g) => g.margin > 0);

        // Champion = the winners-bracket game in the final week.
        const titleGames =
          phase === "Championship Week" ? results.filter((g) => g.playoff) : [];

        return {
          year,
          phase,
          topScore: [...sides].sort((a, b) => b.points - a.points)[0] ?? null,
          lowScore: [...sides].sort((a, b) => a.points - b.points)[0] ?? null,
          blowout: [...results].sort((a, b) => b.margin - a.margin)[0] ?? null,
          closest: [...results].sort((a, b) => a.margin - b.margin)[0] ?? null,
          champion: titleGames.length === 1 ? titleGames[0] : null,
        };
      } catch {
        return null;
      }
    })
  );

  return Response.json(
    { week, seasons: seasons.filter(Boolean) },
    { headers: { "Cache-Control": "private, no-store" } }
  );
}