import type { PageServerLoad } from './$types';

export interface LeaderboardEntry {
    user_id: string;
    display_name: string;
    avatar_url: string | null;
    net_worth: number;
    current_streak: number;
    daily_yield?: number;
}

export const load: PageServerLoad = async ({ locals: { supabase, safeGetSession } }) => {
    const { session } = await safeGetSession();

    const { data, error } = await supabase.rpc('get_leaderboard', {
        p_limit: 50
    });

    if (error) {
        console.error('Leaderboard load error:', error);
    }

const entries: LeaderboardEntry[] = (data ?? []).map((row) => ({
        user_id: String(row.user_id),
        display_name: row.display_name || 'Anonymous Trader',
        avatar_url: row.avatar_url ?? null,
        net_worth: Number(row.net_worth ?? 0),
        current_streak: Number(row.current_streak ?? 0)
    }));

    return {
        entries,
        currentUserId: session?.user?.id ?? null
    };
};