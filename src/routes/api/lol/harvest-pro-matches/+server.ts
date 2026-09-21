import { json, type RequestEvent } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(env.SUPABASE_URL, env.SUPABASE_KEY);

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

interface TournamentPhase {
    name: string;
    start: string;
    end: string;
}

const TOURNAMENT_SCHEDULE: Record<string, TournamentPhase[]> = {
    LCK: [
        { name: 'LCK 2026 Rounds 3-4', start: '2026-07-28', end: '2026-08-25' },
        { name: 'LCK 2026 Season Play-In', start: '2026-08-26', end: '2026-08-28' },
        { name: 'LCK 2026 Season Playoffs', start: '2026-08-29', end: '2026-09-30' },
        { name: 'KeSPA Cup 2026', start: '2026-07-19', end: '2026-07-30' }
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
        { name: 'LEC 2026 Summer', start: '2026-07-23', end: '2026-09-8' },
        { name: 'LEC 2026 Summer Playoffs', start: '2026-09-8', end: '2026-10-8' }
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
        { name: 'Worlds 2026', start: '2026-10-14', end: '2026-10-23' },
        { name: 'Worlds 2026 Main Event', start: '2026-10-22', end: '2026-11-20' },
        { name: 'Worlds 2026 Play-In', start: '2026-10-14', end: '2026-11-23' },
        { name: 'Esports Nations Cup 2026', start: '2026-11-21', end: '2026-12-21' },
        { name: 'Asian Games 2026', start: '2026-9-28', end: '2026-10-28' }
    ]
};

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

// ✨ UPDATED: Now returns a stats object to feed the Discord Webhook
async function fetchTournamentMatches(tournamentName: string, authCookieString: string): Promise<{ raw: number, unique: number }> {
    let resultStats = { raw: 0, unique: 0 };
    
    try {
        console.log(`\n📡 Fetching ${tournamentName} matches from the last 3 days...`);

        const threeDaysAgo = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000);
        const dateString = threeDaysAgo.toISOString().replace('T', ' ').slice(0, 19);

        const url = new URL('https://lol.fandom.com/api.php');
        const params = {
            action: 'cargoquery',
            format: 'json',
            tables: 'ScoreboardGames=SG',
            fields: 'SG.Tournament, SG.DateTime_UTC, SG.Team1, SG.Team2, SG.WinTeam, SG.Team1Bans, SG.Team2Bans, SG.Team1Picks, SG.Team2Picks',
            where: `SG.Tournament LIKE '${tournamentName}%' AND SG.DateTime_UTC >= '${dateString}'`,
            order_by: 'SG.DateTime_UTC DESC',
            limit: '100'
        };

        url.search = new URLSearchParams(params as any).toString();

        let retries = 3;
        let delayMs = 10000;

        while (retries > 0) {
            const response = await fetch(url.toString(), {
                headers: {
                    'User-Agent': `RuneterraMarketApp_Dev_Refined_${Date.now()}/1.0`,
                    'Accept-Encoding': 'gzip, deflate',
                    'Cookie': authCookieString
                }
            });

            if (response.status === 429) {
                console.warn(`⚠️ HTTP 429 Rate Limit. Retrying in ${delayMs / 1000} seconds...`);
                await sleep(delayMs);
                delayMs *= 2;
                retries--;
                continue;
            }

            const data = await response.json();

            if (data.error) {
                if (data.error.info.toLowerCase().includes('rate limit') || data.error.code === 'ratelimited') {
                    console.warn(`⚠️ Fandom JSON Rate Limit. Retrying in ${delayMs / 1000} seconds...`);
                    await sleep(delayMs);
                    delayMs *= 2;
                    retries--;
                    continue;
                }
                throw new Error(`Fandom API Error: ${data.error.info}`);
            }

            const rawMatches = data.cargoquery;

            if (!rawMatches || rawMatches.length === 0) {
                console.log(`No matches found for ${tournamentName} since ${dateString} UTC.`);
                return resultStats;
            }

            resultStats.raw = rawMatches.length;

            const formattedMatches = rawMatches.map((item: any) => {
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
                new Map(
                    formattedMatches.map((match: any) => [
                        `${match.tournament}_${match.match_time}_${match.team1}`,
                        match
                    ])
                ).values()
            );

            resultStats.unique = uniqueMatches.length;

            console.log(`💾 Found ${rawMatches.length} raw matches. Filtered to ${uniqueMatches.length} unique. Pushing to Supabase...`);

            const { error: dbError } = await supabase
                .schema('lol')
                .from('pro_matches')
                .upsert(uniqueMatches, { onConflict: 'tournament, match_time, team1' });

            if (dbError) throw dbError;
            
            console.log(`✅ ${tournamentName} matches successfully updated!`);
            return resultStats;
        }
    } catch (error) {
        console.error('Fetch attempt failed:', error);
        throw error;
    }
    return resultStats;
}

