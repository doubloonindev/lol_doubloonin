// src/routes/api/harvest-pro-matches/+server.ts
import { json, type RequestEvent } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(env.SUPABASE_URL, env.SUPABASE_KEY);

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

function extractCookies(response: Response): string {
    return response.headers.getSetCookie().map(c => c.split(';')[0]).join('; ');
}

async function authenticateFandom(): Promise<string> {
    const username = env.FANDOM_USERNAME as string;
    const password = env.FANDOM_PASSWORD as string;

    if (!username || !password) throw new Error("Missing Fandom credentials in .env");

    console.log("🔐 Requesting Fandom Login Token...");
    const tokenUrl = "https://lol.fandom.com/api.php?action=query&meta=tokens&type=login&format=json";
    const tokenRes = await fetch(tokenUrl, { method: 'POST' });
    const tokenData = await tokenRes.json();
    const loginToken = tokenData.query.tokens.logintoken;
    let sessionCookies = extractCookies(tokenRes);

    console.log("🔑 Sending Bot Credentials...");
    const loginParams = new URLSearchParams({
        action: 'login', lgname: username, lgpassword: password, lgtoken: loginToken, format: 'json'
    });

    const loginRes = await fetch("https://lol.fandom.com/api.php", {
        method: 'POST', body: loginParams,
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'Cookie': sessionCookies }
    });

    const loginData = await loginRes.json();
    if (loginData.login?.result !== 'Success') throw new Error("Fandom Login Failed");

    console.log("✅ Successfully authenticated with Fandom API!");
    const authCookies = extractCookies(loginRes);
    return `${sessionCookies}; ${authCookies}`;
}

function parseChampionString(champString: string): string[] {
    if (!champString) return [];
    return champString.split(',').map(c => c.trim()).filter(c => c.length > 0);
}

async function fetchTournamentMatches(tournamentName: string, authCookieString: string) {
    try {
        console.log(`\n📡 Fetching ${tournamentName} matches from the last 1 day...`);

        const oneDayAgo = new Date(Date.now() - 1 * 24 * 60 * 60 * 1000);
        const dateString = oneDayAgo.toISOString().replace('T', ' ').slice(0, 19);

        const url = new URL("https://lol.fandom.com/api.php");
        const params = {
            action: "cargoquery",
            format: "json",
            tables: "ScoreboardGames=SG",
            fields: "SG.Tournament, SG.DateTime_UTC, SG.Team1, SG.Team2, SG.WinTeam, SG.Team1Bans, SG.Team2Bans, SG.Team1Picks, SG.Team2Picks",
            where: `SG.Tournament = '${tournamentName}' AND SG.DateTime_UTC >= '${dateString}'`,
            order_by: "SG.DateTime_UTC DESC", // Fixed to underscore sorting syntax
            limit: "100"
        };

        url.search = new URLSearchParams(params as any).toString();

        let retries = 3;
        let delayMs = 10000;

        while (retries > 0) {
            const response = await fetch(url.toString(), {
                headers: {
                    "User-Agent": `RuneterraMarketApp_Dev_Refined_${Date.now()}/1.0`,
                    "Accept-Encoding": "gzip, deflate",
                    "Cookie": authCookieString
                }
            });

            if (response.status === 429) {
                console.warn(`⚠️ HTTP 429 Rate Limit. Retrying in ${delayMs / 1000} seconds...`);
                await sleep(delayMs);
                delayMs *= 2; retries--; continue;
            }

            const data = await response.json();

            if (data.error) {
                if (data.error.info.toLowerCase().includes("rate limit") || data.error.code === "ratelimited") {
                    console.warn(`⚠️ Fandom JSON Rate Limit. Retrying in ${delayMs / 1000} seconds...`);
                    await sleep(delayMs);
                    delayMs *= 2; retries--; continue;
                }
                console.error("❌ Fandom API Error:", data.error.info); return;
            }

            const rawMatches = data.cargoquery;

            if (!rawMatches || rawMatches.length === 0) {
                console.log(`No matches found for ${tournamentName} since ${dateString} UTC.`);
                return;
            }

            const formattedMatches = rawMatches.map((item: any) => {
                const match = item.title;
                return {
                    tournament: match.Tournament,
                    match_time: match["DateTime UTC"],
                    team1: match.Team1,
                    team2: match.Team2,
                    win_team: match.WinTeam,
                    team1_picks: parseChampionString(match.Team1Picks),
                    team2_picks: parseChampionString(match.Team2Picks),
                    team1_bans: parseChampionString(match.Team1Bans),
                    team2_bans: parseChampionString(match.Team2Bans)
                };
            });

            console.log(`💾 Found ${formattedMatches.length} matches. Pushing to Supabase...`);

            const { error: dbError } = await supabase
                .schema('lol')
                .from('pro_matches')
                .upsert(formattedMatches, { onConflict: 'tournament, match_time, team1' });

            if (dbError) {
                console.error("❌ Failed to save matches:", dbError);
            } else {
                console.log(`✅ ${tournamentName} matches successfully updated!`);
            }
            return;
        }
    } catch (error) {
        console.error("Fetch attempt failed:", error);
    }
}

