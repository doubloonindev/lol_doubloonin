// src/lib/server/tournaments.ts

export interface TournamentPhase {
    name: string;
    start: string;
    end: string;
}

export const TOURNAMENT_SCHEDULE: Record<string, TournamentPhase[]> = {
    LCK: [
        { name: 'LCK 2026 Rounds 3-4', start: '2026-07-28', end: '2026-08-25' },
        { name: 'LCK 2026 Season Play-In', start: '2026-08-26', end: '2026-08-28' },
        { name: 'LCK 2026 Season Playoffs', start: '2026-08-29', end: '2026-09-30' },
        { name: 'KeSPA Cup 2026', start: '2026-07-19', end: '2026-07-30' },
        { name: 'LCK Cup 2027', start: '2027-01-01', end: '2027-03-31' } // Jan – Mar (exact dates TBA)
    ],
    LPL: [
        { name: 'LPL 2026 Split 3', start: '2026-07-21', end: '2026-08-15' },
        { name: 'LPL 2026 Grand Finals', start: '2026-08-27', end: '2026-09-14' },
        { name: 'LPL 2026 Regional Finals', start: '2026-09-15', end: '2026-09-20' },
        { name: 'LPL 2027 League Cup', start: '2027-01-01', end: '2027-03-31' } // Jan – TBA
    ],
    LCS: [
        { name: 'LCS 2026 Summer', start: '2026-07-23', end: '2026-09-18' },
        { name: 'LCS 2026 Summer Playoffs', start: '2026-09-12', end: '2026-10-06' },
        { name: 'LCS 2027 Lock-In', start: '2027-01-23', end: '2027-03-14' }
    ],
    LEC: [
        { name: 'LEC 2026 Summer', start: '2026-07-23', end: '2026-09-08' },
        { name: 'LEC 2026 Summer Playoffs', start: '2026-09-08', end: '2026-10-08' },
        { name: 'LEC 2027 Winter', start: '2027-01-15', end: '2027-03-14' },
        { name: 'LEC 2027 Winter Playoffs', start: '2027-02-27', end: '2027-03-14' }
    ],
    CBLOL: [
        { name: 'CBLOL 2026 Split 2', start: '2026-07-25', end: '2026-09-15' },
        { name: 'CBLOL 2026 Split 2 Playoffs', start: '2026-09-04', end: '2026-11-01' },
        { name: 'CBLOL Cup 2027', start: '2027-01-23', end: '2027-03-14' }
    ],
    LCP: [
        { name: 'LCP 2026 Split 3', start: '2026-07-24', end: '2026-09-15' },
        { name: 'LCP 2027 Split 1 Play-In', start: '2027-02-19', end: '2027-03-04' },
        { name: 'LCP 2027 Split 1 Playoffs', start: '2027-03-05', end: '2027-03-14' }
    ],
    INTERNATIONAL: [
        { name: 'Esports World Cup 2026', start: '2026-07-14', end: '2026-08-15' },
        { name: 'Worlds 2026', start: '2026-10-14', end: '2026-10-23' },
        { name: 'Worlds 2026 Main Event', start: '2026-10-22', end: '2026-11-20' },
        { name: 'Worlds 2026 Play-In', start: '2026-10-14', end: '2026-11-01' },
        { name: 'Esports Nations Cup 2026', start: '2026-11-21', end: '2026-12-21' },
        { name: 'Asian Games 2026', start: '2026-09-28', end: '2026-10-28' },
        { name: 'Demacia Cup Global Invitational 2026', start: '2026-09-28', end: '2026-10-28' },
        { name: 'Red Bull League of Its Own 2026', start: '2026-12-04', end: '2026-12-28' }
    ]
};

const BUFFER_DAYS = 3;
const BUFFER_MS = BUFFER_DAYS * 24 * 60 * 60 * 1000;

export function getActiveTournaments(): string[] {
    const nowMs = Date.now();
    const activeList: string[] = [];

    for (const region of Object.values(TOURNAMENT_SCHEDULE)) {
        for (const phase of region) {
            const startMs = new Date(phase.start).getTime() - BUFFER_MS;
            const endMs = new Date(phase.end).getTime() + BUFFER_MS;

            if (nowMs >= startMs && nowMs <= endMs) {
                activeList.push(phase.name);
            }
        }
    }
    return activeList;
}