import { json, type RequestEvent } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(env.SUPABASE_URL, env.SUPABASE_KEY);

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

interface TournamentPhase { name: string; start: string; end: string; }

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
        { name: 'Worlds 2026', start: '2026-10-15', end: '2026-11-20' },
        { name: 'Worlds 2026 Main Event', start: '2026-10-15', end: '2026-11-20' },
        { name: 'Worlds 2026 Play-In', start: '2026-10-15', end: '2026-11-20' },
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
            if (now >= startDate && now <= endDate) activeList.push(phase.name);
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

    const tokenUrl = 'https://lol.fandom.com/api.php?action=query&meta=tokens&type=login&format=json';
    const tokenRes = await fetch(tokenUrl, { method: 'POST' });
    const tokenData = await tokenRes.json();
    const loginToken = tokenData.query.tokens.logintoken;
    let sessionCookies = extractCookies(tokenRes);

    const loginParams = new URLSearchParams({
        action: 'login', lgname: username, lgpassword: password, lgtoken: loginToken, format: 'json'
    });

    const loginRes = await fetch('https://lol.fandom.com/api.php', {
        method: 'POST', body: loginParams, headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'Cookie': sessionCookies }
    });
    
    const loginData = await loginRes.json();
    if (loginData.login?.result !== 'Success') throw new Error('Fandom Login Failed');

    return `${sessionCookies}; ${extractCookies(loginRes)}`;
}

async function fetchParticipantsOnly(tournamentName: string, authCookieString: string): Promise<{ raw: number, unique: number }> {
    let resultStats = { raw: 0, unique: 0 };
    
    try {
        console.log(`\n👤 Fetching detailed participant data for ${tournamentName}...`);

        const threeDaysAgo = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000);
        const dateString = threeDaysAgo.toISOString().replace('T', ' ').slice(0, 19);

        const playersUrl = new URL('https://lol.fandom.com/api.php');
        
        // ✨ THE FIX: Joining SP to SG to safely filter by Tournament Name!
        const params = {
            action: 'cargoquery',
            format: 'json',
            tables: 'ScoreboardPlayers=SP, ScoreboardGames=SG',
            join_on: 'SP.GameId=SG.GameId',
            fields: 'SG.Tournament, SP.DateTime_UTC, SP.Team, SP.Link, SP.Champion, SP.Role, SP.Kills, SP.Deaths, SP.Assists, SP.CS, SP.DamageToChampions, SP.PlayerWin',
            where: `SG.Tournament LIKE '${tournamentName}%' AND SP.DateTime_UTC >= '${dateString}'`,
            order_by: 'SP.DateTime_UTC DESC',
            limit: '500'
        };

        playersUrl.search = new URLSearchParams(params as any).toString();

        let retries = 3;
        let delayMs = 10000;

        while (retries > 0) {
            const playersRes = await fetch(playersUrl.toString(), {
                headers: { 'User-Agent': `RuneterraMarketApp_Dev_${Date.now()}/1.0`, 'Cookie': authCookieString }
            });

            if (playersRes.status === 429) {
                console.warn(`⚠️ HTTP 429 Rate Limit. Retrying in ${delayMs / 1000} seconds...`);
                await sleep(delayMs);
                delayMs *= 2;
                retries--;
                continue;
            }

            const playersData = await playersRes.json();

            if (playersData.error) {
                if (playersData.error.info.toLowerCase().includes('rate limit') || playersData.error.code === 'ratelimited') {
                    console.warn(`⚠️ Fandom JSON Rate Limit. Retrying in ${delayMs / 1000} seconds...`);
                    await sleep(delayMs);
                    delayMs *= 2;
                    retries--;
                    continue;
                }
                throw new Error(`Fandom API Error: ${playersData.error.info}`);
            }

            if (!playersData.cargoquery || playersData.cargoquery.length === 0) {
                console.log(`No player records found for ${tournamentName} since ${dateString} UTC.`);
                return resultStats;
            }

            resultStats.raw = playersData.cargoquery.length;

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

            resultStats.unique = uniqueParticipants.length;

            const { error: dbError } = await supabase
                .schema('lol')
                .from('pro_match_participants')
                .upsert(uniqueParticipants, { onConflict: 'match_time, link' });

            if (dbError) throw dbError;
            
            console.log(`✅ Saved ${uniqueParticipants.length} participant records!`);
            return resultStats; 
        }
    } catch (error) {
        console.error('❌ Participant sync failed:', error);
        throw error; 
    }
    return resultStats;
}

export async function GET({ request, url }: RequestEvent) {
    const authHeader = request.headers.get('Authorization');
    if (authHeader !== `Bearer ${env.CRON_SECRET}`) return json({ error: 'Unauthorized' }, { status: 401 });

    const startTime = performance.now();

    try {
        const activeTournaments = getActiveTournaments();
        if (activeTournaments.length === 0) {
            return json({ success: true, message: 'No active tournaments.' });
        }

        const totalThirtyMinSegments = Math.floor(Date.now() / (30 * 60 * 1000));
        const regionIndex = totalThirtyMinSegments % activeTournaments.length;
        let targetTournament = activeTournaments[regionIndex];

        // ✨ THE MANUAL OVERRIDE: Test this in Postman using ?tournament=LEC 2026 Summer Playoffs
        const manualTarget = url.searchParams.get('tournament');
        if (manualTarget) {
            targetTournament = manualTarget;
            console.log(`🛠️ OVERRIDE ACTIVE: Forcing participant target to ${targetTournament}`);
        }

        const authCookie = await authenticateFandom();
        const fetchStats = await fetchParticipantsOnly(targetTournament, authCookie);

        const endTime = performance.now();
        const executionTimeMs = Math.round(endTime - startTime);

        if (env.DISCORD_WEBHOOK_URL) {
            try {
                const embedColor = fetchStats.unique > 0 ? 5763719 : 10197915;
                const embedTitle = fetchStats.unique > 0 ? "👤 Pro Player Stats Synced" : "💤 No New Pro Stats Found";

                await fetch(env.DISCORD_WEBHOOK_URL, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        embeds: [{
                            title: embedTitle,
                            color: embedColor,
                            fields: [
                                { name: "Tournament", value: `${targetTournament}`, inline: false },
                                { name: "Raw Records Fetched", value: `${fetchStats.raw}`, inline: true },
                                { name: "Unique Records Upserted", value: `${fetchStats.unique}`, inline: true },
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
            message: `Participant sync completed for: ${targetTournament}.`,
            stats: fetchStats,
            executionTimeMs 
        });

    } catch (error: any) {
        if (env.DISCORD_WEBHOOK_URL) {
            await fetch(env.DISCORD_WEBHOOK_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    embeds: [{
                        title: "❌ Pro Player Stats Sync FAILED",
                        color: 15158332,
                        description: `**Error:** \`${error.message}\``,
                        timestamp: new Date().toISOString()
                    }]
                })
            }).catch(e => console.error("Discord error fallback failed", e));
        }

        return json({ error: 'Pipeline failed', details: error.message }, { status: 500 });
    }
}