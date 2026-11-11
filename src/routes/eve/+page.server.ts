// src/routes/eve/+page.server.ts
import { error } from '@sveltejs/kit';
import { createClient } from '@supabase/supabase-js';
import { env } from '$env/dynamic/private';

const supabase = createClient(env.SUPABASE_URL, env.SUPABASE_KEY);

export async function load() {
    const { data: warzoneSystems, error: dbError } = await supabase
        .schema('eve')
        .from('warzone_systems')
        .select('*');

    if (dbError) {
        console.error('Failed to fetch warzone systems:', dbError);
        throw error(500, 'Database error');
    }

    return {
        warzoneSystems
    };
}