// src/routes/+layout.ts
import { PUBLIC_SUPABASE_URL, PUBLIC_SUPABASE_PUBLISHABLE_KEY } from '$env/static/public';
import { createBrowserClient } from '@supabase/ssr';
import type { LayoutLoad } from './$types';

export const load: LayoutLoad = async ({ fetch, data, depends }) => {
    // This tells SvelteKit to re-run this load function if the auth state changes
    depends('supabase:auth');

    // Create the browser-safe client (look how clean this is now!)
    const supabase = createBrowserClient(PUBLIC_SUPABASE_URL, PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
        global: { fetch }
    });

    // Grab the current active session
    const { data: { session } } = await supabase.auth.getSession();

    // Return them both so your +layout.svelte file can use them via $props()
    return { supabase, session };
};