export async function GET({ request }: RequestEvent) {
    const authHeader = request.headers.get('Authorization');

    if (authHeader !== `Bearer ${env.CRON_SECRET}`) {
        return json({ error: 'Unauthorized' }, { status: 401 });
    }

    // ✨ NEW: Start the execution timer
    const startTime = performance.now();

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
        console.log(`🎯 Routing engine selected: ${targetTournament} (${regionIndex + 1}/${activeTournaments.length})`);

        const authCookie = await authenticateFandom();

        // ✨ NEW: Capture the returned stats
        const fetchStats = await fetchTournamentMatches(targetTournament, authCookie);

        const now = new Date();
        const nowMs = now.getTime();
        const threeDaysAgoMs = nowMs - (3 * 24 * 60 * 60 * 1000);

        console.log(`📊 Recalculating live delta for: ${new Date(threeDaysAgoMs).toISOString()} to ${now.toISOString()}`);

        const { error: rpcError } = await supabase
            .schema('lol')
            .rpc('calculate_market_prices', {
                start_ms: threeDaysAgoMs,
                end_ms: nowMs
            });

        if (rpcError) throw rpcError;
        console.log('📈 Champion market scores successfully updated!');
        console.log(`\n🎉 Clock segment cycle complete for: ${targetTournament}!`);

        // ✨ NEW: Stop the timer
        const endTime = performance.now();
        const executionTimeMs = Math.round(endTime - startTime);

        // ✨ NEW: Discord Success Webhook
        if (env.DISCORD_WEBHOOK_URL) {
            try {
                const embedColor = fetchStats.unique > 0 ? 5763719 : 10197915; // Green if matches, Grey if none
                const embedTitle = fetchStats.unique > 0 ? "🏆 Pro Matches Synced & Market Updated2" : "💤 No New Pro Matches Found2";

                await fetch(env.DISCORD_WEBHOOK_URL, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        embeds: [{
                            title: embedTitle,
                            color: embedColor,
                            fields: [
                                { name: "Tournament", value: `${targetTournament}`, inline: false },
                                { name: "Raw Matches Fetched", value: `${fetchStats.raw}`, inline: true },
                                { name: "Unique Upserted", value: `${fetchStats.unique}`, inline: true },
                                { name: "Execution Time", value: `${executionTimeMs} ms`, inline: true }
                            ],
                            timestamp: new Date().toISOString()
                        }]
                    })
                });
            } catch (discordError) {
                console.error("⚠️ Failed to send Discord webhook:", discordError);
            }
        }

        return json({
            success: true,
            message: `Interval sequence completed successfully for active tournament: ${targetTournament}.`,
            stats: fetchStats,
            executionTimeMs
        });
    } catch (error: any) {
        console.error('Pipeline segment execution crashed:', error);
        
        // ✨ NEW: Discord Failure Webhook
        if (env.DISCORD_WEBHOOK_URL) {
            await fetch(env.DISCORD_WEBHOOK_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    embeds: [{
                        title: "❌ Market Pipeline FAILED",
                        color: 15158332, // Red
                        description: `**Error:** \`${error.message}\``,
                        timestamp: new Date().toISOString()
                    }]
                })
            }).catch(e => console.error("Discord error fallback failed", e));
        }

        return json({ error: 'Pipeline failed', details: error.message }, { status: 500 });
    }
}