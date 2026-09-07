import { json, type RequestEvent } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(env.SUPABASE_URL, env.SUPABASE_KEY);

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

interface TournamentPhase {
    name: string; // The exact name string required by Fandom Cargo
    start: string; // ISO Date String YYYY-MM-DD
    end: string; // ISO Date String YYYY-MM-DD
}

// ✨ THE SOURCE OF TRUTH: Structured schedule with exact Fandom naming conventions.
const TOURNAMENT_SCHEDULE: Record<string, TournamentPhase[]> = {
    LCK: [
        { name: 'LCK 2026 Rounds 3-4', start: '2026-07-28', end: '2026-08-25' },
        { name: 'LCK 2026 Season Play-In', start: '2026-08-26', end: '2026-08-28' },
        { name: 'LCK 2026 Season Playoffs', start: '2026-08-29', end: '2026-09-30' },
        { name: 'KeSPA Cup 2026', start: '2026-07-19', end: '2026-09-30' }
    ],
    LPL: [
        { name: 'LPL 2026 Split 3', start: '2026-07-21', end: '2026-08-15' },
        { name: 'LPL 2026 Grand Finals', start: '2026-08-27', end: '2026-09-14' },
        { name: 'LPL 2026 Regional Finals', start: '2026-09-15', end: '2026-09-20' }
    ],
    LCS: [
        { name: 'LCS 2026 Summer', start: '2026-07-23', end: '2026-09-18' }
    ],
    LEC: [
        { name: 'LEC 2026 Summer', start: '2026-07-23', end: '2026-09-8' }
    ],
    CBLOL: [
        { name: 'CBLOL 2026 Split 2', start: '2026-07-25', end: '2026-09-15' },
        { name: 'CBLOL 2026 Split 2 Playoffs', start: '2026-09-04', end: '2026-11-15' }
    ],
    LCP: [
        { name: 'LCP 2026 Split 3', start: '2026-07-24', end: '2026-09-15' }
    ],
    INTERNATIONAL: [
        { name: 'Esports World Cup 2026', start: '2026-07-14', end: '2026-08-15' },
        { name: 'Worlds 2026', start: '2026-10-15', end: '2026-11-20' },
        { name: 'Worlds 2026 Main Event', start: '2026-10-15', end: '2026-11-20' },
        { name: 'Worlds 2026 Play-In', start: '2026-10-15', end: '2026-11-20' },
        { name: 'Esports Nations Cup 2026', start: '2026-11-21', end: '2026-12-21' }
    ]
};

// Helper function to extract currently alive tournaments based on the system date
function getActiveTournaments(): string[] {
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

function extractCookies(response: Response): string {
    return response.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');
}

async function authenticateFandom(): Promise<string> {
    const username = env.FANDOM_USERNAME as string;
    const password = env.FANDOM_PASSWORD as string;

    if (!username || !password) throw new Error('Missing Fandom credentials in .env');

    console.log('🔐 Requesting Fandom Login Token...');
    const tokenUrl = 'https://lol.fandom.com/api.php?action=query&meta=tokens&type=login&format=json';
    const tokenRes = await fetch(tokenUrl, { method: 'POST' });
    const tokenData = await tokenRes.json();
    const loginToken = tokenData.query.tokens.logintoken;
    let sessionCookies = extractCookies(tokenRes);

    console.log('🔑 Sending Bot Credentials...');
    const loginParams = new URLSearchParams({
        action: 'login',
        lgname: username,
        lgpassword: password,
        lgtoken: loginToken,
        format: 'json'
    });

    const loginRes = await fetch('https://lol.fandom.com/api.php', {
        method: 'POST',
        body: loginParams,
        headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
            'Cookie': sessionCookies
        }
    });

    const loginData = await loginRes.json();
    if (loginData.login?.result !== 'Success') throw new Error('Fandom Login Failed');

    console.log('✅ Successfully authenticated with Fandom API!');
    const authCookies = extractCookies(loginRes);
    return `${sessionCookies}; ${authCookies}`;
}

function parseChampionString(champString: string): string[] {
    if (!champString) return [];
    return champString.split(',').map((c) => c.trim()).filter((c) => c.length > 0);
}

