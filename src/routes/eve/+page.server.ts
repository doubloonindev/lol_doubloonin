// src/routes/eve/+page.server.ts
import { error } from '@sveltejs/kit';
import { createClient } from '@supabase/supabase-js';
import { env } from '$env/dynamic/private';
import type { PageServerLoad } from './$types';
import type { Database } from '$lib/models/database.types';

const supabase = createClient<Database>(env.SUPABASE_URL, env.SUPABASE_KEY);

export const load: PageServerLoad = async () => {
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