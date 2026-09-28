import { json, type RequestEvent } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';
import { createClient } from '@supabase/supabase-js';
import { getActiveTournaments } from '../tournaments';

const supabase = createClient(env.SUPABASE_URL, env.SUPABASE_KEY);

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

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
    return `${sessionCookies};${authCookies}`;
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
            where: `SG.Tournament LIKE '${tournamentName}\%' AND SG.DateTime_UTC >= '${dateString}'`,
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
                console.log(`No matches found for ${tournamentName} since${dateString} UTC.`);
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

// ✨ ADDED: `url` parameter for the manual Postman override
export async function GET({ request, url }: RequestEvent) {
    const authHeader = request.headers.get('Authorization');

    if (authHeader !== `Bearer ${env.CRON_SECRET}`) {
        return json({ error: 'Unauthorized' }, { status: 401 });
    }

    const startTime = performance.now();

    try {
        const activeTournaments = getActiveTournaments();

        if (activeTournaments.length === 0) {
            console.log('💤 No matches or tournaments scheduled for active tracking today.');
            return json({ success: true, message: 'No active tournaments to track right now.' });
        }

        const totalThirtyMinSegments = Math.floor(Date.now() / (30 * 60 * 1000));
        const regionIndex = totalThirtyMinSegments % activeTournaments.length;
        let targetTournament = activeTournaments[regionIndex];

        // ✨ THE MANUAL OVERRIDE: Same as your participant file
        const manualTarget = url.searchParams.get('tournament');
        if (manualTarget) {
            targetTournament = manualTarget;
            console.log(`🛠️ OVERRIDE ACTIVE: Forcing match target to ${targetTournament}`);
        }

        console.log(`🚀 Triggering interval window (Segment ID: ${totalThirtyMinSegments})...`);
        console.log(`🎯 Routing engine selected: ${targetTournament} (${regionIndex + 1}/${activeTournaments.length})`);

        const authCookie = await authenticateFandom();
        const fetchStats = await fetchTournamentMatches(targetTournament, authCookie);

        const now = new Date();
        const nowMs = now.getTime();
        const threeDaysAgoMs = nowMs - (3 * 24 * 60 * 60 * 1000);

        console.log(`📊 Recalculating live delta for: ${new Date(threeDaysAgoMs).toISOString()} to${now.toISOString()}`);

        const { error: rpcError } = await supabase
            .schema('lol')
            .rpc('calculate_market_prices', {
                start_ms: threeDaysAgoMs,
                end_ms: nowMs
            });

        if (rpcError) throw rpcError;
        console.log('📈 Champion market scores successfully updated!');
        console.log(`\n🎉 Clock segment cycle complete for: ${targetTournament}!`);

        const endTime = performance.now();
        const executionTimeMs = Math.round(endTime - startTime);

        if (env.DISCORD_WEBHOOK_URL) {
            try {
                const embedColor = fetchStats.unique > 0 ? 5763719 : 10197915;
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
        
        if (env.DISCORD_WEBHOOK_URL) {
            await fetch(env.DISCORD_WEBHOOK_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    embeds: [{
                        title: "❌ Market Pipeline FAILED",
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