// src/routes/me/+page.server.ts
import { redirect, fail } from '@sveltejs/kit';
import type { PageServerLoad, Actions } from './$types';

export const load: PageServerLoad = async ({ locals: { supabase } }) => {
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
        throw redirect(303, '/login');
    }

    const userId = user.id;

    // 1. Fetch liquid balance and pending vault
    const { data: wallet } = await supabase
        .from('user_wallets')
        .select('balance, pending_payout')
        .eq('id', userId)
        .single();

    // ✨ ADDED: Fetch engagement data (streaks)
    const { data: engagementData } = await supabase
        .from('user_engagement')
        .select('current_streak, last_action_date')
        .eq('user_id', userId)
        .single();

    // Fallback if they are a brand new player and don't have a row yet
    const engagement = engagementData || { current_streak: 0, last_action_date: null };

    // 2. Fetch user holdings
    const { data: holdings } = await supabase
        .from('user_holdings')
        .select('*')
        .eq('user_id', userId);

    let portfolio: any[] = [];
    let totalPortfolioValue = 0;
    let dailyYield = 0;
    let unindexedEarnedYield = 0;

    const nowSec = Date.now() / 1000;

    if (holdings && holdings.length > 0) {
        const assetIds = holdings.map(h => h.asset_id);

        const { data: assets } = await supabase
            .from('market_assets')
            .select('asset_id, external_id, category, name, current_price, cumulative_yield_per_share, payout_rate_per_second, odometer_last_updated_at')
            .in('asset_id', assetIds);

        const externalIds = assets?.map(a => a.external_id) || [];

        const { data: lolData } = await supabase
            .schema('lol')
            .from('champion_market_30d_aggregated')
            .select('champion_id, champion_alias, payout')
            .in('champion_id', externalIds);

        if (assets) {
            portfolio = holdings.map(h => {
                const asset = assets.find(a => a.asset_id === h.asset_id);
                const currentPrice = asset?.current_price || 0;
                
                const baseOdometer = Number(asset?.cumulative_yield_per_share || 0);
                const ratePerSec = Number(asset?.payout_rate_per_second || 0);
                const lastUpdatedSec = new Date(asset?.odometer_last_updated_at || 0).getTime() / 1000;
                const elapsedSec = Math.max(0, nowSec - lastUpdatedSec);
                const liveOdometer = baseOdometer + (ratePerSec * elapsedSec);

                let payout = 0;
                let alias = asset?.name || 'Unknown';
                let image = 'https://via.placeholder.com/150?text=Asset';

                if (asset?.category?.includes('lol')) {
                    const champ = lolData?.find(l => l.champion_id.toString() === asset.external_id);
                    payout = champ?.payout || 0;
                    alias = champ?.champion_alias || asset.name;

                    const cleanName = asset.name.replace(/[^a-zA-Z0-9]/g, '') || '';
                    image = `https://ddragon.leagueoflegends.com/cdn/14.10.1/img/champion/${cleanName}.png`;
                }

                const dailyContribution = h.shares * payout;
                const holdingEarned = h.shares * (liveOdometer - Number(h.entry_index || 0));
                unindexedEarnedYield += holdingEarned;

                return {
                    id: h.asset_id,
                    name: asset?.name || 'Unknown',
                    alias,
                    image,
                    shares: h.shares,
                    avgBuyPrice: Number(h.average_buy_price).toFixed(2),
                    currentPrice,
                    totalValue: h.shares * currentPrice,
                    payout,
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

    // ✨ ADDED: Check if the user has executed a trade today (UTC time)
    const todayStr = new Date().toISOString().split('T')[0];
    const hasTradedToday = transactions?.some(tx => 
        (tx.transaction_type === 'BUY' || tx.transaction_type === 'SELL') && 
        tx.created_at.startsWith(todayStr)
    ) || false;

    const actualBalance = wallet?.balance || 0;
    const dbPending = Number(wallet?.pending_payout || 0);
    const totalPendingPayout = dbPending + unindexedEarnedYield;

    return {
        profile: {
            email: user.email,
            balance: actualBalance,
            portfolioValue: totalPortfolioValue,
            netWorth: actualBalance + totalPortfolioValue,
            dailyYield,
            pendingPayout: totalPendingPayout,
            portfolio,
            transactions: transactions || []
        },
        // ✨ ADDED: Export engagement state to the frontend
        engagement,
        hasTradedToday
    };
};

export const actions: Actions = {
    redeem: async ({ locals: { supabase } }) => {
        const { data: response, error: dbError } = await supabase.rpc('claim_yield');

        if (dbError) {
            console.error('Claim Error:', dbError);
            return fail(400, { error: dbError.message });
        }

        return {
            success: true,
            claimedAmount: response.claimed_amount,
            newPending: response.new_pending,
            newBalance: response.new_balance
        };
    },

    // ✨ ADDED: Action to claim the daily streak bonus
    claimStreak: async ({ locals: { supabase } }) => {
        const { data: response, error: dbError } = await supabase.rpc('claim_streak_bonus');

        if (dbError) {
            console.error('Streak Claim Error:', dbError);
            return fail(400, { error: dbError.message });
        }

        return {
            success: true,
            bonusAmount: response.bonus_amount,
            newStreak: response.new_streak,
            newBalance: response.new_balance
        };
    },

    logout: async ({ locals: { supabase } }) => {
        await supabase.auth.signOut();
        redirect(303, '/');
    }
};