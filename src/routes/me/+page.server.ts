// src/routes/me/+page.server.ts
import { redirect, fail } from '@sveltejs/kit';
import type { PageServerLoad, Actions } from './$types';

export const load: PageServerLoad = async ({ locals: { supabase } }) => {
    // ... (Your existing load function stays exactly the same) ...
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
        throw redirect(303, '/login');
    }

    const userId = user.id;

    // 2. Fetch liquid Doubloons
    const { data: wallet } = await supabase
        .from('user_wallets')
        .select('balance, pending_payout, last_checkpoint')
        .eq('id', userId)
        .single();

    // 3. Fetch what they own
    const { data: holdings } = await supabase
        .from('user_holdings')
        .select('*')
        .eq('user_id', userId);

    let portfolio: any[] = [];
    let totalPortfolioValue = 0;
    let dailyYield = 0;
    
    // 4. Build Portfolio
    if (holdings && holdings.length > 0) {
        const championIds = holdings.map(h => h.champion_id);

        const { data: champions } = await supabase
            .schema('lol')
            .from('champion_market_scores')
            .select('champion_id, champion_name, champion_alias, price, payout')
            .in('champion_id', championIds);

        if (champions) {
            portfolio = holdings.map(h => {
                const champ = champions.find(c => c.champion_id === h.champion_id);
                const currentPrice = champ?.price || 0;
                const payout = champ?.payout || 0;

                const totalValue = h.shares * currentPrice;
                const dailyContribution = h.shares * payout;

                const cleanName = champ?.champion_name.replace(/[^a-zA-Z0-9]/g, '') || '';
                const image = `https://ddragon.leagueoflegends.com/cdn/14.10.1/img/champion/${cleanName}.png`;

                return {
                    id: h.champion_id,
                    name: champ?.champion_name || 'Unknown',
                    alias: champ?.champion_alias || champ?.champion_name || 'Unknown',
                    image,
                    shares: h.shares,
                    avgBuyPrice: Number(h.average_buy_price).toFixed(2),
                    currentPrice,
                    totalValue,
                    dailyContribution
                };
            });

            totalPortfolioValue = portfolio.reduce((sum, item) => sum + item.totalValue, 0);
            dailyYield = portfolio.reduce((sum, item) => sum + item.dailyContribution, 0);
        }
    }

    portfolio.sort((a, b) => b.totalValue - a.totalValue);

    const { data: transactions } = await supabase
        .from('user_transactions')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(50);

    const lastCheckpoint = new Date(wallet?.last_checkpoint || new Date()).getTime();
    const secondsElapsed = (Date.now() - lastCheckpoint) / 1000;

    const MAX_OFFLINE_SECONDS = 10 * 24 * 60 * 60;
    const isCapped = secondsElapsed >= MAX_OFFLINE_SECONDS;
    const cappedSeconds = Math.min(secondsElapsed, MAX_OFFLINE_SECONDS);

    const offlineEarnings = (dailyYield / 86400) * cappedSeconds;
    const dbPending = Number(wallet?.pending_payout || 0);

    const actualBalance = wallet?.balance || 0;
    let actualPendingPayout = dbPending + offlineEarnings;

    if (actualPendingPayout < 0) {
        actualPendingPayout = Math.max(-100, actualPendingPayout);
    }
    
    return {
        profile: {
            email: user.email,
            balance: actualBalance,
            portfolioValue: totalPortfolioValue,
            netWorth: actualBalance + totalPortfolioValue,
            dailyYield: dailyYield,
            pendingPayout: actualPendingPayout,
            portfolio,
            isCapped,
            transactions: transactions || [] 
        }
    };
};

export const actions: Actions = {
    redeem: async ({ locals: { supabase } }) => {
        const { data: response, error: dbError } = await supabase.rpc('claim_payout');

        if (dbError) {
            console.error("Claim Error:", dbError);
            return fail(400, { error: dbError.message });
        }

        return {
            success: true,
            claimedAmount: response.claimed_amount,
            newBalance: response.new_balance,
            newPending: response.new_pending
        };
    },
    
    // ✨ NEW: The secure server-side logout action
    logout: async ({ locals: { supabase } }) => {
        await supabase.auth.signOut();
        redirect(303, '/');
    }
};