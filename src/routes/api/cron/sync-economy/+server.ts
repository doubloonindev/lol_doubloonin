// src/routes/api/cron/sync-economy/+server.ts
import { json, type RequestEvent } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';
import { createClient } from '@supabase/supabase-js';
import type { Database } from '$lib/models/database.types';
import { sendDiscordAlert, DISCORD_COLORS } from '$lib/server/discord';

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
        console.log('🪙 Executing global economy tax sweep...');
        const startTime = performance.now();

        const { data, error } = await supabase.rpc('process_unprocessed_taxes');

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
        console.error('❌ Economy sweep failed:', error.message);
        await sendDiscordAlert({
            channel: 'database_errors',
            title: '❌ Economy Tax Sweep Failed',
            description: `**Error:** \`${error.message}\``,
            color: DISCORD_COLORS.ERROR
        });
        return json({ error: 'Economy sync failed', details: error.message }, { status: 500 });
    }
}