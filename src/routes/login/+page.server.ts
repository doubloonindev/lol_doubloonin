// src/routes/login/+page.server.ts
import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals: { supabase } }) => {
    // Check if the user already has an active session
    const { data: { session } } = await supabase.auth.getSession();

    // ✨ THE FIX: Only redirect if they are a FULL user. 
    // This allows anonymous users to stay on the page so they can upgrade!
    if (session && !session.user.is_anonymous) {
        redirect(303, '/');
    }

    return {};
};

export const actions: Actions = {
    login: async ({ request, locals: { supabase } }) => {
        const formData = await request.formData();
        const email = formData.get('email') as string;
        const password = formData.get('password') as string;

        if (!email || !password) {
            return fail(400, { error: 'Please enter both an email and a password.' });
        }

        // Ask Supabase to log them in
        const { error } = await supabase.auth.signInWithPassword({ email, password });

        if (error) {
            return fail(400, { error: error.message });
        }

        // Success! Redirect them to the homepage (or dashboard)
        redirect(303, '/');
    },

    signup: async ({ request, locals: { supabase } }) => {
        const formData = await request.formData();
        const email = formData.get('email') as string;
        const password = formData.get('password') as string;

        if (!email || !password) {
            return fail(400, { error: 'Please enter both an email and a password.' });
        }

        // ✨ Check who is making this request
        const { data: { user } } = await supabase.auth.getUser();

        if (user && user.is_anonymous) {
            // 🚀 UPGRADE PROTOCOL: Attach the email/pass to the existing Guest UUID
            const { error } = await supabase.auth.updateUser({ email, password });
            
            if (error) return fail(400, { error: error.message });
            
            // Because they were already logged in as a guest, updating their user 
            // automatically converts them to a full user. Send them back to the market!
            redirect(303, '/');
        } else {
            // STANDARD PROTOCOL: Create a brand new user
            const { error } = await supabase.auth.signUp({ email, password });
            if (error) return fail(400, { error: error.message });
            
            return { success: true, message: 'Account created! Please check your email to verify your account.' };
        }
    }
};