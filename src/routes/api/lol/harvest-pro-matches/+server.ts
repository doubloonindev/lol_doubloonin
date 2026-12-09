// src/routes/api/lol/harvest-pro-matches/+server.ts
import { json, type RequestEvent } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { getActiveTournaments } from '../tournaments';
import { authenticateFandom } from '../api-utils';
import type { Database } from '$lib/models/database.types';
import { sendDiscordAlert, DISCORD_COLORS } from '$lib/server/discord';

type ProMatchInsert = Database['lol']['Tables']['pro_matches']['Insert'];

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function parseChampionString(champString: string): string[] {
    if (!champString) return [];
    return champString
        .split(',')
        .map((c) => c.trim())
        .filter((c) => c.length > 0);
}

async function fetchTournamentMatches(
    supabase: SupabaseClient<Database>,
    tournamentName: string,
    authCookieString: string
): Promise<{ raw: number; unique: number }> {
    const resultStats = { raw: 0, unique: 0 };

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

        url.search = new URLSearchParams(params).toString();

        let retries = 3;
        let delayMs = 10000;

        while (retries > 0) {
            const response = await fetch(url.toString(), {
                headers: {
                    'User-Agent': `RuneterraMarketApp_Dev_Refined_${Date.now()}/1.0`,
                    'Accept-Encoding': 'gzip, deflate',
                    Cookie: authCookieString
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

            const formattedMatches: ProMatchInsert[] = rawMatches
                .map((item: any) => {
                    const match = item.title;
                    return {
                        tournament: String(match.Tournament ?? ''),
                        match_time: String(match['DateTime UTC'] ?? ''),
                        team1: String(match.Team1 ?? ''),
                        team2: String(match.Team2 ?? ''),
                        win_team: String(match.WinTeam ?? ''),
                        team1_picks: parseChampionString(match.Team1Picks),
                        team2_picks: parseChampionString(match.Team2Picks),
                        team1_bans: parseChampionString(match.Team1Bans),
                        team2_bans: parseChampionString(match.Team2Bans)
                    };
                })
                .filter((m: ProMatchInsert) => Boolean(m.match_time && m.team1));

            const uniqueMatches = Array.from(
                new Map(
                    formattedMatches.map((match) => [
                        `${match.tournament}_${match.match_time}_${match.team1}`,
                        match
                    ])
                ).values()
            );

            resultStats.unique = uniqueMatches.length;

            console.log(
                `💾 Found ${rawMatches.length} raw matches. Filtered to ${uniqueMatches.length} unique. Pushing to Supabase...`
            );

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

export async function GET({ request, url }: RequestEvent) {
    const authHeader = request.headers.get('Authorization');

    if (authHeader !== `Bearer ${env.CRON_SECRET}`) {
        return json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (!env.SUPABASE_URL || !env.SUPABASE_KEY) {
        return json({ error: 'Missing Supabase environment variables' }, { status: 500 });
    }

    // Create an isolated, stateless client for this cron execution
    const supabase = createClient<Database>(env.SUPABASE_URL, env.SUPABASE_KEY, {
        auth: {
            persistSession: false,
            autoRefreshToken: false
        }
    });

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

        const manualTarget = url.searchParams.get('tournament');
        if (manualTarget) {
            targetTournament = manualTarget;
            console.log(`🛠️ OVERRIDE ACTIVE: Forcing match target to ${targetTournament}`);
        }

        console.log(`🚀 Triggering interval window (Segment ID: ${totalThirtyMinSegments})...`);
        console.log(`🎯 Routing engine selected: ${targetTournament} (${regionIndex + 1}/${activeTournaments.length})`);

        const authCookie = await authenticateFandom();
        const fetchStats = await fetchTournamentMatches(supabase, targetTournament, authCookie);

        const now = new Date();
        const nowMs = now.getTime();
        const threeDaysAgoMs = nowMs - 3 * 24 * 60 * 60 * 1000;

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

        const executionTimeMs = Math.round(performance.now() - startTime);

        await sendDiscordAlert({
            channel: 'lol',
            title: fetchStats.unique > 0 ? '🏆 Pro Matches Synced & Market Updated' : '💤 No New Pro Matches Found',
            color: fetchStats.unique > 0 ? DISCORD_COLORS.SUCCESS : DISCORD_COLORS.NEUTRAL,
            fields: [
                { name: 'Tournament', value: targetTournament, inline: false },
                { name: 'Raw Matches Fetched', value: `${fetchStats.raw}`, inline: true },
                { name: 'Unique Upserted', value: `${fetchStats.unique}`, inline: true },
                { name: 'Execution Time', value: `${executionTimeMs} ms`, inline: true }
            ]
        });

        return json({
            success: true,
            message: `Interval sequence completed successfully for active tournament: ${targetTournament}.`,
            stats: fetchStats,
            executionTimeMs
        });
    } catch (error: any) {
        console.error('Pipeline segment execution crashed:', error);

        await sendDiscordAlert({
            channel: 'database_errors',
            title: '❌ LoL Pro Matches Pipeline Failed',
            description: `**Error:** \`${error.message}\``,
            color: DISCORD_COLORS.ERROR
        });

        return json({ error: 'Pipeline failed', details: error.message }, { status: 500 });
    }
}