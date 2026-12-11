// src/routes/eve/+page.server.ts
import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals: { supabase } }) => {
    const [systemsRes, escrowsRes] = await Promise.all([
        supabase
            .schema('eve')
            .from('warzone_systems')
            .select('*'),

        supabase
            .schema('eve')
            .from('campaign_escrows')
            .select('*')
            .eq('status', 'ACTIVE')
    ]);

    if (systemsRes.error) {
        console.error('Failed to fetch warzone systems:', systemsRes.error);
        throw error(500, 'Database error');
    }

    if (escrowsRes.error) {
        console.error('Failed to fetch campaign escrows:', escrowsRes.error);
    }

    const systems = (systemsRes.data ?? [])
        .filter((sys): sys is typeof sys & { owner_faction_id: number } => sys.owner_faction_id !== null)
        .map((sys) => ({
            ...sys,
            owner_faction_id: sys.owner_faction_id,
            occupier_faction_id: sys.occupier_faction_id ?? sys.owner_faction_id,
            corruption_state: sys.corruption_state ?? 0,
            suppression_state: sys.suppression_state ?? 0
        }));

    return {
        warzoneSystems: systems,
        escrows: escrowsRes.data ?? []
    };
};