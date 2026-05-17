import { json } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';
import { createClient } from '@supabase/supabase-js';

if (!env.SUPABASE_URL || !env.SUPABASE_KEY || !env.RIOT_API_KEY) {
    throw new Error('Missing environment variables in .env');
}

const supabase = createClient(env.SUPABASE_URL, env.SUPABASE_KEY);

// Helper to map platform routing to regional routing for the Account API
function getRegionalRoute(region: string): string {
    const americas = ['na1', 'br1', 'la1', 'la2'];
    const asia = ['kr', 'jp1'];
    const europe = ['eun1', 'euw1', 'tr1', 'ru'];

    if (americas.includes(region)) return 'americas';
    if (asia.includes(region)) return 'asia';
    if (europe.includes(region)) return 'europe';
    return 'americas'; // fallback
}

// Standardized Riot Fetcher to keep code clean
async function fetchRiot(url: string) {
    const response = await fetch(url, {
        headers: { 'X-Riot-Token': env.RIOT_API_KEY as string }
    });
    if (!response.ok) {
        throw new Error(`Riot API Error: ${response.status} - ${response.statusText}`);
    }
    return response.json();
}

export async function GET({ request, url }) {
    const authHeader = request.headers.get('Authorization');

    if (authHeader !== `Bearer ${env.CRON_SECRET}`) {
        return json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Allow Google Cloud Scheduler to pass a region like ?region=na1
    // If none provided, default to na1
    const region = url.searchParams.get('region') || 'na1';
    const regional = getRegionalRoute(region);

    try {
        console.log(`🚀 Harvesting Challenger Ladder for ${region}...`);

        // 1. Fetch the Challenger Ladder
        const leagueUrl = `https://${region}.api.riotgames.com/lol/league/v4/challengerleagues/by-queue/RANKED_SOLO_5x5`;
        const leagueData = await fetchRiot(leagueUrl);

        // 2. Sort by LP (Highest to Lowest)
        const sortedEntries = leagueData.entries.sort((a: any, b: any) => b.leaguePoints - a.leaguePoints);

        // 3. The Micro-Batch Logic: Grab 5 players based on the current minute
        const currentMinute = new Date().getMinutes();
        const startIndex = (currentMinute % 60) * 5; // Use modulo just to be safe
        const batch = sortedEntries.slice(startIndex, startIndex + 5);

        console.log(`Processing ranks ${startIndex + 1} to ${startIndex + 5}...`);

        const playersToInsert = [];

        // 4. Fetch the PUUID and Riot ID for these 5 players
        for (const entry of batch) {
            try {
                // Get PUUID from Summoner ID
                const summonerUrl = `https://${region}.api.riotgames.com/lol/summoner/v4/summoners/${entry.summonerId}`;
                const summonerData = await fetchRiot(summonerUrl);
                const puuid = summonerData.puuid;

                // Get Riot ID (Game Name + Tagline) from PUUID
                const accountUrl = `https://${regional}.api.riotgames.com/riot/account/v1/accounts/by-puuid/${puuid}`;
                const accountData = await fetchRiot(accountUrl);

                playersToInsert.push({
                    puuid: puuid,
                    region: region,
                    league_points: entry.leaguePoints,
                    game_name: accountData.gameName,
                    tag_line: accountData.tagLine,
                    last_updated: new Date().toISOString()
                });
            } catch (err) {
                console.error(`Skipping player due to API error:`, err);
                // We continue so one failed player doesn't crash the whole batch
                continue;
            }
        }

        // 5. Upsert into Supabase
        if (playersToInsert.length > 0) {
            const { error: dbError } = await supabase
                .schema('lol')
                .from('challengers')
                .upsert(playersToInsert, { onConflict: 'puuid' });

            if (dbError) throw dbError;
        }

        return json({
            success: true,
            message: `Harvested batch ${startIndex + 1}-${startIndex + 5} for ${region}`,
            playersUpdated: playersToInsert.length
        });

    } catch (error: any) {
        console.error("Harvesting failed:", error.message);
        return json({ error: 'Harvesting failed', details: error.message }, { status: 500 });
    }
}