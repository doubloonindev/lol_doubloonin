// src/routes/api/lol/pro-stats/+server.ts
import { json, type RequestEvent } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { getActiveTournaments } from '../tournaments';
import { authenticateFandom } from '../api-utils';
import type { Database } from '$lib/models/database.types';
import { sendDiscordAlert, DISCORD_COLORS } from '$lib/server/discord';

type ProParticipantInsert = Database['lol']['Tables']['pro_match_participants']['Insert'];

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function fetchParticipantsOnly(
    supabase: SupabaseClient<Database>,
    tournamentName: string,
    authCookieString: string
): Promise<{ raw: number; unique: number }> {
    const resultStats = { raw: 0, unique: 0 };

    try {
        console.log(`\n👤 Fetching detailed participant data for ${tournamentName}...`);

        const threeDaysAgo = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000);
        const dateString = threeDaysAgo.toISOString().replace('T', ' ').slice(0, 19);

        const playersUrl = new URL('https://lol.fandom.com/api.php');
        const params = {
            action: 'cargoquery',
            format: 'json',
            tables: 'ScoreboardPlayers=SP, ScoreboardGames=SG',
            join_on: 'SP.GameId=SG.GameId',
            fields: 'SG.Tournament, SP.DateTime_UTC, SP.Team, SP.Link, SP.Champion, SP.Role, SP.Kills, SP.Deaths, SP.Assists, SP.CS, SP.DamageToChampions, SP.PlayerWin',
            where: `SG.Tournament LIKE '${tournamentName}\%' AND SP.DateTime_UTC >= '${dateString}'`,
            order_by: 'SP.DateTime_UTC DESC',
            limit: '500'
        };

        playersUrl.search = new URLSearchParams(params).toString();

        let retries = 3;
        let delayMs = 10000;

        while (retries > 0) {
            const playersRes = await fetch(playersUrl.toString(), {
                headers: {
                    'User-Agent': `RuneterraMarketApp_Dev_${Date.now()}/1.0`,
                    Cookie: authCookieString
                }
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

            const formattedParticipants: ProParticipantInsert[] = playersData.cargoquery
                .filter((item: any) => Boolean(item.title?.['DateTime UTC'] && item.title?.Link))
                .map((item: any) => {
                    const p = item.title;
                    return {
                        match_time: String(p['DateTime UTC']).trim().replace(' ', 'T') + 'Z',
                        tournament: String(p.Tournament || tournamentName),
                        team: String(p.Team ?? ''),
                        link: String(p.Link ?? ''),
                        champion: String(p.Champion ?? ''),
                        role: String(p.Role ?? ''),
                        kills: parseInt(p.Kills) || 0,
                        deaths: parseInt(p.Deaths) || 0,
                        assists: parseInt(p.Assists) || 0,
                        cs: parseInt(p.CS) || 0,
                        damage_to_champions: parseInt(p.DamageToChampions) || 0,
                        player_win: p.PlayerWin === 'Yes'
                    };
                });

            const uniqueParticipants = Array.from(
                new Map(formattedParticipants.map((p) => [`${p.match_time}_${p.link}`, p])).values()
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
            return json({ success: true, message: 'No active tournaments.' });
        }

        const totalThirtyMinSegments = Math.floor(Date.now() / (30 * 60 * 1000));
        const regionIndex = totalThirtyMinSegments % activeTournaments.length;
        let targetTournament = activeTournaments[regionIndex];

        const manualTarget = url.searchParams.get('tournament');
        if (manualTarget) {
            targetTournament = manualTarget;
            console.log(`🛠️ OVERRIDE ACTIVE: Forcing participant target to ${targetTournament}`);
        }

        const authCookie = await authenticateFandom();
        const fetchStats = await fetchParticipantsOnly(supabase, targetTournament, authCookie);

        const executionTimeMs = Math.round(performance.now() - startTime);

        await sendDiscordAlert({
            channel: 'lol',
            title: fetchStats.unique > 0 ? '👤 Pro Player Stats Synced' : '💤 No New Pro Stats Found',
            color: fetchStats.unique > 0 ? DISCORD_COLORS.SUCCESS : DISCORD_COLORS.NEUTRAL,
            fields: [
                { name: 'Tournament', value: targetTournament, inline: false },
                { name: 'Raw Records Fetched', value: `${fetchStats.raw}`, inline: true },
                { name: 'Unique Records Upserted', value: `${fetchStats.unique}`, inline: true },
                { name: 'Execution Time', value: `${executionTimeMs} ms`, inline: true }
            ]
        });

        return json({
            success: true,
            message: `Participant sync completed for: ${targetTournament}.`,
            stats: fetchStats,
            executionTimeMs
        });
    } catch (error: any) {
        console.error('Pro player stats pipeline crashed:', error);

        await sendDiscordAlert({
            channel: 'database_errors',
            title: '❌ Pro Player Stats Sync FAILED',
            description: `**Error:** \`${error.message}\``,
            color: DISCORD_COLORS.ERROR
        });

        return json({ error: 'Pipeline failed', details: error.message }, { status: 500 });
    }
}