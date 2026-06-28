// src/routes/reddit-ledger/+page.server.ts
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals: { supabase } }) => {
    // ✨ Fetch the fully calculated leaderboard directly from the new RPC
    const { data: leaderboard, error } = await supabase
        .schema('lol')
        .rpc('get_reddit_leaderboard');

    if (error) {
        console.error("❌ Error fetching reddit statistics:", error);
        return { leaderboard: [] };
    }

    return {
        // The RPC already returns them perfectly sorted by current_rank!
        leaderboard: leaderboard || []
    };
};