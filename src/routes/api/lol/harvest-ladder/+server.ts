// src/routes/api/harvest-ladder/+server.ts
import { json, type RequestEvent } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';
import { createClient } from '@supabase/supabase-js';
import { fetchRiot } from '../api-utils';
import type { Database } from '$lib/models/database.types';
import { sendDiscordAlert, DISCORD_COLORS } from '$lib/server/discord';

type MatchInsert = Database['lol']['Tables']['matches']['Insert'];

function getRegionalRoute(region: string): string {
    if (region === 'na1') return 'americas';
    if (region === 'euw1') return 'europe';
    if (region === 'kr') return 'asia';
    return 'unknown';
}

export async function GET({ request }: RequestEvent) {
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

    try {
        const startTime = performance.now();
        const currentMinute = new Date().getMinutes();
        const sliceStart = (currentMinute % 60) * 6; // 6 players per minute
        const sliceEnd = sliceStart + 6;

        console.log(`🚀 Harvesting match IDs for ranks ${sliceStart + 1} to ${sliceEnd}...`);

        // 1. Fetch all challengers, ordered by region, then by LP (Highest first)
        const { data: challengers, error: fetchError } = await supabase
            .schema('lol')
            .from('challengers')
            .select('puuid, region')
            .order('region', { ascending: true })
            .order('league_points', { ascending: false });

        if (fetchError) throw fetchError;
        if (!challengers || challengers.length === 0) {
            return json({ success: true, message: 'No challengers found in database.' });
        }

        // 2. Group into buckets and slice 6 players for this specific minute
        const regionBuckets: Record<string, typeof challengers> = { na1: [], euw1: [], kr: [] };
        for (const player of challengers) {
            if (regionBuckets[player.region]) {
                regionBuckets[player.region].push(player);
            }
        }

        const rawMatchesToInsert: MatchInsert[] = [];
        let totalMatchesFound = 0;

        // 3. Process the 3 regions concurrently
        const regionTasks = Object.entries(regionBuckets).map(async ([region, players]) => {
            const batch = players.slice(sliceStart, sliceEnd);
            const regionalRoute = getRegionalRoute(region);

            // Look back roughly 2 hours to ensure no games are missed if the cycle takes 50 mins
            const twoHoursAgo = Math.floor(Date.now() / 1000) - 60 * 60 * 2;

            const playerTasks = batch.map(async (player) => {
                try {
                    const endpoint = `https://${regionalRoute}.api.riotgames.com/lol/match/v5/matches/by-puuid/${player.puuid}/ids?startTime=${twoHoursAgo}&queue=420&count=10`;
                    const matchIds: string[] = await fetchRiot(endpoint);

                    totalMatchesFound += matchIds.length;

                    for (const id of matchIds) {
                        rawMatchesToInsert.push({
                            match_id: id,
                            region: regionalRoute
                        });
                    }
                } catch (err) {
                    console.error(`Failed to fetch matches for PUUID ${player.puuid}:`, err);
                }
            });

            await Promise.all(playerTasks);
        });

        await Promise.all(regionTasks);

        // Deduplicate match IDs shared across multiple Challengers in the same batch
        const uniqueMatchesToInsert = Array.from(
            new Map(rawMatchesToInsert.map((m) => [m.match_id, m])).values()
        );

        // 4. Batch Upsert into Supabase
        if (uniqueMatchesToInsert.length > 0) {
            const { error: insertError } = await supabase
                .schema('lol')
                .from('matches')
                .upsert(uniqueMatchesToInsert, {
                    onConflict: 'match_id',
                    ignoreDuplicates: true // Prevents resetting already-processed matches to false
                });

            if (insertError) throw insertError;
        }

        const executionTimeMs = Math.round(performance.now() - startTime);

        console.log(
            `⏱️ Harvested ${totalMatchesFound} matches (${uniqueMatchesToInsert.length} unique rows) in ${executionTimeMs}ms`
        );

        return json({
            success: true,
            message: `Harvested batch ${sliceStart + 1}-${sliceEnd}`,
            matchesAdded: uniqueMatchesToInsert.length,
            executionTimeMs
        });
    } catch (error: any) {
        console.error('Match harvesting failed:', error.message);
        await sendDiscordAlert({
            channel: 'database_errors',
            title: '❌ LoL Match ID Harvest Failed',
            description: `**Error:** \`${error.message}\``,
            color: DISCORD_COLORS.ERROR
        });
        return json({ error: 'Harvesting failed', details: error.message }, { status: 500 });
    }
}