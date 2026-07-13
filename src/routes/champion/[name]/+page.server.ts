// src/routes/champion/[name]/+page.server.ts
import { error, fail } from '@sveltejs/kit';
import type { PageServerLoad, Actions } from './$types';

export const load: PageServerLoad = async ({ params, locals: { supabase } }) => {
    const championAlias = params.name;

    const { data: champion, error: dbError } = await supabase
        .schema('lol')
        .from('champion_market_scores')
        .select('*')
        .or(`champion_alias.ilike.${championAlias},champion_name.ilike.${championAlias}`)
        .maybeSingle(); 

    if (dbError || !champion) {
        throw error(404, 'Champion not found on the market exchange.');
    }

    // ✨ UPDATED: Destructure the error object as well so we can inspect it
    const { data: historyData, error: historyError } = await supabase
        .schema('public')
        .from('price_history')
        .select('recorded_at, price')
        .eq('asset_id', champion.champion_id.toString())
        .order('recorded_at', { ascending: true });

        const { data: payoutHistoryData } = await supabase
        .schema('lol')
        .from('champion_payout_history')
        .select('recorded_at, payout')
        .eq('champion_id', champion.champion_id)
        .order('recorded_at', { ascending: true });

    // 🪵 SERVER LOGS: Look at your terminal/command prompt running `npm run dev`
    console.log(`=== 📊 PRICE HISTORY FOR CHAMPION ${champion.champion_id} ===`);
    if (historyError) {
        console.error("❌ Supabase Error:", historyError.message, historyError.details);
    } else {
        console.log(`✅ Retrieved ${historyData?.length || 0} rows from DB:`, historyData);
    }
    console.log("=================================================");

    const getRiotImageUrl = (name: string, type: 'splash' | 'icon' = 'icon') => {
        const cleanName = name.replace(/[^a-zA-Z0-9]/g, '');
        if (type === 'splash') {
            return `https://ddragon.leagueoflegends.com/cdn/img/champion/splash/${cleanName}_0.jpg`;
        }
        return `https://ddragon.leagueoflegends.com/cdn/14.10.1/img/champion/${cleanName}.png`;
    };

    const { data: { user } } = await supabase.auth.getUser();

    // Frictionless Onboarding Defaults
    let userBalance = 10000; 
    let userShares = 0;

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
            name: champion.champion_alias || champion.champion_name,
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
            
            // ✨ UPDATED: Since your SQL RPC now correctly ranks and limits to 3 natively, 
            // we can just pass the array straight through without Svelte doing any math!
            topPlayers: champion.top_players || [],
            topTeams: champion.top_teams || []
        },
        
        // ✨ NEW: Pass the history data to the Svelte page
        priceHistory: historyData || [],
        payoutHistory: payoutHistoryData || [],
        
        userFinance: {
            balance: userBalance,
            sharesOwned: userShares,
            // FORCE TRUE: Always unlock the terminal. We handle auth in the server action!
            isLoggedIn: true 
        }
    };
};

export const actions: Actions = {
    trade: async ({ request, locals: { supabase } }) => {
        const formData = await request.formData();
        const championId = parseInt(formData.get('champion_id') as string);
        const shares = parseInt(formData.get('shares') as string);
        const actionType = formData.get('action_type');

        if (!championId || shares < 1 || !actionType) {
            return fail(400, { error: "Invalid trade parameters." });
        }

        const isBuy = actionType === 'buy';

        // LAZY GUEST AUTHENTICATION
        let isGuest = true;
        const { data: { user } } = await supabase.auth.getUser();
        
        if (user && !user.is_anonymous) {
            isGuest = false; // They are a fully registered user
        } else if (!user) {
            // They just arrived from the home page. Log them in behind the scenes!
            const { error: authError } = await supabase.auth.signInAnonymously();
            if (authError) {
                console.error("Guest Auth Error:", authError);
                return fail(500, { error: "Failed to initialize market session." });
            }
        }

        const { data: response, error: dbError } = await supabase
            .schema('lol')
            .rpc('trade_champion', {
                p_champion_id: championId,
                p_shares: shares,
                p_is_buy: isBuy
            });

        if (dbError) {
            console.error("Trade Error:", dbError);
            return fail(400, { error: dbError.message });
        }

        return {
            success: true,
            isBuy,
            shares,
            isGuest, 
            transactionValue: response.transaction_value,
            newPrice: response.new_price,
            newBalance: response.new_balance,
            newShares: response.new_shares
        };
    }
};