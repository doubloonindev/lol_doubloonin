// src/routes/api/get-challengers/+server.ts
import { json, type RequestEvent } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';
import { createClient } from '@supabase/supabase-js';
import { fetchRiot } from '../api-utils';
import type { Database } from '$lib/models/database.types';
import { sendDiscordAlert, DISCORD_COLORS } from '$lib/server/discord';

type ChallengerInsert = Database['lol']['Tables']['challengers']['Insert'];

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
        console.log('🚀 Harvesting FULL Challenger Ladders...');

        const targetRegions = ['na1', 'euw1', 'kr'];

        // 1. Fetch all 3 ladders concurrently from Riot
        const regionPromises = targetRegions.map(async (region): Promise<ChallengerInsert[]> => {
            try {
                const leagueUrl = `https://${region}.api.riotgames.com/lol/league/v4/challengerleagues/by-queue/RANKED_SOLO_5x5`;
                const leagueData = await fetchRiot(leagueUrl);

                return (leagueData.entries ?? [])
                    .filter((entry: any) => Boolean(entry.puuid))
                    .map((entry: any) => ({
                        puuid: String(entry.puuid),
                        region,
                        league_points: Number(entry.leaguePoints ?? 0),
                        last_updated: new Date().toISOString()
                    }));
            } catch (err) {
                console.error(`Failed to process region ${region}:`, err);
                return [];
            }
        });

        const resultsArray = await Promise.all(regionPromises);
        const allPlayersToInsert: ChallengerInsert[] = resultsArray.flat();

        if (allPlayersToInsert.length === 0) {
            throw new Error('Failed to fetch any players from Riot API.');
        }

        // 2. Create a Set of active PUUIDs for fast lookups
        const activeRiotPuuids = new Set(allPlayersToInsert.map((p) => p.puuid));

        console.log(`📡 Fetched ${activeRiotPuuids.size} active Challengers from Riot. Syncing with database...`);

        // 3. Fetch the current PUUIDs from Supabase for these regions
        const { data: dbPlayers, error: fetchError } = await supabase
            .schema('lol')
            .from('challengers')
            .select('puuid')
            .in('region', targetRegions);

        if (fetchError) throw fetchError;

        // 4. Find and delete demoted players no longer in Riot's active list
        const stalePuuids = (dbPlayers ?? [])
            .filter((dbPlayer) => !activeRiotPuuids.has(dbPlayer.puuid))
            .map((dbPlayer) => dbPlayer.puuid);

        if (stalePuuids.length > 0) {
            console.log(`🧹 Removing ${stalePuuids.length} demoted players from Supabase...`);
            const { error: deleteError } = await supabase
                .schema('lol')
                .from('challengers')
                .delete()
                .in('puuid', stalePuuids);

            if (deleteError) throw deleteError;
        }

        // 5. Upsert active players (updating LP and inserting newcomers)
        const { error: upsertError } = await supabase
            .schema('lol')
            .from('challengers')
            .upsert(allPlayersToInsert, { onConflict: 'puuid' });

        if (upsertError) throw upsertError;

        const executionTimeMs = Math.round(performance.now() - startTime);
        console.log(`⏱️ Ladder sync completed in ${executionTimeMs}ms`);

        return json({
            success: true,
            message: `Successfully synced the ladders. Removed ${stalePuuids.length} demoted players and updated/inserted ${allPlayersToInsert.length}.`,
            executionTimeMs
        });
    } catch (error: any) {
        console.error('Harvesting failed:', error.message);
        await sendDiscordAlert({
            channel: 'database_errors',
            title: '❌ Challenger Ladder Sync Failed',
            description: `**Error:** \`${error.message}\``,
            color: DISCORD_COLORS.ERROR
        });
        return json({ error: 'Harvesting failed', details: error.message }, { status: 500 });
    }
}