async function fetchTournamentData(tournamentName: string, authCookieString: string) {
    try {
        console.log(`\n📡 Syncing data for ${tournamentName} (last 3 days)...`);

        const threeDaysAgo = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000);
        const dateString = threeDaysAgo.toISOString().replace('T', ' ').slice(0, 19);

        // ==========================================
        // STEP 1: FETCH GAMES (Picks, Bans, Outcomes)
        // ==========================================
        const gamesUrl = new URL('https://lol.fandom.com/api.php');
        gamesUrl.search = new URLSearchParams({
            action: 'cargoquery',
            format: 'json',
            tables: 'ScoreboardGames=SG',
            fields: 'SG.Tournament, SG.DateTime_UTC, SG.Team1, SG.Team2, SG.WinTeam, SG.Team1Bans, SG.Team2Bans, SG.Team1Picks, SG.Team2Picks',
            where: `SG.Tournament LIKE '${tournamentName}%' AND SG.DateTime_UTC >= '${dateString}'`,
            order_by: 'SG.DateTime_UTC DESC',
            limit: '100'
        } as any).toString();

        const gamesRes = await fetch(gamesUrl.toString(), {
            headers: {
                'User-Agent': `RuneterraMarketApp_Dev_${Date.now()}/1.0`,
                'Cookie': authCookieString
            }
        });
        const gamesData = await gamesRes.json();

        if (gamesData.cargoquery?.length > 0) {
            const formattedMatches = gamesData.cargoquery.map((item: any) => {
                const match = item.title;
                return {
                    tournament: match.Tournament,
                    match_time: match['DateTime UTC'],
                    team1: match.Team1,
                    team2: match.Team2,
                    win_team: match.WinTeam,
                    team1_picks: parseChampionString(match.Team1Picks),
                    team2_picks: parseChampionString(match.Team2Picks),
                    team1_bans: parseChampionString(match.Team1Bans),
                    team2_bans: parseChampionString(match.Team2Bans)
                };
            });

            const uniqueMatches = Array.from(
                new Map(formattedMatches.map((m: any) => [`${m.tournament}_${m.match_time}_${m.team1}`, m])).values()
            );

            await supabase
                .schema('lol')
                .from('pro_matches')
                .upsert(uniqueMatches, { onConflict: 'tournament, match_time, team1' });

            console.log(`✅ Saved ${uniqueMatches.length} match summaries to pro_matches.`);
        }

        // Brief delay between API hits to respect rate limits
        await sleep(2000);

        // ==========================================
        // STEP 2: FETCH PARTICIPANTS (KDA, CS, Matchups)
        // ==========================================
        const playersUrl = new URL('https://lol.fandom.com/api.php');
        playersUrl.search = new URLSearchParams({
            action: 'cargoquery',
            format: 'json',
            tables: 'ScoreboardPlayers=SP',
            fields: 'SP.Tournament, SP.DateTime_UTC, SP.Team, SP.Link, SP.Champion, SP.Role, SP.Kills, SP.Deaths, SP.Assists, SP.CS, SP.DamageToChampions, SP.PlayerWin',
            where: `SP.Tournament LIKE '${tournamentName}%' AND SP.DateTime_UTC >= '${dateString}'`,
            order_by: 'SP.DateTime_UTC DESC',
            limit: '500'
        } as any).toString();

        const playersRes = await fetch(playersUrl.toString(), {
            headers: {
                'User-Agent': `RuneterraMarketApp_Dev_${Date.now()}/1.0`,
                'Cookie': authCookieString
            }
        });
        const playersData = await playersRes.json();

        if (playersData.cargoquery?.length > 0) {
            const formattedParticipants = playersData.cargoquery.map((item: any) => {
                const p = item.title;
                return {
                    match_time: p['DateTime UTC'].replace(' ', 'T') + 'Z',
                    tournament: p.Tournament || tournamentName,
                    team: p.Team,
                    link: p.Link,
                    champion: p.Champion,
                    role: p.Role,
                    kills: parseInt(p.Kills) || 0,
                    deaths: parseInt(p.Deaths) || 0,
                    assists: parseInt(p.Assists) || 0,
                    cs: parseInt(p.CS) || 0,
                    damage_to_champions: parseInt(p.DamageToChampions) || 0,
                    player_win: p.PlayerWin === 'Yes'
                };
            });

            const uniqueParticipants = Array.from(
                new Map(formattedParticipants.map((p: any) => [`${p.match_time}_${p.link}`, p])).values()
            );

            await supabase
                .schema('lol')
                .from('pro_match_participants')
                .upsert(uniqueParticipants, { onConflict: 'match_time, link' });

            console.log(`✅ Saved ${uniqueParticipants.length} participant records to pro_match_participants.`);
        }

    } catch (error) {
        console.error('Fetch attempt failed:', error);
    }
}

/* =====================================================================
   PRODUCTION: DYNAMIC 30-MINUTE ROTATION ENGINE
   ===================================================================== */
export async function GET({ request }: RequestEvent) {
    const authHeader = request.headers.get('Authorization');

    if (authHeader !== `Bearer ${env.CRON_SECRET}`) {
        return json({ error: 'Unauthorized' }, { status: 401 });
    }

    try {
        const activeTournaments = getActiveTournaments();

        if (activeTournaments.length === 0) {
            console.log('💤 No matches or tournaments scheduled for active tracking today.');
            return json({ success: true, message: 'No active tournaments to track right now.' });
        }

        const totalThirtyMinSegments = Math.floor(Date.now() / (30 * 60 * 1000));
        const regionIndex = totalThirtyMinSegments % activeTournaments.length;
        const targetTournament = activeTournaments[regionIndex];

        console.log(`🚀 Triggering interval window (Segment ID: ${totalThirtyMinSegments})...`);
        console.log(`🎯 Active Queue Contains: [${activeTournaments.join(', ')}]`);
        console.log(`🎯 Routing engine selected: ${targetTournament} (${regionIndex + 1}/${activeTournaments.length})`);

        const authCookie = await authenticateFandom();

        await fetchTournamentData(targetTournament, authCookie);

        const now = new Date();
        const nowMs = now.getTime();
        const startOfDayMs = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());

        console.log(`📊 Recalculating live delta for: ${new Date(startOfDayMs).toISOString()} to ${now.toISOString()}`);

        const { error: rpcError } = await supabase
            .schema('lol')
            .rpc('calculate_market_prices', {
                start_ms: startOfDayMs,
                end_ms: nowMs
            });

        if (rpcError) {
            console.error('⚠️ RPC Failed:', rpcError);
        } else {
            console.log('📈 Champion market scores successfully updated!');
        }

        console.log(`\n🎉 Clock segment cycle complete for: ${targetTournament}!`);

        return json({
            success: true,
            message: `Interval sequence completed successfully for active tournament: ${targetTournament}.`
        });
    } catch (error: any) {
        console.error('Pipeline segment execution crashed:', error);
        return json({ error: 'Pipeline failed', details: error.message }, { status: 500 });
    }
}