// src/routes/champion/[name]/+page.server.ts
import { error, fail } from '@sveltejs/kit';
import type { PageServerLoad, Actions } from './$types';

export const load: PageServerLoad = async ({ params, locals: { supabase } }) => {
    // 1. Extract and decode the champion name from the URL
    const championName = decodeURIComponent(params.name);

    // 2. Fetch the specific champion from the database by NAME or ALIAS
// 2. Fetch the specific champion from the database strictly by ALIAS
    const { data: champion, error: dbError } = await supabase
        .schema('lol')
        .from('champion_market_scores')
        .select('*')
        .ilike('champion_alias', championName) 
        .single();

    if (dbError || !champion) {
        console.error("Failed to fetch champion:", dbError);
        throw error(404, 'Champion not found in the market data.');
    }

    // This strictly uses the raw API name from the database, so your images never break!
    const getRiotImageUrl = (name: string, type: 'splash' | 'icon' = 'icon') => {
        const cleanName = name.replace(/[^a-zA-Z0-9]/g, '');
        if (type === 'splash') {
            return `https://ddragon.leagueoflegends.com/cdn/img/champion/splash/${cleanName}_0.jpg`;
        }
        return `https://ddragon.leagueoflegends.com/cdn/14.10.1/img/champion/${cleanName}.png`;
    };

    // 3. Get the current user session securely
    const { data: { user } } = await supabase.auth.getUser();

    let userBalance = 0;
    let userShares = 0;

    // 4. If they are logged in, fetch their specific financial data
    if (user) {
        const { data: wallet } = await supabase
            .from('user_wallets')
            .select('balance')
            .eq('id', user.id)
            .single();

        if (wallet) userBalance = wallet.balance;

        const { data: holding } = await supabase
            .from('user_holdings')
            .select('shares')
            .eq('user_id', user.id)
            .eq('champion_id', champion.champion_id)
            .single();

        if (holding) userShares = holding.shares;
    }

    return {
        champion: {
            id: champion.champion_id.toString(),
            name: champion.champion_alias,
            icon: getRiotImageUrl(champion.champion_name, 'icon'),
            splash: getRiotImageUrl(champion.champion_name, 'splash'),
            ladderScore: champion.ladder_market_score || 0,
            proScore: champion.pro_market_score || 0,
            payout: champion.payout || 0,
            picks: champion.pick_count || 0,
            bans: champion.ban_count || 0,
            wins: champion.win_count || 0,
            losses: champion.loss_count || 0,
            price: champion.price || 0,
            topPlayers: (champion.top_players || [])
                .sort((a: any, b: any) => (b.points || 0) - (a.points || 0))
                .slice(0, 3),
                topTeams: (champion.top_teams || [])
                .sort((a: any, b: any) => (b.points || 0) - (a.points || 0))
                .slice(0, 3)
        },
        userFinance: {
            balance: userBalance,
            sharesOwned: userShares,
            isLoggedIn: !!user
        }
    };
};


export const actions: Actions = {
    trade: async ({ request, locals: { supabase } }) => {
        // 1. Grab the form data submitted by the client
        const formData = await request.formData();
        const championId = parseInt(formData.get('champion_id') as string);
        const shares = parseInt(formData.get('shares') as string);
        const actionType = formData.get('action_type'); // 'buy' or 'sell'

        if (!championId || shares < 1 || !actionType) {
            return fail(400, { error: "Invalid trade parameters." });
        }

        const isBuy = actionType === 'buy';

        // 2. Call the RPC function using the secure server-side client in the 'lol' schema
        const { data: response, error: dbError } = await supabase
            .schema('lol')
            .rpc('trade_champion', {
                p_champion_id: championId,
                p_shares: shares,
                p_is_buy: isBuy
            });

        // 3. Handle failures
        if (dbError) {
            console.error("Trade Error:", dbError);
            return fail(400, { error: dbError.message });
        }

        // 4. Return the success data back to the frontend
        return {
            success: true,
            isBuy,
            shares,
            transactionValue: response.transaction_value,
            newPrice: response.new_price,
            newBalance: response.new_balance,
            newShares: response.new_shares
        };
    }
};