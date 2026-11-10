// src/routes/api/eve/warzone-sync/+server.ts
import { json, type RequestEvent } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';
import { createClient } from '@supabase/supabase-js';

if (!env.SUPABASE_URL || !env.SUPABASE_KEY) {
    throw new Error('Missing Supabase environment variables in .env');
}

const supabase = createClient(env.SUPABASE_URL, env.SUPABASE_KEY);

// EVE Online Faction IDs
const FACTIONS = {
    CALDARI: 500001,
    MINMATAR: 500002,
    AMARR: 500003,
    GALLENTE: 500004,
    GURISTAS: 500010,
    ANGEL: 500011
};

export async function GET({ request }: RequestEvent) {
    // 1. Verify Authorization (Assuming you are using Vercel Cron or similar)
    // const authHeader = request.headers.get('Authorization');
    // if (authHeader !== `Bearer ${env.CRON_SECRET}`) {
    //     return json({ error: 'Unauthorized' }, { status: 401 });
    // }

    try {
        const startTime = performance.now();
        console.log("⚙️ Syncing EVE Online Warzone and Insurgency data...");

        // 2. Fetch data from both endpoints concurrently
        const [statusRes, insurgencyRes] = await Promise.all([
            fetch('https://www.eveonline.com/api/warzone/status'),
            fetch('https://www.eveonline.com/api/warzone/insurgency')
        ]);

        if (!statusRes.ok || !insurgencyRes.ok) {
            throw new Error(`API fetch failed. Status: ${statusRes.status} / Insurgency: ${insurgencyRes.status}`);
        }

        const statusData = await statusRes.json();
        const insurgencyData = await insurgencyRes.json();

        // 3. Tally Factional Warfare Solar System Ownership
        let amarrCount = 0, minmatarCount = 0, caldariCount = 0, gallenteCount = 0;

        for (const sys of statusData) {
            if (sys.ownerFaction === FACTIONS.AMARR) amarrCount++;
            else if (sys.ownerFaction === FACTIONS.MINMATAR) minmatarCount++;
            else if (sys.ownerFaction === FACTIONS.CALDARI) caldariCount++;
            else if (sys.ownerFaction === FACTIONS.GALLENTE) gallenteCount++;
        }

        // 4. Parse Pirate Insurgency States & Thresholds
        const defaultInsurgencyState = { state: null, corrThresh: null, suppThresh: null, corrScore: 0, suppScore: 0 };
        let angel = { ...defaultInsurgencyState };
        let guristas = { ...defaultInsurgencyState };

        for (const campaign of insurgencyData) {
            let currentCorrScore = 0;
            let currentSuppScore = 0;

            // ✨ FIX: Only increment if the system has reached max percentage AND state
            if (campaign.insurgencies) {
                for (const sys of campaign.insurgencies) {
                    if (sys.corruptionPercentage === 100 && sys.corruptionState === 5) {
                        currentCorrScore++;
                    }
                    if (sys.suppressionPercentage === 100 && sys.suppressionState === 5) {
                        currentSuppScore++;
                    }
                }
            }

            const parsedData = {
                state: campaign.state,
                corrThresh: campaign.corruptionThresHold,
                suppThresh: campaign.suppressionThresHold,
                corrScore: currentCorrScore,
                suppScore: currentSuppScore
            };

            if (campaign.pirateFactionId === FACTIONS.ANGEL) {
                angel = parsedData;
            } else if (campaign.pirateFactionId === FACTIONS.GURISTAS) {
                guristas = parsedData;
            }
        }

        // 5. Insert the aggregated payload into the database
        const { data, error: dbError } = await supabase
            .schema('eve')
            .from('faction_stats')
            .insert({
                amarr_systems: amarrCount,
                minmatar_systems: minmatarCount,
                caldari_systems: caldariCount,
                gallente_systems: gallenteCount,
                
                angel_corruption: angel.corrScore,
                angel_corruption_threshold: angel.corrThresh,
                angel_suppression: angel.suppScore,
                angel_suppression_threshold: angel.suppThresh,
                angel_state: angel.state,
                
                guristas_corruption: guristas.corrScore,
                guristas_corruption_threshold: guristas.corrThresh,
                guristas_suppression: guristas.suppScore,
                guristas_suppression_threshold: guristas.suppThresh,
                guristas_state: guristas.state
            })
            .select();

        if (dbError) throw dbError;

        const executionTimeMs = Math.round(performance.now() - startTime);
        console.log(`✅ Successfully synced EVE Faction Stats in ${executionTimeMs}ms`);

        // Note: We don't need to trigger the Discord Webhook manually here. 
        // The PostgreSQL trigger you created will automatically fire the HTTP POST to Discord on successful insert.

        return json({
            success: true,
            executionTimeMs,
            systems: {
                amarr: amarrCount,
                minmatar: minmatarCount,
                caldari: caldariCount,
                gallente: gallenteCount
            },
            insurgencies: {
                angel: angel.state,
                guristas: guristas.state
            }
        });

    } catch (error: any) {
        console.error("❌ EVE Warzone Sync Error:", error.message);
        return json({ error: 'Sync failed', details: error.message }, { status: 500 });
    }
}