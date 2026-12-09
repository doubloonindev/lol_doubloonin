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

    return {
        warzoneSystems: systemsRes.data ?? [],
        escrows: escrowsRes.data ?? []
    };
};