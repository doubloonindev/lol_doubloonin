import { error } from '@sveltejs/kit';
import { createClient } from '@supabase/supabase-js';
import { env } from '$env/dynamic/private';
import type { PageServerLoad } from './$types';

const supabase = createClient(env.SUPABASE_URL, env.SUPABASE_KEY);

// Map the URL slugs back to the numeric IDs your database requires
const SLUG_TO_ID: Record<string, number> = {
    'caldari': 500001,
    'minmatar': 500002,
    'amarr': 500003,
    'gallente': 500004,
    'guristas': 500010,
    'angel': 500011
};

export const load: PageServerLoad = async ({ params }) => {
    // Read the [name] from the URL and look up the ID
    const slug = params.name.toLowerCase();
    const factionId = SLUG_TO_ID[slug];

    if (!factionId) {
        throw error(404, 'Faction not found'); // Throws a 404 if someone types /eve/batman
    }

    // Fetch any systems this faction either natively owns OR currently occupies
    const { data: systems, error: dbError } = await supabase
        .schema('eve')
        .from('warzone_systems')
        .select('*')
        .or(`owner_faction_id.eq.${factionId},occupier_faction_id.eq.${factionId}`);

    if (dbError) {
        console.error('Database error:', dbError);
        throw error(500, 'Failed to load faction data');
    }

    // Fetch the most recent payout data we logged in the earlier cron script
    const { data: payoutData } = await supabase
        .schema('eve')
        .from('faction_payout_history')
        .select('payout')
        .eq('faction_id', factionId)
        .order('recorded_at', { ascending: false })
        .limit(1)
        .single();

    return {
        factionId,
        systems: systems || [],
        latestPayout: payoutData?.payout || null
    };
};