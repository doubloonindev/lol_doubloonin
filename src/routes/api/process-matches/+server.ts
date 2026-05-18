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

        // 1. Grab a batch of unprocessed matches
        const { data: unprocessedMatches, error: fetchError } = await supabase
            .schema('lol')
            .from('matches')
            .select('match_id, region')
            .eq('processed', false)
            .limit(50); // NOTE: 50 is safe if running every 5 mins. If running every 1 min, you might hit Riot's 100/2min limit!

        if (fetchError) throw fetchError;

        if (!unprocessedMatches || unprocessedMatches.length === 0) {
            console.log("✅ No unprocessed matches found in the queue.");
            return json({ success: true, message: 'Queue is empty.' });
        }

        console.log(`Processing ${unprocessedMatches.length} matches...`);

        const participantStatsToInsert: any[] = [];
        const matchBansToInsert: any[] = [];
        const successfullyProcessedMatchIds: string[] = [];

        // 2. Fetch full match details from Riot concurrently
        const matchPromises = unprocessedMatches.map(async (matchRow) => {
            const endpoint = `https://${matchRow.region}.api.riotgames.com/lol/match/v5/matches/${matchRow.match_id}`;

            try {
                const matchData = await fetchRiot(endpoint);
                const participants = matchData.info?.participants;
                const teams = matchData.info?.teams;
                const gameStart = matchData.info?.gameStartTimestamp;

                if (!participants || !teams) {
                    console.warn(`⚠️ Missing participants or teams data for match ${matchRow.match_id}`);
                    return;
                }

                // 3a. Map participants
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

                // 3b. Map team bans
                for (const team of teams) {
                    if (team.bans) {
                        for (const ban of team.bans) {
                            // Ignore "No Ban" which Riot records as -1
                            if (ban.championId !== -1) {
                                matchBansToInsert.push({
                                    match_id: matchRow.match_id,
                                    team_id: team.teamId, // Usually 100 (Blue) or 200 (Red)
                                    champion_id: ban.championId
                                });
                            }
                        }
                    }
                }

                // Keep track of which matches succeeded so we can mark them processed
                successfullyProcessedMatchIds.push(matchRow.match_id);

            } catch (err) {
                console.error(`❌ Error fetching match ${matchRow.match_id}:`, err);
            }
        });

        await Promise.all(matchPromises);

        // 4a. Batch Upsert the participant stats
        if (participantStatsToInsert.length > 0) {
            const { error: participantInsertError } = await supabase
                .schema('lol')
                .from('match_participant_stats')
                .upsert(participantStatsToInsert, {
                    onConflict: 'match_id,puuid'
                });

            if (participantInsertError) throw participantInsertError;
        }

        // 4b. Batch Upsert the team bans
        if (matchBansToInsert.length > 0) {
            const { error: banInsertError } = await supabase
                .schema('lol')
                .from('match_bans')
                .upsert(matchBansToInsert, {
                    onConflict: 'match_id,team_id,champion_id'
                });

            if (banInsertError) throw banInsertError;
        }

        // 5. Mark the original matches as processed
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