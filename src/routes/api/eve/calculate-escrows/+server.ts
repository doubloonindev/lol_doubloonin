import { json, type RequestEvent } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(env.SUPABASE_URL, env.SUPABASE_KEY);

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

        const empirePayouts = new Map<number, number>();
        for (const row of recentPayouts) {
            if (!empirePayouts.has(row.faction_id)) {
                empirePayouts.set(row.faction_id, Number(row.payout));
            }
        }

        // 2. Fetch the ACTIVE escrows to READ the current victim breakdown
        const { data: activeEscrows, error: escrowError } = await supabase
            .schema('eve')
            .from('campaign_escrows')
            .select('pirate_faction_id, victim_breakdown')
            .eq('status', 'ACTIVE');

        if (escrowError) throw escrowError;

        // 3. Define the calculation math 
        const CRON_FREQUENCY_HOURS = 1; 
        const STEAL_RATE_PER_SYSTEM = 0.05; // e.g., 5% of the daily payout stolen per fully corrupted system
        
        let guristasTotalStolen = 0;
        let angelTotalStolen = 0;

        // Loop through the escrows and calculate the ISK based on the existing victim JSON
        for (const escrow of activeEscrows) {
            let pirateTickStolen = 0;
            const victims = escrow.victim_breakdown || {};
            
            // Loop through the JSON object (e.g., {"500001": 3, "500004": 2})
            for (const [empireIdStr, systemCount] of Object.entries(victims)) {
                const empireId = parseInt(empireIdStr);
                const empireDailyPayout = empirePayouts.get(empireId) || 0;
                
                // Calculate the ISK stolen from this specific empire by this pirate
                const dailyStolen = empireDailyPayout * STEAL_RATE_PER_SYSTEM * (systemCount as number);
                const tickStolen = dailyStolen * (CRON_FREQUENCY_HOURS / 24);
                
                pirateTickStolen += tickStolen;
            }

            // Assign the total stolen to the correct pirate faction
            if (escrow.pirate_faction_id === 500010) {
                guristasTotalStolen = pirateTickStolen;
            } else if (escrow.pirate_faction_id === 500011) {
                angelTotalStolen = pirateTickStolen;
            }
        }

        // 4. Update the active escrows in the database using a much simpler RPC
        const { error: rpcError } = await supabase
            .schema('eve')
            .rpc('process_escrow_tick', {
                guristas_added: guristasTotalStolen,
                angel_added: angelTotalStolen
            });

        if (rpcError) throw rpcError;

        console.log(`✅ Escrows Updated. Guristas Stole: ${guristasTotalStolen.toFixed(0)}, Angels Stole: ${angelTotalStolen.toFixed(0)}`);
        
        return json({ success: true, message: 'Escrow calculation completed.' });

    } catch (error: any) {
        console.error('❌ Escrow calculation failed:', error);
        return json({ error: 'Failed to calculate escrows', details: error.message }, { status: 500 });
    }
}