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

        // Fetch existing active campaigns (including pot balances for settlement alerts & stale CDN checks)
        const { data: existingCampaigns, error: existingErr } = await supabase
            .schema('eve')
            .from('campaign_escrows')
            .select(
                'campaign_id, pirate_faction_id, fob_system_name, status, victim_breakdown, accumulated_dbln, caldari_dbln, gallente_dbln, amarr_dbln, minmatar_dbln'
            )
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

                    const isFullyCorrupted =
                        Number(sys.corruptionPercentage ?? 0) >= 100 || Boolean(sys.corruptionDate);
                    const isFullySuppressed =
                        Number(sys.suppressionPercentage ?? 0) >= 100 || Boolean(sys.suppressionDate);

                    if (isFullyCorrupted) {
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

                    if (isFullySuppressed) {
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
            const prevAngelCorr = lastStats.angel_corruption ?? 0;
            const prevAngelSupp = lastStats.angel_suppression ?? 0;
            const prevGuristasCorr = lastStats.guristas_corruption ?? 0;
            const prevGuristasSupp = lastStats.guristas_suppression ?? 0;

            if (prevAngelCorr !== angel.corrScore) {
                const thresh = angel.corrThresh ? ` *(${angel.corrScore}/${angel.corrThresh} to win)*` : '';
                changes.push(`**Angel Cartel Corruption:** ${prevAngelCorr} ➡️ **${angel.corrScore}**${thresh}`);
            }
            if (prevAngelSupp !== angel.suppScore) {
                const thresh = angel.suppThresh ? ` *(${angel.suppScore}/${angel.suppThresh} to suppress)*` : '';
                changes.push(`**Angel Cartel Suppression:** ${prevAngelSupp} ➡️ **${angel.suppScore}**${thresh}`);
            }
            if (lastStats.angel_state !== angel.state) {
                changes.push(`**Angel Insurgency State:** ${lastStats.angel_state} ➡️ **${angel.state}**`);
            }

            if (prevGuristasCorr !== guristas.corrScore) {
                const thresh = guristas.corrThresh ? ` *(${guristas.corrScore}/${guristas.corrThresh} to win)*` : '';
                changes.push(
                    `**Guristas Pirates Corruption:** ${prevGuristasCorr} ➡️ **${guristas.corrScore}**${thresh}`
                );
            }
            if (prevGuristasSupp !== guristas.suppScore) {
                const thresh = guristas.suppThresh ? ` *(${guristas.suppScore}/${guristas.suppThresh} to suppress)*` : '';
                changes.push(
                    `**Guristas Pirates Suppression:** ${prevGuristasSupp} ➡️ **${guristas.suppScore}**${thresh}`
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
        // 3. Upsert into campaign_escrows FIRST (triggers settlement/rollover on status change)
        // ---------------------------------------------------------
        const campaignsToUpsert = Array.from(campaignsMap.values());

        if (campaignsToUpsert.length > 0) {
            const { error: escrowError } = await supabase
                .schema('eve')
                .from('campaign_escrows')
                .upsert(campaignsToUpsert, { onConflict: 'campaign_id' });

            if (escrowError) throw escrowError;

            // Announce any ACTIVE campaign that just transitioned to a terminal state
            try {
                for (const upserted of campaignsToUpsert) {
                    const prev = existingMap.get(upserted.campaign_id);
                    if (!prev || prev.status !== 'ACTIVE' || !upserted.status || upserted.status === 'ACTIVE') {
                        continue;
                    }

                    const pirateName =
                        prev.pirate_faction_id === FACTIONS.ANGEL ? 'Angel Cartel' : 'Guristas Pirates';
                    const fobLabel = prev.fob_system_name ? ` (${prev.fob_system_name})` : '';
                    const totalPot = Number(prev.accumulated_dbln || 0).toFixed(2);

                    if (upserted.status === 'PIRATE_VICTORY') {
                        await sendDiscordAlert({
                            channel: 'eve',
                            title: `🏴‍☠️ Insurgency Victory: ${pirateName}${fobLabel}`,
                            description: `**${totalPot} DBLN/share** has been credited to **${pirateName}** shareholders!`,
                            color: DISCORD_COLORS.CRIMSON,
                            footer: 'doubloon.in Escrow Settlement'
                        });
                    } else if (upserted.status === 'ANTI_PIRATE_VICTORY') {
                        const refunds = [
                            Number(prev.amarr_dbln || 0) > 0
                                ? `• **Amarr Empire:** +${Number(prev.amarr_dbln).toFixed(2)} DBLN/share`
                                : null,
                            Number(prev.minmatar_dbln || 0) > 0
                                ? `• **Minmatar Republic:** +${Number(prev.minmatar_dbln).toFixed(2)} DBLN/share`
                                : null,
                            Number(prev.caldari_dbln || 0) > 0
                                ? `• **Caldari State:** +${Number(prev.caldari_dbln).toFixed(2)} DBLN/share`
                                : null,
                            Number(prev.gallente_dbln || 0) > 0
                                ? `• **Gallente Federation:** +${Number(prev.gallente_dbln).toFixed(2)} DBLN/share`
                                : null
                        ].filter(Boolean);

                        await sendDiscordAlert({
                            channel: 'eve',
                            title: `🛡️ Insurgency Suppressed: ${pirateName}${fobLabel}`,
                            description:
                                `Siphoned escrow (**${totalPot} DBLN/share**) has been refunded to victim empire shareholders:\n\n` +
                                (refunds.join('\n') || '• No funds accrued in escrow'),
                            color: DISCORD_COLORS.SUCCESS,
                            footer: 'doubloon.in Escrow Settlement'
                        });
                    } else if (upserted.status === 'NO_WINNER') {
                        await sendDiscordAlert({
                            channel: 'eve',
                            title: `⏳ Insurgency Expired (No Winner): ${pirateName}${fobLabel}`,
                            description: `**${totalPot} DBLN/share** remains in escrow and will roll over into the next **${pirateName}** insurgency.`,
                            color: DISCORD_COLORS.WARNING,
                            footer: 'doubloon.in Escrow Settlement'
                        });
                    }
                }
            } catch (settlementDiscordErr: any) {
                console.error(`⚠️ Settlement Discord notification error: ${settlementDiscordErr.message}`);
            }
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
                            .select('faction_id, stolen_amount')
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

                    const victimCount = corruptedSystemsByFaction.get(p.faction_id) || 0;
                    const derivedStolen = victimCount * SIPHON_PER_SYSTEM;
                    const rate =
                        p.stolen_amount !== null && p.stolen_amount !== undefined
                            ? Math.abs(Number(p.stolen_amount))
                            : derivedStolen;

                    dailyRate.set(p.faction_id, rate);
                }

                const fmt = (val: number) => val.toFixed(2);
                const rateStr = (factionId: number) => {
                    const rate = dailyRate.get(factionId) || 0;
                    return rate > 0 ? ` *(+${fmt(rate)}/day)*` : '';
                };
                const progressLine = (ins: typeof angel) => {
                    const corr = ins.corrThresh ? `${ins.corrScore}/${ins.corrThresh}` : `${ins.corrScore}`;
                    const supp = ins.suppThresh ? `${ins.suppScore}/${ins.suppThresh}` : `${ins.suppScore}`;
                    const stateTag = ins.state && ins.state !== 'ACTIVE' ? ` *(${ins.state})*` : '';
                    return `**Corruption:** ${corr} • **Suppression:** ${supp}${stateTag}`;
                };

                await sendDiscordAlert({
                    channel: 'eve',
                    title: '🏴‍☠️ Active Pirate Escrow Tracker',
                    description: 'Total doubs stolen per share in currently active insurgencies:',
                    color: DISCORD_COLORS.CRIMSON,
                    fields: [
                        {
                            name: `Angel Cartel Pot: ${fmt(angelTotal)} doubs`,
                            value:
                                `${progressLine(angel)}\n` +
                                `**Amarr Empire:** ${fmt(amarrStolen)} doubs${rateStr(FACTIONS.AMARR)}\n` +
                                `**Minmatar Republic:** ${fmt(minmatarStolen)} doubs${rateStr(FACTIONS.MINMATAR)}`,
                            inline: false
                        },
                        {
                            name: `Guristas Pirates Pot: ${fmt(guristasTotal)} doubs`,
                            value:
                                `${progressLine(guristas)}\n` +
                                `**Caldari State:** ${fmt(caldariStolen)} doubs${rateStr(FACTIONS.CALDARI)}\n` +
                                `**Gallente Federation:** ${fmt(gallenteStolen)} doubs${rateStr(FACTIONS.GALLENTE)}`,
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