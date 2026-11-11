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
    // const authHeader = request.headers.get('Authorization');
    // if (authHeader !== `Bearer ${env.CRON_SECRET}`) {
    //     return json({ error: 'Unauthorized' }, { status: 401 });
    // }

    try {
        const startTime = performance.now();
        console.log("⚙️ Syncing EVE Online Warzone and Insurgency data...");

       // Fetching existing stats data + the new ESI data needed for the 3D map
        const [statusRes, insurgencyRes, esiFwRes] = await Promise.all([
            fetch('https://www.eveonline.com/api/warzone/status'),
            fetch('https://www.eveonline.com/api/warzone/insurgency'),
            fetch('https://esi.evetech.net/latest/fw/systems/')
        ]);

        if (!statusRes.ok || !insurgencyRes.ok || !esiFwRes.ok) {
            throw new Error(`API fetch failed. Status: ${statusRes.status} | Insurgency: ${insurgencyRes.status} | ESI FW: ${esiFwRes.status}`);
        }

        const statusData = await statusRes.json();
        const insurgencyData = await insurgencyRes.json();
        const fwSystems = await esiFwRes.json();

        // ---------------------------------------------------------
        // 1. Tally Factional Warfare Solar System Ownership
        // ---------------------------------------------------------
        let amarrCount = 0, minmatarCount = 0, caldariCount = 0, gallenteCount = 0;

        for (const sys of statusData) {
            if (sys.ownerFaction === FACTIONS.AMARR) amarrCount++;
            else if (sys.ownerFaction === FACTIONS.MINMATAR) minmatarCount++;
            else if (sys.ownerFaction === FACTIONS.CALDARI) caldariCount++;
            else if (sys.ownerFaction === FACTIONS.GALLENTE) gallenteCount++;
        }

        // ---------------------------------------------------------
        // 2. Parse Pirate Insurgency States & Escrows
        // ---------------------------------------------------------
        const defaultInsurgencyState = { state: null, corrThresh: null, suppThresh: null, corrScore: 0, suppScore: 0 };
        let angel = { ...defaultInsurgencyState };
        let guristas = { ...defaultInsurgencyState };
        
        const campaignsToUpsert: any[] = [];

        for (const campaign of insurgencyData) {
            let currentCorrScore = 0;
            let currentSuppScore = 0;
            const victimBreakdown: Record<string, number> = {};

            if (campaign.insurgencies) {
                for (const sys of campaign.insurgencies) {
                    if (sys.corruptionPercentage === 100 && sys.corruptionState === 5) {
                        currentCorrScore++;
                        
                        // Tally the owner faction for the escrow breakdown
                        const owner = sys.solarSystem?.ownerFactionId;
                        if (owner) {
                            victimBreakdown[owner] = (victimBreakdown[owner] || 0) + 1;
                        }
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

            // Prep the escrow row (omitting accumulated_isk preserves existing DB value on update)
            campaignsToUpsert.push({
                campaign_id: campaign.campaignId,
                pirate_faction_id: campaign.pirateFactionId,
                status: campaign.state,
                created_at: campaign.startDateTime,
                updated_at: new Date().toISOString(),
                victim_breakdown: victimBreakdown
            });
        }

        // ---------------------------------------------------------
        // 3. Insert into faction_stats
        // ---------------------------------------------------------
        const { error: statsError } = await supabase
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
            });

        if (statsError) throw statsError;

        // ---------------------------------------------------------
        // 4. Upsert into campaign_escrows
        // ---------------------------------------------------------
        if (campaignsToUpsert.length > 0) {
            const { error: escrowError } = await supabase
                .schema('eve')
                .from('campaign_escrows')
                .upsert(campaignsToUpsert, { onConflict: 'campaign_id' });

            if (escrowError) throw escrowError;
        }

       // ---------------------------------------------------------
        // 5. Update 3D Map Warzone Systems Table
        // ---------------------------------------------------------
        
        // Fetch existing systems from the DB to preserve their NOT NULL name and x,y,z coordinates
        const { data: existingSystems, error: fetchError } = await supabase
            .schema('eve')
            .from('warzone_systems')
            .select('system_id, name, x, y, z');
            
        if (fetchError) throw fetchError;

        const existingSystemsMap = new Map();
        existingSystems?.forEach(sys => existingSystemsMap.set(sys.system_id, sys));

        const systemStates = new Map();

        // Build the system states directly from the eveonline.com API we already fetched
        for (const campaign of insurgencyData) {
            if (campaign.insurgencies) {
                for (const sys of campaign.insurgencies) {
                    const sysId = sys.solarSystem?.solarSystemId || sys.solarSystem?.id || sys.solarSystemId;
                    
                    if (sysId) {
                        systemStates.set(sysId, {
                            // Use ?? so that a literal 0 is preserved
                            corruption: sys.corruptionState ?? 0,
                            suppression: sys.suppressionState ?? 0
                        });
                    }
                }
            }
        }

        // Prep the bulk update array, merging live states with the static DB coordinates
        const mapUpdates = fwSystems.map((sys: any) => {
            // Default to -1 (peaceful/inactive) if the system is not in the live insurgency dictionary
            const states = systemStates.get(sys.solar_system_id) || { corruption: -1, suppression: -1 };
            const staticNode = existingSystemsMap.get(sys.solar_system_id);
            
            if (!staticNode) return null;

            return {
                system_id: sys.solar_system_id,
                name: staticNode.name,
                x: staticNode.x,       
                y: staticNode.y,       
                z: staticNode.z,       
                owner_faction_id: sys.owner_faction_id,
                occupier_faction_id: sys.occupier_faction_id,
                corruption_state: states.corruption,
                suppression_state: states.suppression,
                updated_at: new Date().toISOString()
            };
        }).filter(Boolean);

        // Update the warzone_systems table
        if (mapUpdates.length > 0) {
            const { error: mapError } = await supabase
                .schema('eve')
                .from('warzone_systems')
                .upsert(mapUpdates, { 
                    onConflict: 'system_id',
                    ignoreDuplicates: false 
                });
            
            if (mapError) throw mapError;
        }

        const executionTimeMs = Math.round(performance.now() - startTime);
        console.log(`✅ Successfully synced EVE Faction Stats, Escrows, and Map Nodes in ${executionTimeMs}ms`);

        return json({
            success: true,
            executionTimeMs,
            systems: { amarr: amarrCount, minmatar: minmatarCount, caldari: caldariCount, gallente: gallenteCount },
            insurgencies: { angel: angel.state, guristas: guristas.state },
            upsertedCampaigns: campaignsToUpsert.length,
            updatedMapNodes: mapUpdates.length
        });

    } catch (error: any) {
        console.error("❌ EVE Warzone Sync Error:", error.message);
        return json({ error: 'Sync failed', details: error.message }, { status: 500 });
    }
}