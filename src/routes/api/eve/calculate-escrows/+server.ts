import { json, type RequestEvent } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(env.SUPABASE_URL, env.SUPABASE_KEY);

const FACTIONS = {
    CALDARI: 500001, MINMATAR: 500002, AMARR: 500003, GALLENTE: 500004,
    GURISTAS: 500010, ANGEL: 500011
};

export async function GET({ request }: RequestEvent) {
    const authHeader = request.headers.get('Authorization');
    if (authHeader !== `Bearer ${env.CRON_SECRET}`) {
        return json({ error: 'Unauthorized' }, { status: 401 });
    }

    try {
        console.log('🏴‍☠️ --- PIRATE ESCROW CALCULATION INITIATED ---');

        // 1. Fetch the most recent daily payout for each empire
        const { data: recentPayouts, error: payoutError } = await supabase
            .schema('eve')
            .from('faction_payout_history')
            .select('faction_id, payout')
            .order('recorded_at', { ascending: false })
            .limit(10);

        if (payoutError) throw payoutError;

        // Map the latest payout to each empire
        const empirePayouts = new Map<number, number>();
        for (const row of recentPayouts) {
            if (!empirePayouts.has(row.faction_id)) {
                empirePayouts.set(row.faction_id, Number(row.payout));
            }
        }

        // 2. Fetch all corrupted systems
        const { data: corruptedSystems, error: systemsError } = await supabase
            .schema('eve')
            .from('warzone_systems')
            .select('owner_faction_id, corruption_state')
            .gt('corruption_state', 0); // Only systems with active corruption

        if (systemsError) throw systemsError;

        // 3. Define the calculation math 
        // Note: Adjust 'CRON_FREQUENCY_HOURS' and 'STEAL_RATE_PER_CORRUPTION_LEVEL' 
        // to match the actual game mechanics or your desired simulation speed.
        const CRON_FREQUENCY_HOURS = 1; // Assuming this script runs hourly
        const STEAL_RATE_PER_CORRUPTION_LEVEL = 0.01; // Example: 1% of daily payout stolen per corruption level
        
        let guristasStealData = { [FACTIONS.CALDARI]: 0, [FACTIONS.GALLENTE]: 0 };
        let angelStealData = { [FACTIONS.AMARR]: 0, [FACTIONS.MINMATAR]: 0 };

        for (const sys of corruptedSystems) {
            const empireId = sys.owner_faction_id;
            const empireDailyPayout = empirePayouts.get(empireId) || 0;
            
            // Calculate how much this specific system generated in stolen ISK during this cron window
            const dailyStolen = empireDailyPayout * (sys.corruption_state * STEAL_RATE_PER_CORRUPTION_LEVEL);
            const tickStolen = dailyStolen * (CRON_FREQUENCY_HOURS / 24);

            if (empireId === FACTIONS.CALDARI || empireId === FACTIONS.GALLENTE) {
                guristasStealData[empireId] += tickStolen;
            } else if (empireId === FACTIONS.AMARR || empireId === FACTIONS.MINMATAR) {
                angelStealData[empireId] += tickStolen;
            }
        }

        const guristasTotalStolen = guristasStealData[FACTIONS.CALDARI] + guristasStealData[FACTIONS.GALLENTE];
        const angelTotalStolen = angelStealData[FACTIONS.AMARR] + angelStealData[FACTIONS.MINMATAR];

        // 4. Update the active escrows in the database using an RPC to ensure atomic addition
        const { error: rpcError } = await supabase
            .schema('eve') // <-- Add this line
            .rpc('process_escrow_tick', {
                guristas_added: guristasTotalStolen,
                guristas_victims: guristasStealData,
                angel_added: angelTotalStolen,
                angel_victims: angelStealData
            });

        if (rpcError) throw rpcError;

        console.log(`✅ Escrows Updated. Guristas Stole: ${guristasTotalStolen.toFixed(0)}, Angels Stole: ${angelTotalStolen.toFixed(0)}`);
        
        return json({ success: true, message: 'Escrow calculation completed.' });

    } catch (error: any) {
        console.error('❌ Escrow calculation failed:', error);
        return json({ error: 'Failed to calculate escrows', details: error.message }, { status: 500 });
    }
}