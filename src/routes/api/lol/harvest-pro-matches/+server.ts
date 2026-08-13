import { json, type RequestEvent } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(env.SUPABASE_URL, env.SUPABASE_KEY);

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

interface TournamentPhase {
    name: string;      // The exact name string required by Fandom Cargo
    start: string;     // ISO Date String YYYY-MM-DD
    end: string;       // ISO Date String YYYY-MM-DD
}

// ✨ THE SOURCE OF TRUTH: Structured schedule with group stages, splits, and playoffs.
// The engine reads current dates and auto-phases these in and out!
// ✨ THE SOURCE OF TRUTH: Structured schedule with exact Fandom naming conventions.
const TOURNAMENT_SCHEDULE: Record<string, TournamentPhase[]> = {
    LCK: [
        // { name: 'LCK 2026 Road to MSI', start: '2026-06-05', end: '2026-06-15' },
        { name: 'LCK 2026 Rounds 3-4', start: '2026-07-28', end: '2026-08-25' },
        { name: 'LCK 2026 Season Play-In', start: '2026-08-26', end: '2026-08-28' },
        { name: 'LCK 2026 Season Playoffs', start: '2026-08-29', end: '2026-09-30' },
        { name: 'KeSPA Cup 2026', start: '2026-07-19', end: '2026-09-30' }
    ],
    LPL: [
        // { name: 'LPL 2026 Split 2 Playoffs', start: '2026-05-23', end: '2026-06-15' },
        { name: 'LPL 2026 Split 3', start: '2026-07-21', end: '2026-08-15' }
    ],
    LCS: [
        // { name: 'LCS 2026 Spring Playoffs', start: '2026-05-23', end: '2026-06-18' },
        { name: 'LCS 2026 Summer', start: '2026-07-23', end: '2026-09-18' }

    ],
    LEC: [
        //{ name: 'LEC 2026 Spring Playoffs', start: '2026-05-23', end: '2026-06-8' },
        { name: 'LEC 2026 Summer', start: '2026-07-23', end: '2026-09-8' }
    ],
    CBLOL: [
        // { name: 'CBLOL 2026 Split 1 Playoffs', start: '2026-05-09', end: '2026-06-15' },
        { name: 'CBLOL 2026 Split 2', start: '2026-07-25', end: '2026-09-15' },
        { name: 'CBLOL 2026 Split 2 Playoffs', start: '2026-09-04', end: '2026-11-15' }
    ],
    LCP: [
        //{ name: 'LCP 2026 Split 2 Playoffs', start: '2026-05-23', end: '2026-06-15' },
        { name: 'LCP 2026 Split 3', start: '2026-07-24', end: '2026-09-15' },
    ],
    INTERNATIONAL: [
        // { name: 'MSI 2026', start: '2026-06-27', end: '2026-07-15' },
        { name: 'Esports World Cup 2026', start: '2026-07-14', end: '2026-08-15' },
        { name: 'Worlds 2026', start: '2026-10-15', end: '2026-11-20' },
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
            
            // If today falls perfectly inside the tournament's operational window
            if (now >= startDate && now <= endDate) {
                activeList.push(phase.name);
            }
        }
    }
    return activeList;
}

function extractCookies(response: Response): string {
    return response.headers.getSetCookie().map(c => c.split(';')[0]).join('; ');
}

async function authenticateFandom(): Promise<string> {
    const username = env.FANDOM_USERNAME as string;
    const password = env.FANDOM_PASSWORD as string;

    if (!username || !password) throw new Error("Missing Fandom credentials in .env");

    console.log("🔐 Requesting Fandom Login Token...");
    const tokenUrl = "https://lol.fandom.com/api.php?action=query&meta=tokens&type=login&format=json";
    const tokenRes = await fetch(tokenUrl, { method: 'POST' });
    const tokenData = await tokenRes.json();
    const loginToken = tokenData.query.tokens.logintoken;
    let sessionCookies = extractCookies(tokenRes);

    console.log("🔑 Sending Bot Credentials...");
    const loginParams = new URLSearchParams({
        action: 'login', lgname: username, lgpassword: password, lgtoken: loginToken, format: 'json'
    });

    const loginRes = await fetch("https://lol.fandom.com/api.php", {
        method: 'POST', body: loginParams,
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'Cookie': sessionCookies }
    });

    const loginData = await loginRes.json();
    if (loginData.login?.result !== 'Success') throw new Error("Fandom Login Failed");

    console.log("✅ Successfully authenticated with Fandom API!");
    const authCookies = extractCookies(loginRes);
    return `${sessionCookies}; ${authCookies}`;
}

function parseChampionString(champString: string): string[] {
    if (!champString) return [];
    return champString.split(',').map(c => c.trim()).filter(c => c.length > 0);
}

