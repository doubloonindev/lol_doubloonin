// src/routes/api/get-challengers/+server.ts
import { json, type RequestEvent } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';
import { createClient } from '@supabase/supabase-js';
import { fetchRiot } from '../api-utils';
import type { Database } from '$lib/models/database.types';

if (!env.SUPABASE_URL || !env.SUPABASE_KEY) {
    throw new Error('Missing Supabase environment variables in .env');
}

const supabase = createClient<Database>(env.SUPABASE_URL, env.SUPABASE_KEY);

export async function GET({ request }: RequestEvent) {
    const authHeader = request.headers.get('Authorization');

    // 2. Security Check
    if (authHeader !== `Bearer ${env.CRON_SECRET}`) {
        return json({ error: 'Unauthorized' }, { status: 401 });
    }

    try {
        const startTime = performance.now();
        console.log("🚀 Harvesting FULL Challenger Ladders...");

        const targetRegions = ['na1', 'euw1', 'kr'];
        let allPlayersToInsert: any[] = [];

        // 3. Fetch all 3 ladders concurrently from Riot
        const regionPromises = targetRegions.map(async (region) => {
            try {
                const leagueUrl = `https://${region}.api.riotgames.com/lol/league/v4/challengerleagues/by-queue/RANKED_SOLO_5x5`;
                const leagueData = await fetchRiot(leagueUrl);

                const players = leagueData.entries
                    .filter((entry: any) => entry.puuid)
                    .map((entry: any) => {
                        return {
                            puuid: entry.puuid,
                            region: region,
                            league_points: entry.leaguePoints,
                            last_updated: new Date().toISOString()
                        };
                    });

                return players;
            } catch (err) {
                console.error(`Failed to process region ${region}:`, err);
                return [];
            }
        });

        const resultsArray = await Promise.all(regionPromises);
        allPlayersToInsert = resultsArray.flat();

        if (allPlayersToInsert.length === 0) {
            throw new Error("Failed to fetch any players from Riot API.");
        }

        // 4. Create a Set of active PUUIDs for lightning-fast lookups
        const activeRiotPuuids = new Set(allPlayersToInsert.map(p => p.puuid));

        console.log(`📡 Fetched ${activeRiotPuuids.size} active Challengers from Riot. Syncing with database...`);

        // 5. Fetch the current PUUIDs from Supabase for these regions
        const { data: dbPlayers, error: fetchError } = await supabase
            .schema('lol')
            .from('challengers')
            .select('puuid')
            .in('region', targetRegions); // Only compare against our target regions

        if (fetchError) throw fetchError;

        // 6. Find the Stale Players (In DB, but no longer in Riot's active list)
        const stalePuuids = dbPlayers
            .filter(dbPlayer => !activeRiotPuuids.has(dbPlayer.puuid))
            .map(dbPlayer => dbPlayer.puuid);

        // 7. Delete demoted players
        if (stalePuuids.length > 0) {
            console.log(`🧹 Removing ${stalePuuids.length} demoted players from Supabase...`);
            const { error: deleteError } = await supabase
                .schema('lol')
                .from('challengers')
                .delete()
                .in('puuid', stalePuuids); // Batch delete using an array of IDs

            if (deleteError) throw deleteError;
        }

        // 8. Upsert the active players (Updating LP and inserting newcomers)
        const { error: upsertError } = await supabase
            .schema('lol')
            .from('challengers')
            .upsert(allPlayersToInsert, { onConflict: 'puuid' });

        if (upsertError) throw upsertError;

        const endTime = performance.now();
        const executionTimeMs = Math.round(endTime - startTime);

        console.log(`⏱️ Ladder sync completed in ${executionTimeMs}ms`);

        return json({
            success: true,
            message: `Successfully synced the ladders. Removed ${stalePuuids.length} demoted players and updated/inserted ${allPlayersToInsert.length}.`,
            executionTimeMs: executionTimeMs
        });

    } catch (error: any) {
        console.error("Harvesting failed:", error.message);
        return json({ error: 'Harvesting failed', details: error.message }, { status: 500 });
    }
}