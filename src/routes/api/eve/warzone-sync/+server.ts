// src/routes/api/eve/warzone-sync/+server.ts
import { json, type RequestEvent } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';
import { createClient } from '@supabase/supabase-js';
import type { Database } from '$lib/models/database.types';
import { sendDiscordAlert, DISCORD_COLORS } from '$lib/server/discord';

type CampaignEscrowInsert = Database['eve']['Tables']['campaign_escrows']['Insert'];

// EVE Online Faction IDs
const FACTIONS = {
    CALDARI: 500001,
    MINMATAR: 500002,
    AMARR: 500003,
    GALLENTE: 500004,
    GURISTAS: 500010,
    ANGEL: 500011
} as const;

// Flat daily escrow siphon rate (DBLN/day) per fully corrupted system
const SIPHON_PER_SYSTEM = 5;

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
        console.log('⚙️ Syncing EVE Online Warzone and Insurgency data...');

        const noCacheInit: RequestInit = {
            cache: 'no-store',
            headers: { 'Cache-Control': 'no-cache' }
        };

        const [statusRes, insurgencyRes, esiFwRes] = await Promise.all([
            fetch('https://www.eveonline.com/api/warzone/status', noCacheInit),
            fetch('https://www.eveonline.com/api/warzone/insurgency', noCacheInit),
            fetch('https://esi.evetech.net/latest/fw/systems/', noCacheInit)
        ]);

        if (!statusRes.ok || !insurgencyRes.ok || !esiFwRes.ok) {
            throw new Error(
                `API fetch failed. Status: ${statusRes.status} | Insurgency: ${insurgencyRes.status} | ESI FW: ${esiFwRes.status}`
            );
        }

        const statusData = await statusRes.json();
        const insurgencyData = await insurgencyRes.json();
        const fwSystems = await esiFwRes.json();

        // ---------------------------------------------------------
        // 1. Tally Factional Warfare Solar System Ownership
        // ---------------------------------------------------------
        let amarrCount = 0,
            minmatarCount = 0,
            caldariCount = 0,
            gallenteCount = 0;

        for (const sys of statusData) {
            if (sys.ownerFaction === FACTIONS.AMARR) amarrCount++;
            else if (sys.ownerFaction === FACTIONS.MINMATAR) minmatarCount++;
            else if (sys.ownerFaction === FACTIONS.CALDARI) caldariCount++;
            else if (sys.ownerFaction === FACTIONS.GALLENTE) gallenteCount++;
        }

        // ---------------------------------------------------------
        // 2. Parse Pirate Insurgency States & Escrows
        // ---------------------------------------------------------
        const fwSystemMap = new Map<number, any>();
        for (const sys of fwSystems) {
            fwSystemMap.set(sys.solar_system_id, sys);
        }

        // Fetch existing active campaigns before parsing to guard against stale CDN snapshots
        const { data: existingCampaigns, error: existingErr } = await supabase
            .schema('eve')
            .from('campaign_escrows')
            .select('campaign_id, status, victim_breakdown')
            .eq('status', 'ACTIVE');

        if (existingErr) {
            console.error('⚠️ Failed to fetch existing active campaigns:', existingErr);
        }

        const existingMap = new Map((existingCampaigns ?? []).map((c) => [c.campaign_id, c]));

        const defaultInsurgencyState = {
            state: null as string | null,
            corrThresh: null as number | null,
            suppThresh: null as number | null,
            corrScore: 0,
            suppScore: 0
        };
        let angel = { ...defaultInsurgencyState };
        let guristas = { ...defaultInsurgencyState };

        const campaignsMap = new Map<number, CampaignEscrowInsert>();

        for (const campaign of insurgencyData) {
            let currentCorrScore = 0;
            let currentSuppScore = 0;
            let victimBreakdown: Record<string, number> = {};

            if (campaign.insurgencies) {
                for (const sys of campaign.insurgencies) {
                    const sysId = sys.solarSystem?.solarSystemId || sys.solarSystem?.id || sys.solarSystemId;

                    if (sys.corruptionPercentage === 100 && sys.corruptionState === 5) {
                        currentCorrScore++;

                        const fwSys = fwSystemMap.get(sysId);
                        const rawOccupier = fwSys ? fwSys.occupier_faction_id : sys.solarSystem?.occupierFactionId;
                        const owner = fwSys ? fwSys.owner_faction_id : sys.solarSystem?.ownerFactionId;

                        // Prioritize active empire occupier; fall back to original owner if uncaptured, High-Sec, or pirate-occupied
                        const isEmpireOccupier =
                            rawOccupier &&
                            rawOccupier !== 0 &&
                            rawOccupier !== FACTIONS.GURISTAS &&
                            rawOccupier !== FACTIONS.ANGEL;

                        const victimFaction = isEmpireOccupier ? rawOccupier : owner;

                        if (victimFaction) {
                            victimBreakdown[victimFaction] = (victimBreakdown[victimFaction] || 0) + 1;
                        }
                    }

                    if (sys.suppressionPercentage === 100 && sys.suppressionState === 5) {
                        currentSuppScore++;
                    }
                }
            }

            // Guard against stale EVE CDN cache rolling back corrupted systems mid-campaign
            const prev = existingMap.get(campaign.campaignId);
            const prevVictims = (prev?.victim_breakdown ?? {}) as Record<string, number>;
            const prevCorrScore = Object.values(prevVictims).reduce((a, b) => a + Number(b || 0), 0);

            if (prev && campaign.state === 'ACTIVE' && currentCorrScore < prevCorrScore) {
                console.warn(
                    `⚠️ Stale CDN cache detected for campaign ${campaign.campaignId} (${prevCorrScore} -> ${currentCorrScore}); keeping previous victims.`
                );
                currentCorrScore = prevCorrScore;
                victimBreakdown = { ...prevVictims };
            }

            const parsedData = {
                state: campaign.state ?? null,
                corrThresh: campaign.corruptionThresHold ?? null,
                suppThresh: campaign.suppressionThresHold ?? null,
                corrScore: currentCorrScore,
                suppScore: currentSuppScore
            };

            if (campaign.pirateFactionId === FACTIONS.ANGEL) {
                angel = parsedData;
            } else if (campaign.pirateFactionId === FACTIONS.GURISTAS) {
                guristas = parsedData;
            }

            if (campaign.campaignId) {
                campaignsMap.set(campaign.campaignId, {
                    campaign_id: campaign.campaignId,
                    pirate_faction_id: campaign.pirateFactionId,
                    status: campaign.state,
                    fob_system_name: campaign.originSolarSystem?.name ?? null,
                    fob_system_id: campaign.originSolarSystem?.id ?? null,
                    created_at: campaign.startDateTime,
                    updated_at: new Date().toISOString(),
                    victim_breakdown: victimBreakdown
                });
            }
        }

        // ---------------------------------------------------------
        // 2.5. Check for Warzone Shifts & Notify Discord
        // ---------------------------------------------------------
        const { data: lastStats } = await supabase
            .schema('eve')
            .from('faction_stats')
            .select('*')
            .order('captured_at', { ascending: false })
            .limit(1)
            .maybeSingle();

        if (lastStats) {
            const changes: string[] = [];

            // Empire System Counts
            if (lastStats.amarr_systems !== amarrCount) {
                changes.push(`**Amarr Empire Systems:** ${lastStats.amarr_systems} ➡️ **${amarrCount}**`);
            }
            if (lastStats.minmatar_systems !== minmatarCount) {
                changes.push(`**Minmatar Republic Systems:** ${lastStats.minmatar_systems} ➡️ **${minmatarCount}**`);
            }
            if (lastStats.caldari_systems !== caldariCount) {
                changes.push(`**Caldari State Systems:** ${lastStats.caldari_systems} ➡️ **${caldariCount}**`);
            }
            if (lastStats.gallente_systems !== gallenteCount) {
                changes.push(`**Gallente Federation Systems:** ${lastStats.gallente_systems} ➡️ **${gallenteCount}**`);
            }

            // Pirate Corruption & Suppression
            if (lastStats.angel_corruption !== angel.corrScore) {
                changes.push(`**Angel Cartel Corruption:** ${lastStats.angel_corruption} ➡️ **${angel.corrScore}**`);
            }
            if (lastStats.angel_suppression !== angel.suppScore) {
                changes.push(`**Angel Cartel Suppression:** ${lastStats.angel_suppression} ➡️ **${angel.suppScore}**`);
            }
            if (lastStats.angel_state !== angel.state) {
                changes.push(`**Angel Insurgency State:** ${lastStats.angel_state} ➡️ **${angel.state}**`);
            }

            if (lastStats.guristas_corruption !== guristas.corrScore) {
                changes.push(
                    `**Guristas Pirates Corruption:** ${lastStats.guristas_corruption} ➡️ **${guristas.corrScore}**`
                );
            }
            if (lastStats.guristas_suppression !== guristas.suppScore) {
                changes.push(
                    `**Guristas Pirates Suppression:** ${lastStats.guristas_suppression} ➡️ **${guristas.suppScore}**`
                );
            }
            if (lastStats.guristas_state !== guristas.state) {
                changes.push(`**Guristas Insurgency State:** ${lastStats.guristas_state} ➡️ **${guristas.state}**`);
            }

            // Only send the webhook if at least one value actually changed
            if (changes.length > 0) {
                await sendDiscordAlert({
                    channel: 'eve',
                    title: '⚠️ Warzone Shift Detected',
                    description: `The frontlines have moved. Here are the latest changes:\n\n${changes.join('\n')}`,
                    color: DISCORD_COLORS.WARNING,
                    footer: 'doubloon.in Market Updates'
                });
            }
        }

        // ---------------------------------------------------------
        // 3. Upsert into campaign_escrows FIRST (so the trigger reads fresh victims)
        // ---------------------------------------------------------
        const campaignsToUpsert = Array.from(campaignsMap.values());

        if (campaignsToUpsert.length > 0) {
            const { error: escrowError } = await supabase
                .schema('eve')
                .from('campaign_escrows')
                .upsert(campaignsToUpsert, { onConflict: 'campaign_id' });

            if (escrowError) throw escrowError;
        }

        // ---------------------------------------------------------
        // 4. Insert into faction_stats (fires trigger_update_faction_payouts)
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
        // 4.5. Fetch Updated Escrows & Send Discord Snapshot
        // ---------------------------------------------------------
        if (env.DISCORD_WEBHOOK_URL_EVE) {
            try {
                const [{ data: activeEscrows, error: escrowFetchErr }, { data: currentPayouts, error: pendingFetchErr }] =
                    await Promise.all([
                        supabase
                            .schema('eve')
                            .from('campaign_escrows')
                            .select(
                                'campaign_id, pirate_faction_id, accumulated_dbln, caldari_dbln, gallente_dbln, amarr_dbln, minmatar_dbln, victim_breakdown'
                            )
                            .eq('status', 'ACTIVE'),
                        supabase
                            .schema('eve')
                            .from('current_faction_payouts')
                            .select('faction_id, stolen_amount, raw_payout, daily_payout')
                    ]);

                if (escrowFetchErr) throw escrowFetchErr;
                if (pendingFetchErr) throw pendingFetchErr;

                // Tally accumulated escrow totals and corrupted victim systems across active campaigns
                let amarrStolen = 0,
                    minmatarStolen = 0,
                    caldariStolen = 0,
                    gallenteStolen = 0;
                let angelTotal = 0,
                    guristasTotal = 0;

                const corruptedSystemsByFaction = new Map<number, number>();

                for (const row of activeEscrows ?? []) {
                    amarrStolen += Number(row.amarr_dbln || 0);
                    minmatarStolen += Number(row.minmatar_dbln || 0);
                    caldariStolen += Number(row.caldari_dbln || 0);
                    gallenteStolen += Number(row.gallente_dbln || 0);

                    if (row.pirate_faction_id === FACTIONS.ANGEL) {
                        angelTotal += Number(row.accumulated_dbln || 0);
                    } else if (row.pirate_faction_id === FACTIONS.GURISTAS) {
                        guristasTotal += Number(row.accumulated_dbln || 0);
                    }

                    const breakdown = (row.victim_breakdown ?? {}) as Record<string, number>;
                    for (const [victimIdStr, count] of Object.entries(breakdown)) {
                        const victimId = Number(victimIdStr);
                        if (!Number.isNaN(victimId)) {
                            corruptedSystemsByFaction.set(
                                victimId,
                                (corruptedSystemsByFaction.get(victimId) || 0) + Number(count || 0)
                            );
                        }
                    }
                }

                // Map current daily bleed rates for extra context (flat 5 DBLN/system/day)
                const dailyRate = new Map<number, number>();
                for (const p of currentPayouts ?? []) {
                    if (p.faction_id === null) continue;

                    const explicitStolen = Math.abs(Number(p.stolen_amount || 0));
                    const diffStolen = Math.max(0, Number(p.raw_payout || 0) - Number(p.daily_payout || 0));
                    const victimCount = corruptedSystemsByFaction.get(p.faction_id) || 0;
                    const derivedStolen = victimCount * SIPHON_PER_SYSTEM;

                    const rate = explicitStolen > 0 ? explicitStolen : diffStolen > 0 ? diffStolen : derivedStolen;
                    dailyRate.set(p.faction_id, rate);
                }

                const fmt = (val: number) => val.toFixed(2);
                const rateStr = (factionId: number) => {
                    const rate = dailyRate.get(factionId) || 0;
                    return rate > 0 ? ` *(+${fmt(rate)}/day)*` : '';
                };

                await sendDiscordAlert({
                    channel: 'eve',
                    title: '🏴‍☠️ Active Pirate Escrow Tracker',
                    description: 'Total Doubloons siphoned per share in currently active insurgencies:',
                    color: DISCORD_COLORS.CRIMSON,
                    fields: [
                        {
                            name: `Angel Cartel Pot: ${fmt(angelTotal)} DBLN`,
                            value:
                                `**Amarr Empire:** ${fmt(amarrStolen)} DBLN${rateStr(FACTIONS.AMARR)}\n` +
                                `**Minmatar Republic:** ${fmt(minmatarStolen)} DBLN${rateStr(FACTIONS.MINMATAR)}`,
                            inline: false
                        },
                        {
                            name: `Guristas Pirates Pot: ${fmt(guristasTotal)} DBLN`,
                            value:
                                `**Caldari State:** ${fmt(caldariStolen)} DBLN${rateStr(FACTIONS.CALDARI)}\n` +
                                `**Gallente Federation:** ${fmt(gallenteStolen)} DBLN${rateStr(FACTIONS.GALLENTE)}`,
                            inline: false
                        }
                    ],
                    footer: 'doubloon.in Escrow Ledger'
                });
            } catch (escrowDiscordErr: any) {
                console.error(`⚠️ Escrow Discord notification error: ${escrowDiscordErr.message}`);
            }
        }

        // ---------------------------------------------------------
        // 5. Update 3D Map Warzone Systems Table
        // ---------------------------------------------------------
        const systemStates = new Map<number, { corruption: number; suppression: number }>();

        for (const campaign of insurgencyData) {
            if (campaign.insurgencies) {
                for (const sys of campaign.insurgencies) {
                    const sysId = sys.solarSystem?.solarSystemId || sys.solarSystem?.id || sys.solarSystemId;
                    if (sysId) {
                        systemStates.set(sysId, {
                            corruption: sys.corruptionState ?? 0,
                            suppression: sys.suppressionState ?? 0
                        });
                    }
                }
            }
        }

        const mapUpdates = fwSystems.map((sys: any) => {
            const states = systemStates.get(sys.solar_system_id) || { corruption: -1, suppression: -1 };

            return {
                system_id: sys.solar_system_id,
                owner_faction_id: sys.owner_faction_id,
                occupier_faction_id: sys.occupier_faction_id,
                corruption_state: states.corruption,
                suppression_state: states.suppression,
                updated_at: new Date().toISOString()
            };
        });

        // Bulk update all 160 systems in a single DB call without touching name or x/y/z
        if (mapUpdates.length > 0) {
            const { error: mapError } = await supabase
                .schema('eve')
                .rpc('bulk_update_warzone_systems', { payload: mapUpdates });

            if (mapError) throw mapError;
        }

        const executionTimeMs = Math.round(performance.now() - startTime);
        console.log(`✅ Successfully synced EVE Faction Stats, Escrows, and Map Nodes in ${executionTimeMs}ms`);

        return json({
            success: true,
            executionTimeMs,
            systems: { amarr: amarrCount, minmatar: minmatarCount, caldari: caldariCount, gallente: gallenteCount },
            upsertedCampaigns: campaignsToUpsert.length,
            updatedMapNodes: mapUpdates.length
        });
    } catch (error: any) {
        console.error('❌ EVE Warzone Sync Error:', error.message);
        await sendDiscordAlert({
            channel: 'database_errors',
            title: '❌ EVE Warzone Sync Failed',
            description: `**Error:** \`${error.message}\``,
            color: DISCORD_COLORS.ERROR
        });
        return json({ error: 'Sync failed', details: error.message }, { status: 500 });
    }
}