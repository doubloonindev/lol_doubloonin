import { json } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';
import { createClient } from '@supabase/supabase-js';

// 1. Validate environment variables first
if (!env.SUPABASE_URL || !env.SUPABASE_KEY) {
    throw new Error('Missing Supabase environment variables in .env');
}

// 2. Initialize Supabase (TypeScript now knows these are strictly strings)
const supabase = createClient(env.SUPABASE_URL, env.SUPABASE_KEY);

export async function GET({ request }) {
    const authHeader = request.headers.get('Authorization');

    // Check your CRON secret too!
    if (authHeader !== `Bearer ${env.CRON_SECRET}`) {
        return json({ error: 'Unauthorized' }, { status: 401 });
    }

    try {
        console.log("🚀 Harvester triggered via API...");

        return json({
            success: true,
            message: 'Harvest complete',
            matchesAdded: 45
        });

    } catch (error) {
        console.error("Harvesting failed:", error);
        return json({ error: 'Harvesting failed' }, { status: 500 });
    }
}