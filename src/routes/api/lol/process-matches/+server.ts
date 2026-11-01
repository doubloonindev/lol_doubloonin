// src/routes/api/process-matches/+server.ts
import { json, type RequestEvent } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';
import { createClient } from '@supabase/supabase-js';
import { fetchRiot } from '../api-utils';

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

        console.log(`📊 Queue Status -> Americas: ${regionCounts.americas} | Europe: ${regionCounts.europe} | Asia: ${regionCounts.asia}`);

        if (totalCount === 0) {
            console.log("✅ No unprocessed matches found in the queue for any region.");
            return json({ success: true, message: 'Queue is empty.' });
        }

        const matchesPerRegion = 10;

        console.log(`⚖️ Allocating ${matchesPerRegion} fetch slots to ${activeRegions} active region(s).`);

        // 3. Fetch the matches per region
        const regionQueries = targetRegions.map(region => {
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

        fetchResults.forEach((result, index) => {
            if (result.status === 'rejected') {
                console.error(`❌ Error fetching match ${unprocessedMatches[index].match_id}:`, result.reason);
            }
        });

        if (successfullyProcessedMatchIds.length === 0) {
            throw new Error("All Riot API requests failed in this batch.");
        }

        if (participantStatsToInsert.length > 0) {
            const { error: participantInsertError } = await supabase
                .schema('lol')
                .from('match_participant_stats')
                .upsert(participantStatsToInsert, { onConflict: 'match_id,puuid' });

            if (participantInsertError) throw participantInsertError;
        }

        if (matchBansToInsert.length > 0) {
            const { error: banInsertError } = await supabase
                .schema('lol')
                .from('match_bans')
                .upsert(matchBansToInsert, { onConflict: 'match_id,team_id,champion_id' });

            if (banInsertError) throw banInsertError;
        }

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

        // 🌟 NEW: Calculate exact remaining counts per region for the Database Log AND Discord
        const processedByRegion: Record<string, number> = { americas: 0, europe: 0, asia: 0 };

        unprocessedMatches.forEach(match => {
            if (successfullyProcessedMatchIds.includes(match.match_id)) {
                processedByRegion[match.region] = (processedByRegion[match.region] || 0) + 1;
            }
        });

        const remainAmericas = Math.max(0, regionCounts.americas - processedByRegion.americas);
        const remainEurope = Math.max(0, regionCounts.europe - processedByRegion.europe);
        const remainAsia = Math.max(0, regionCounts.asia - processedByRegion.asia);
        const remainTotal = remainAmericas + remainEurope + remainAsia;

        // ✨ FIXED: Save processing log to Supabase independently of Discord
        const { error: logError } = await supabase.schema('lol').from('match_queue_logs').insert({
            matches_processed: successfullyProcessedMatchIds.length,
            execution_time_ms: executionTimeMs,
            total_remaining: remainTotal,
            americas_queue: remainAmericas,
            europe_queue: remainEurope,
            asia_queue: remainAsia
        });

        if (logError) {
            console.error("⚠️ Failed to insert match_queue_log:", logError.message);
        }

        if (env.DISCORD_WEBHOOK_URL) {
            try {
                await fetch(env.DISCORD_WEBHOOK_URL, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        embeds: [{
                            title: totalCount > 50 ? "🔥 Heavy Backlog Processing Surge" : "🚀 Matches Processed Successfully",
                            color: totalCount > 50 ? 15158332 : 5763719,
                            fields: [
                                { name: "Matches Processed", value: `${successfullyProcessedMatchIds.length}`, inline: true },
                                { name: "Execution Time", value: `${executionTimeMs} ms`, inline: true },
                                { name: "Total Remaining", value: `${remainTotal}`, inline: false },
                                { name: "🌎 Americas", value: `${remainAmericas} in queue`, inline: true },
                                { name: "🌍 Europe", value: `${remainEurope} in queue`, inline: true },
                                { name: "🌏 Asia", value: `${remainAsia} in queue`, inline: true }
                            ],
                            timestamp: new Date().toISOString()
                        }]
                    })
                });
            } catch (discordError) {
                console.error("⚠️ Failed to send Discord webhook:", discordError);
            }
        }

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