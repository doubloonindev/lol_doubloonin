// src/routes/api/update-riot-ids/+server.ts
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
    return 'americas';
}

export async function GET({ request }: RequestEvent) {
    const authHeader = request.headers.get('Authorization');

    // Security Check
    if (authHeader !== `Bearer ${env.CRON_SECRET}`) {
        return json({ error: 'Unauthorized' }, { status: 401 });
    }

    try {
        // ⏱️ START THE CLOCK
        const startTime = performance.now();
        console.log("🔍 Looking for players missing Riot IDs...");

        // 1. Fetch exactly 30 players from Supabase who have no game_name
        const { data: playersToUpdate, error: fetchError } = await supabase
            .schema('lol')
            .from('challengers')
            .select('*')
            .is('game_name', null)
            .limit(60);

        if (fetchError) throw fetchError;

        if (!playersToUpdate || playersToUpdate.length === 0) {
            const endTime = performance.now();
            console.log(`✅ All challenger players have their Riot IDs populated! (Took ${Math.round(endTime - startTime)}ms)`);
            return json({ success: true, message: 'No players needed updating.' });
        }

        console.log(`Processing batch of ${playersToUpdate.length} players...`);

        // 2. Concurrently fetch the Riot ID for each player
        const updatePromises = playersToUpdate.map(async (player) => {
            const regional = getRegionalRoute(player.region);

            try {
                const accountUrl = `https://${regional}.api.riotgames.com/riot/account/v1/accounts/by-puuid/${player.puuid}`;
                const accountData = await fetchRiot(accountUrl);

                return {
                    ...player,
                    game_name: accountData.gameName || 'Unknown',
                    tag_line: accountData.tagLine || player.region.toUpperCase(),
                    last_updated: new Date().toISOString()
                };

            } catch (err) {
                console.error(`Failed to fetch Account API for PUUID ${player.puuid}:`, err);
                return null;
            }
        });

        // Resolve the API calls
        const resolvedPlayers = await Promise.all(updatePromises);
        const validUpdates = resolvedPlayers.filter(p => p !== null);

        // 3. Upsert the enriched data back into Supabase
        if (validUpdates.length > 0) {
            const { error: dbError } = await supabase
                .schema('lol')
                .from('challengers')
                .upsert(validUpdates, { onConflict: 'puuid' });

            if (dbError) throw dbError;
        }

        // ⏱️ STOP THE CLOCK
        const endTime = performance.now();
        const executionTimeMs = Math.round(endTime - startTime);

        console.log(`⏱️ Batch processed in ${executionTimeMs}ms`);

        return json({
            success: true,
            message: `Successfully enriched ${validUpdates.length} players with Riot IDs.`,
            executionTimeMs: executionTimeMs
        });

    } catch (error: any) {
        console.error("Enrichment pipeline failed:", error.message);
        return json({ error: 'Enrichment failed', details: error.message }, { status: 500 });
    }
}