// src/routes/login/+page.server.ts
import { fail, redirect } from '@sveltejs/kit';
import type { Actions } from './$types';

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

        // Ask Supabase to register them
        const { error } = await supabase.auth.signUp({ email, password });

        if (error) {
            return fail(400, { error: error.message });
        }

        // Return a success message to the frontend
        return { success: true, message: 'Account created! Please check your email to verify your account.' };
    }
};