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
        { name: 'KeSPA Cup 2026', start: '2026-07-19', end: '2026-07-30' } // Corrected July end date
    ],
    LPL: [
        { name: 'LPL 2026 Split 3', start: '2026-07-21', end: '2026-08-15' },
        { name: 'LPL 2026 Grand Finals', start: '2026-08-27', end: '2026-09-14' },
        { name: 'LPL 2026 Regional Finals', start: '2026-09-15', end: '2026-09-20' }
    ],
    LCS: [
        { name: 'LCS 2026 Summer', start: '2026-07-23', end: '2026-09-18' },
        { name: 'LCS 2026 Summer Playoffs', start: '2026-09-12', end: '2026-10-06' }
    ],
    LEC: [
        { name: 'LEC 2026 Summer', start: '2026-07-23', end: '2026-09-08' },
        { name: 'LEC 2026 Summer Playoffs', start: '2026-09-08', end: '2026-10-08' },
        { name: 'LEC 2027 Winter', start: '2027-01-14', end: '2027-03-14' }
    ],
    CBLOL: [
        { name: 'CBLOL 2026 Split 2', start: '2026-07-25', end: '2026-09-15' },
        { name: 'CBLOL 2026 Split 2 Playoffs', start: '2026-09-04', end: '2026-11-01' }
    ],
    LCP: [
        { name: 'LCP 2026 Split 3', start: '2026-07-24', end: '2026-09-15' }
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

export function getActiveTournaments(): string[] {
    const now = new Date();
    const activeList: string[] = [];

    for (const region of Object.values(TOURNAMENT_SCHEDULE)) {
        for (const phase of region) {
            const startDate = new Date(phase.start);
            const endDate = new Date(phase.end);
            if (now >= startDate && now <= endDate) {
                activeList.push(phase.name);
            }
        }
    }
    return activeList;
}