/* =====================================================================
   PRODUCTION: 30-MINUTE ROTATION ENGINE
   ===================================================================== */
export async function GET({ request }: RequestEvent) {
    const authHeader = request.headers.get('Authorization');

    // Security check for Google Cloud Scheduler
    if (authHeader !== `Bearer ${env.CRON_SECRET}`) {
        return json({ error: 'Unauthorized' }, { status: 401 });
    }

    try {
        // 🎉 THE 30-MIN FIX: Calculate total 30-minute segments passed since 1970
        const totalThirtyMinSegments = Math.floor(Date.now() / (30 * 60 * 1000));
        const regionIndex = totalThirtyMinSegments % 7;

        console.log(`🚀 Triggering 30-minute interval window (Segment ID: ${totalThirtyMinSegments})...`);

        let targetTournament = '';

        switch (regionIndex) {
            case 0: targetTournament = 'LCK 2026 Rounds 1-2'; break;
            case 1: targetTournament = 'LPL 2026 Split 2'; break;
            case 2: targetTournament = 'LCS 2026 Spring'; break;
            case 3: targetTournament = 'LEC 2026 Spring'; break;
            case 4: targetTournament = 'Esports World Cup 2026 Online Qualifier: Korea'; break;
            case 5: targetTournament = 'Esports World Cup 2026 Online Qualifier: China'; break;
            case 6: targetTournament = 'Esports World Cup 2026 Online Qualifier: EMEA'; break;
        }

        console.log(`🎯 Routing engine selected: ${targetTournament}`);
        const authCookie = await authenticateFandom();

        // Run our lookback scraper window for the chosen tournament
        await fetchTournamentMatches(targetTournament, authCookie);

        // Calculate the 7-day lookback bounds in milliseconds
        const nowMs = Date.now();
        const sevenDaysAgoMs = nowMs - (7 * 24 * 60 * 60 * 1000);

        console.log(`📊 Recalculating market prices for window: ${new Date(sevenDaysAgoMs).toISOString()} to ${new Date(nowMs).toISOString()}`);

        // Pass the parameters directly to your schema RPC
        const { error: rpcError } = await supabase
            .schema('lol')
            .rpc('calculate_market_prices', {
                start_ms: sevenDaysAgoMs,
                end_ms: nowMs
            });

        if (rpcError) {
            console.error("⚠️ RPC Failed:", rpcError);
        } else {
            console.log("📈 Champion market scores successfully updated!");
        }

        console.log(`\n🎉 Clock segment cycle complete for: ${targetTournament}!`);

        return json({
            success: true,
            message: `Interval sequence completed successfully for ${targetTournament}.`
        });
    } catch (error: any) {
        console.error("Pipeline segment execution crashed:", error);
        return json({ error: 'Pipeline failed', details: error.message }, { status: 500 });
    }
}



// /* =====================================================================
//    TESTING: FETCH ALL TOURNAMENTS AT ONCE
//    ===================================================================== */
// export async function GET({ request }: RequestEvent) {
//     const authHeader = request.headers.get('Authorization');

//     if (authHeader !== `Bearer ${env.CRON_SECRET}`) {
//         return json({ error: 'Unauthorized' }, { status: 401 });
//     }

//     try {
//         console.log("🚀 [TEST MODE] Starting mass pro match pipeline for ALL regions...");
//         const authCookie = await authenticateFandom();

//         const tournamentsToTest = [
//             'LCK 2026 Rounds 1-2',
//             'LPL 2026 Split 2',
//             'LCS 2026 Spring',
//             'LEC 2026 Spring',
//             'Esports World Cup 2026 Online Qualifier: Korea',
//             'Esports World Cup 2026 Online Qualifier: China',
//             'Esports World Cup 2026 Online Qualifier: EMEA',
//         ];

//         // Loop through all tournaments sequentially
//         for (const tournament of tournamentsToTest) {
//             console.log(`\n▶️ Starting fetch for: ${tournament}`);
//             await fetchTournamentMatches(tournament, authCookie);

//             console.log(`⏸️ Sleeping for 3 seconds before next region...`);
//             await sleep(3000); // 3-second cooldown
//         }

//         console.log("\n🎉 [TEST MODE] Mass Pipeline Complete!");

//         return json({
//             success: true,
//             message: "Mass Pipeline executed successfully for all 5 tournaments."
//         });
//     } catch (error: any) {
//         console.error("Pipeline failed to start:", error);
//         return json({ error: 'Pipeline failed', details: error.message }, { status: 500 });
//     }
// }