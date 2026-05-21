// src/routes/auth/callback/+server.ts
import { redirect } from '@sveltejs/kit';
import type { RequestEvent } from './$types';

export const GET = async ({ url, locals: { supabase } }: RequestEvent) => {
    const code = url.searchParams.get('code');

    if (code) {
        // Trade the code for a secure session cookie!
        const { error } = await supabase.auth.exchangeCodeForSession(code);
        if (!error) {
            // Success! Send them to the homepage
            throw redirect(303, '/');
        }
        console.error('OAuth Error:', error.message);
    }

    // If something goes wrong, send them back to login
    throw redirect(303, '/login?error=Auth_Failed');
};