import { PUBLIC_SUPABASE_URL, PUBLIC_SUPABASE_PUBLISHABLE_KEY } from '$env/static/public';
import { createBrowserClient } from '@supabase/ssr';
import type { LayoutLoad } from './$types';

export const load: LayoutLoad = async ({ fetch, data, depends }) => {
    depends('supabase:auth');
    depends('app:wallet'); 

    const supabase = createBrowserClient(PUBLIC_SUPABASE_URL, PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
        global: { fetch }
    });

    const { data: { session } } = await supabase.auth.getSession();

    if (!session) {
        return { supabase, session, wallet: null, dailyIncome: 0 };
    }

    // Call our new consolidated RPC function
    const { data: stats, error } = await supabase
        .rpc('get_user_dashboard_stats', { p_user_id: session.user.id });

    if (error) {
        console.error("❌ Failed to fetch dashboard stats:", error);
        return {
            supabase,
            session,
            wallet: { balance: 0, pending_payout: 0 },
            dailyIncome: 0
        };
    }

    return {
        supabase,
        session,
        wallet: {
            balance: stats.balance,
            pending_payout: stats.pending_payout
        },
        dailyIncome: stats.daily_income
    };
};