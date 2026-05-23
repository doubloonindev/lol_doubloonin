// src/routes/api/process-matches/+server.ts
import { json, type RequestEvent } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';
import { createClient } from '@supabase/supabase-js';
import { fetchRiot } from '../fetch-riot';

if (!env.SUPABASE_URL || !env.SUPABASE_KEY) {
    throw new Error('Missing Supabase environment variables in .env');
}

const supabase = createClient(env.SUPABASE_URL, env.SUPABASE_KEY);

export async function GET({ request }: RequestEvent) {
    const authHeader = request.headers.get('Authorization');

    if (authHeader !== `Bearer ${env.CRON_SECRET}`) {
        return json({ error: 'Unauthorized' }, { status: 401 });
    }

    try {
        const startTime = performance.now();
        console.log("⚙️ Starting match processing queue...");

        const targetRegions = ['americas', 'europe', 'asia'];

        // 🌟 1. Count the backlog for EACH region concurrently
        const regionCounts: Record<string, number> = { americas: 0, europe: 0, asia: 0 };
        let activeRegions = 0;
        let totalCount = 0;

        await Promise.all(targetRegions.map(async (region) => {
            const { count } = await supabase
                .schema('lol')
                .from('matches')
                .select('*', { count: 'exact', head: true })
                .eq('processed', false)
                .eq('region', region);

            const c = count || 0;
            regionCounts[region] = c;
            totalCount += c;
            if (c > 0) activeRegions++;
        }));

        // Log exactly what is happening in the queue
        console.log(`📊 Queue Status -> Americas: ${regionCounts.americas} | Europe: ${regionCounts.europe} | Asia: ${regionCounts.asia}`);

        if (totalCount === 0) {
            console.log("✅ No unprocessed matches found in the queue for any region.");
            return json({ success: true, message: 'Queue is empty.' });
        }

        // 🌟 2. Dynamically allocate our 15-match budget across active regions
        // e.g., 15/3 = 5 per region. 15/2 = 7 per region. 15/1 = 15 per region.
        // const MAX_TOTAL_MATCHES = 15;
        const matchesPerRegion = 10;

        console.log(`⚖️ Allocating ${matchesPerRegion} fetch slots to ${activeRegions} active region(s).`);

        // 3. Fetch the matches per region
        const regionQueries = targetRegions.map(region => {
            // Skip querying regions we already know are empty
            if (regionCounts[region] === 0) return Promise.resolve({ data: [], error: null });

            return supabase
                .schema('lol')
                .from('matches')
                .select('match_id, region')
                .eq('processed', false)
                .eq('region', region)
                .order('added_time', { ascending: false })
                .limit(matchesPerRegion);
        });

        const queryResults = await Promise.all(regionQueries);

        for (const result of queryResults) {
            if (result.error) throw result.error;
        }

        const unprocessedMatches = queryResults.flatMap(result => result.data || []);
        console.log(`Processing ${unprocessedMatches.length} matches...`);

        const participantStatsToInsert: any[] = [];
        const matchBansToInsert: any[] = [];
        const successfullyProcessedMatchIds: string[] = [];

        // Fetch full match details from Riot concurrently
        const matchPromises = unprocessedMatches.map(async (matchRow) => {
            const endpoint = `https://${matchRow.region}.api.riotgames.com/lol/match/v5/matches/${matchRow.match_id}`;
            const matchData = await fetchRiot(endpoint);

            const participants = matchData.info?.participants;
            const teams = matchData.info?.teams;
            const gameStart = matchData.info?.gameStartTimestamp;

            if (!participants || !teams) {
                throw new Error(`Missing participants or teams data for match ${matchRow.match_id}`);
            }

            // Map participants
            for (const p of participants) {
                participantStatsToInsert.push({
                    match_id: matchRow.match_id,
                    puuid: p.puuid,
                    riot_id: `${p.riotIdGameName || p.summonerName}#${p.riotIdTagline || 'NA1'}`,
                    champion_id: p.championId,
                    champion_name: p.championName,
                    win: p.win,
                    kills: p.kills,
                    deaths: p.deaths,
                    assists: p.assists,
                    damage_dealt: p.totalDamageDealtToChampions,
                    gold_earned: p.goldEarned,
                    vision_score: p.visionScore,
                    game_start_timestamp: gameStart
                });
            }

            // Map team bans
            for (const team of teams) {
                if (team.bans) {
                    for (const ban of team.bans) {
                        if (ban.championId !== -1) {
                            matchBansToInsert.push({
                                match_id: matchRow.match_id,
                                team_id: team.teamId,
                                champion_id: ban.championId
                            });
                        }
                    }
                }
            }

            successfullyProcessedMatchIds.push(matchRow.match_id);
        });

        const fetchResults = await Promise.allSettled(matchPromises);

        // Log any specific match failures for debugging without breaking the successful ones
        fetchResults.forEach((result, index) => {
            if (result.status === 'rejected') {
                console.error(`❌ Error fetching match ${unprocessedMatches[index].match_id}:`, result.reason);
            }
        });

        if (successfullyProcessedMatchIds.length === 0) {
            throw new Error("All Riot API requests failed in this batch.");
        }

        // Batch Upsert the participant stats
        if (participantStatsToInsert.length > 0) {
            const { error: participantInsertError } = await supabase
                .schema('lol')
                .from('match_participant_stats')
                .upsert(participantStatsToInsert, {
                    onConflict: 'match_id,puuid'
                });

            if (participantInsertError) throw participantInsertError;
        }

        // Batch Upsert the team bans
        if (matchBansToInsert.length > 0) {
            const { error: banInsertError } = await supabase
                .schema('lol')
                .from('match_bans')
                .upsert(matchBansToInsert, {
                    onConflict: 'match_id,team_id,champion_id'
                });

            if (banInsertError) throw banInsertError;
        }

        // Mark the original matches as processed
        if (successfullyProcessedMatchIds.length > 0) {
            const { error: updateError } = await supabase
                .schema('lol')
                .from('matches')
                .update({ processed: true })
                .in('match_id', successfullyProcessedMatchIds);

            if (updateError) throw updateError;
        }

        const endTime = performance.now();
        const executionTimeMs = Math.round(endTime - startTime);

        console.log(`⏱️ Processed ${successfullyProcessedMatchIds.length} matches, inserted ${participantStatsToInsert.length} participants, and ${matchBansToInsert.length} bans in ${executionTimeMs}ms`);

        return json({
            success: true,
            message: `Processed ${successfullyProcessedMatchIds.length} matches`,
            participantsInserted: participantStatsToInsert.length,
            bansInserted: matchBansToInsert.length,
            executionTimeMs: executionTimeMs
        });

    } catch (error: any) {
        console.error("Match processing failed:", error.message);
        return json({ error: 'Processing failed', details: error.message }, { status: 500 });
    }
}