async function fetchTournamentMatches(tournamentName: string, authCookieString: string) {
    try {
        console.log(`\n📡 Fetching ${tournamentName} matches from the last 3 days...`);

        // const oneDayAgo = new Date(Date.now() - 1 * 24 * 60 * 60 * 1000);
        const threeDaysAgo = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000);
        const dateString = threeDaysAgo.toISOString().replace('T', ' ').slice(0, 19);

        const url = new URL("https://lol.fandom.com/api.php");
        const params = {
            action: "cargoquery",
            format: "json",
            tables: "ScoreboardGames=SG",
            fields: "SG.Tournament, SG.DateTime_UTC, SG.Team1, SG.Team2, SG.WinTeam, SG.Team1Bans, SG.Team2Bans, SG.Team1Picks, SG.Team2Picks",
            // Add the % wildcard to the end of the tournament name string
where: `SG.Tournament LIKE '${tournamentName}%' AND SG.DateTime_UTC >= '${dateString}'`,
            order_by: "SG.DateTime_UTC DESC",
            limit: "100"
        };

        url.search = new URLSearchParams(params as any).toString();

        let retries = 3;
        let delayMs = 10000;

        while (retries > 0) {
            const response = await fetch(url.toString(), {
                headers: {
                    "User-Agent": `RuneterraMarketApp_Dev_Refined_${Date.now()}/1.0`,
                    "Accept-Encoding": "gzip, deflate",
                    "Cookie": authCookieString
                }
            });

            if (response.status === 429) {
                console.warn(`⚠️ HTTP 429 Rate Limit. Retrying in ${delayMs / 1000} seconds...`);
                await sleep(delayMs);
                delayMs *= 2; retries--; continue;
            }

            const data = await response.json();

            if (data.error) {
                if (data.error.info.toLowerCase().includes("rate limit") || data.error.code === "ratelimited") {
                    console.warn(`⚠️ Fandom JSON Rate Limit. Retrying in ${delayMs / 1000} seconds...`);
                    await sleep(delayMs);
                    delayMs *= 2; retries--; continue;
                }
                console.error("❌ Fandom API Error:", data.error.info); return;
            }

            const rawMatches = data.cargoquery;

            if (!rawMatches || rawMatches.length === 0) {
                console.log(`No matches found for ${tournamentName} since ${dateString} UTC.`);
                return;
            }

            const formattedMatches = rawMatches.map((item: any) => {
                const match = item.title;
                return {
                    tournament: match.Tournament,
                    match_time: match["DateTime UTC"],
                    team1: match.Team1,
                    team2: match.Team2,
                    win_team: match.WinTeam,
                    team1_picks: parseChampionString(match.Team1Picks),
                    team2_picks: parseChampionString(match.Team2Picks),
                    team1_bans: parseChampionString(match.Team1Bans),
                    team2_bans: parseChampionString(match.Team2Bans)
                };
            });

            console.log(`💾 Found ${formattedMatches.length} matches. Pushing to Supabase...`);

            const { error: dbError } = await supabase
                .schema('lol')
                .from('pro_matches')
                .upsert(formattedMatches, { onConflict: 'tournament, match_time, team1' });

            if (dbError) {
                console.error("❌ Failed to save matches:", dbError);
            } else {
                console.log(`✅ ${tournamentName} matches successfully updated!`);
            }
            return;
        }
    } catch (error) {
        console.error("Fetch attempt failed:", error);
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
        // ✨ DYNAMIC LOOKUP: Compute exactly who is playing right now
        const activeTournaments = getActiveTournaments();

        if (activeTournaments.length === 0) {
            console.log("💤 No matches or tournaments scheduled for active tracking today.");
            return json({ success: true, message: "No active tournaments to track right now." });
        }

        // Use the modulo scheduler against the live active list length
        const totalThirtyMinSegments = Math.floor(Date.now() / (30 * 60 * 1000));
        const regionIndex = totalThirtyMinSegments % activeTournaments.length;
        const targetTournament = activeTournaments[regionIndex];

        console.log(`🚀 Triggering interval window (Segment ID: ${totalThirtyMinSegments})...`);
        console.log(`🎯 Active Queue Contains: [${activeTournaments.join(', ')}]`);
        console.log(`🎯 Routing engine selected: ${targetTournament} (${regionIndex + 1}/${activeTournaments.length})`);

        const authCookie = await authenticateFandom();

        await fetchTournamentMatches(targetTournament, authCookie);

        const now = new Date();
        const nowMs = now.getTime();
        
        // ✨ NEW: Get exactly 12:00:00 AM of the current day
        const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        // Explicitly get 00:00:00.000 UTC for the current day
        const startOfDayMs = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());

        console.log(`📊 Recalculating live delta for: ${startOfDay.toISOString()} to ${now.toISOString()}`);

        const { error: rpcError } = await supabase
            .schema('lol')
            .rpc('calculate_market_prices', {
                start_ms: startOfDayMs,
                end_ms: nowMs
            });

        if (rpcError) {
            console.error("⚠️ RPC Failed:", rpcError);
        } else {
            console.log("📈 Champion market scores successfully updated!");
        }

        console.log(`\n🎉 Clock segment cycle complete for: ${targetTournament}!`);

        return json({
            success: true,
            message: `Interval sequence completed successfully for active tournament: ${targetTournament}.`
        });
    } catch (error: any) {
        console.error("Pipeline segment execution crashed:", error);
        return json({ error: 'Pipeline failed', details: error.message }, { status: 500 });
    }
}