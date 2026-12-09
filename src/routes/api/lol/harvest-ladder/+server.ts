// src/routes/api/harvest-matches/+server.ts
import { json, type RequestEvent } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';
import { createClient } from '@supabase/supabase-js';
import { fetchRiot } from '../api-utils';
import type { Database } from '$lib/models/database.types';

if (!env.SUPABASE_URL || !env.SUPABASE_KEY) {
    throw new Error('Missing Supabase environment variables in .env');
}

const supabase = createClient<Database>(env.SUPABASE_URL, env.SUPABASE_KEY);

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

        // 2. Group into buckets and slice our 6 players for this specific minute
        const regionBuckets: Record<string, any[]> = { na1: [], euw1: [], kr: [] };
        for (const player of challengers) {
            if (regionBuckets[player.region]) {
                regionBuckets[player.region].push(player);
            }
        }

        let allMatchIdsToInsert: any[] = [];
        let totalMatchesFound = 0;

        // 3. Process the 3 regions concurrently
        const regionTasks = Object.entries(regionBuckets).map(async ([region, players]) => {
            const batch = players.slice(sliceStart, sliceEnd);
            const regionalRoute = getRegionalRoute(region);

            // Look back roughly 2 hours to ensure we don't miss games if the cycle takes 50 mins
            const twoHoursAgo = Math.floor(Date.now() / 1000) - (60 * 60 * 2);

            const playerTasks = batch.map(async (player) => {
                try {
                    // Filter by queue=420 directly in the URL
                    const endpoint = `https://${regionalRoute}.api.riotgames.com/lol/match/v5/matches/by-puuid/${player.puuid}/ids?startTime=${twoHoursAgo}&queue=420&count=10`;
                    const matchIds: string[] = await fetchRiot(endpoint);

                    totalMatchesFound += matchIds.length;

                    // Strictly align with the SQL table schema: (match_id, region)
                    // Postgres handles added_time and processed automatically
                    const formattedMatches = matchIds.map(id => ({
                        match_id: id,
                        region: regionalRoute
                    }));

                    allMatchIdsToInsert.push(...formattedMatches);

                } catch (err) {
                    console.error(`Failed to fetch matches for PUUID ${player.puuid}:`, err);
                }
            });

            await Promise.all(playerTasks);
        });

        await Promise.all(regionTasks);

        // 4. Batch Upsert into Supabase
        if (allMatchIdsToInsert.length > 0) {
            const { error: insertError } = await supabase
                .schema('lol')
                .from('matches')
                .upsert(allMatchIdsToInsert, {
                    onConflict: 'match_id',
                    ignoreDuplicates: true // Crucial: Prevents resetting processed matches to false
                });

            if (insertError) throw insertError;
        }

        const endTime = performance.now();
        const executionTimeMs = Math.round(endTime - startTime);

        console.log(`⏱️ Harvested ${totalMatchesFound} matches across ${allMatchIdsToInsert.length} database rows in ${executionTimeMs}ms`);

        return json({
            success: true,
            message: `Harvested batch ${sliceStart + 1}-${sliceEnd}`,
            matchesAdded: allMatchIdsToInsert.length,
            executionTimeMs: executionTimeMs
        });

    } catch (error: any) {
        console.error("Match harvesting failed:", error.message);
        return json({ error: 'Harvesting failed', details: error.message }, { status: 500 });
    }
}