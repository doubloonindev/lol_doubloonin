// src/routes/api/update-riot-ids/+server.ts
import { json, type RequestEvent } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';
import { createClient } from '@supabase/supabase-js';
import { fetchRiot } from '../api-utils';
import type { Database } from '$lib/models/database.types';
import { sendDiscordAlert, DISCORD_COLORS } from '$lib/server/discord';

type ChallengerInsert = Database['lol']['Tables']['challengers']['Insert'];

function getRegionalRoute(region: string): string {
    if (region === 'na1') return 'americas';
    if (region === 'euw1') return 'europe';
    if (region === 'kr') return 'asia';
    return 'americas';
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
        console.log('🔍 Looking for players missing Riot IDs...');

        // 1. Fetch up to 60 players from Supabase who have no game_name
        const { data: playersToUpdate, error: fetchError } = await supabase
            .schema('lol')
            .from('challengers')
            .select('*')
            .is('game_name', null)
            .limit(60);

        if (fetchError) throw fetchError;

        if (!playersToUpdate || playersToUpdate.length === 0) {
            const elapsed = Math.round(performance.now() - startTime);
            console.log(`✅ All challenger players have their Riot IDs populated! (Took ${elapsed}ms)`);
            return json({ success: true, message: 'No players needed updating.' });
        }

        console.log(`Processing batch of ${playersToUpdate.length} players...`);

        // 2. Concurrently fetch the Riot ID for each player
        const updatePromises = playersToUpdate.map(async (player): Promise<ChallengerInsert | null> => {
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

        const resolvedPlayers = await Promise.all(updatePromises);
        const validUpdates = resolvedPlayers.filter((p): p is ChallengerInsert => p !== null);

        // 3. Upsert the enriched data back into Supabase
        if (validUpdates.length > 0) {
            const { error: dbError } = await supabase
                .schema('lol')
                .from('challengers')
                .upsert(validUpdates, { onConflict: 'puuid' });

            if (dbError) throw dbError;
        }

        const executionTimeMs = Math.round(performance.now() - startTime);
        console.log(`⏱️ Batch processed in ${executionTimeMs}ms`);

        return json({
            success: true,
            message: `Successfully enriched ${validUpdates.length} players with Riot IDs.`,
            executionTimeMs
        });
    } catch (error: any) {
        console.error('Enrichment pipeline failed:', error.message);
        await sendDiscordAlert({
            channel: 'database_errors',
            title: '❌ Riot ID Enrichment Failed',
            description: `**Error:** \`${error.message}\``,
            color: DISCORD_COLORS.ERROR
        });
        return json({ error: 'Enrichment failed', details: error.message }, { status: 500 });
    }
}