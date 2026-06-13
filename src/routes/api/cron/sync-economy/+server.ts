// src/routes/api/cron/sync-economy/+server.ts
import { json, type RequestEvent } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';
import { createClient } from '@supabase/supabase-js';

if (!env.SUPABASE_URL || !env.SUPABASE_KEY) {
    throw new Error('Missing Supabase environment variables in .env');
}

const supabase = createClient(env.SUPABASE_URL, env.SUPABASE_KEY);

export async function GET({ request }: RequestEvent) {
    const authHeader = request.headers.get('Authorization');

    // Protect your endpoint using the same cron secret
    if (authHeader !== `Bearer ${env.CRON_SECRET}`) {
        return json({ error: 'Unauthorized' }, { status: 401 });
    }

    try {
        console.log("🪙 Executing global economy tax sweep...");
        const startTime = performance.now();

        // Fire your highly optimized database function
        const { data, error } = await supabase.rpc('process_global_taxes');

        if (error) throw error;

        const endTime = performance.now();
        const executionTimeMs = Math.round(endTime - startTime);

        console.log(`✅ Economy updated successfully in ${executionTimeMs}ms:`, data);

        return json({
            success: true,
            executionTimeMs,
            details: data
        });

    } catch (error: any) {
        console.error("❌ Economy sweep failed:", error.message);
        return json({ error: 'Economy sync failed', details: error.message }, { status: 500 });
    }
}