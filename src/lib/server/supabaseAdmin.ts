import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { PUBLIC_SUPABASE_URL } from '$env/static/public';
import { env } from '$env/dynamic/private';
import type { Database } from '$lib/models/database.types';

let cachedAdmin: SupabaseClient<Database> | null = null;

function resolveServiceRoleKey(): string | null {
    // Check common env var names in case your deployment uses a different prefix
    const key =
        env.SUPABASE_KEY;

    return key && key.trim().length > 0 ? key.trim() : null;
}

export function getSupabaseAdmin(): SupabaseClient<Database> {
    if (cachedAdmin) return cachedAdmin;

    const serviceRoleKey = resolveServiceRoleKey();
    if (!serviceRoleKey) {
        throw new Error(
            'Missing Supabase service role key (checked SUPABASE_SERVICE_ROLE_KEY, PRIVATE_SUPABASE_SERVICE_ROLE_KEY, SUPABASE_SERVICE_KEY)'
        );
    }

    cachedAdmin = createClient<Database>(PUBLIC_SUPABASE_URL, serviceRoleKey, {
        auth: {
            persistSession: false,
            autoRefreshToken: false
        }
    });

    return cachedAdmin;
}