// src/routes/me/+page.server.ts
import { redirect, fail } from '@sveltejs/kit';
import type { PageServerLoad, Actions } from './$types';

interface ClaimYieldResult {
    claimed_amount: number;
    new_pending: number;
    new_balance: number;
}

interface ClaimStreakResult {
    bonus_amount: number;
    new_streak: number;
    new_balance: number;
}

export const load: PageServerLoad = async ({ locals: { supabase } }) => {
    const {
        data: { user }
    } = await supabase.auth.getUser();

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

    // Fetch engagement data (streaks)
    const { data: engagementData } = await supabase
        .from('user_engagement')
        .select('current_streak, last_action_date')
        .eq('user_id', userId)
        .single();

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
        const assetIds = holdings.map((h) => h.asset_id);

        const { data: assets } = await supabase
            .from('market_assets')
            .select(
                'asset_id, external_id, category, name, current_price, cumulative_yield_per_share, payout_rate_per_second, odometer_last_updated_at'
            )
            .in('asset_id', assetIds);

        const lolExternalIds = (assets ?? [])
            .filter((a) => a.category === 'lol_champion')
            .map((a) => Number(a.external_id))
            .filter((id) => !Number.isNaN(id));

        const { data: lolData } =
            lolExternalIds.length > 0
                ? await supabase
                      .schema('lol')
                      .from('champion_market_30d_aggregated')
                      .select('champion_id, champion_alias, payout')
                      .in('champion_id', lolExternalIds)
                : { data: [] };

        if (assets) {
            portfolio = holdings.map((h) => {
                const asset = assets.find((a) => a.asset_id === h.asset_id);
                const currentPrice = asset?.current_price || 0;

                const baseOdometer = Number(asset?.cumulative_yield_per_share || 0);
                const ratePerSec = Number(asset?.payout_rate_per_second || 0);
                const lastUpdatedSec = new Date(asset?.odometer_last_updated_at || 0).getTime() / 1000;
                const elapsedSec = Math.max(0, nowSec - lastUpdatedSec);
                const liveOdometer = baseOdometer + ratePerSec * elapsedSec;

                let payout = 0;
                let alias = asset?.name || 'Unknown';
                let image = 'https://via.placeholder.com/150?text=Asset';

                if (asset?.category?.includes('lol')) {
                    const champ = lolData?.find((l) => l.champion_id?.toString() === asset.external_id);
                    payout = champ?.payout || 0;
                    alias = champ?.champion_alias || asset.name;

                    const cleanName = asset.name.replace(/[^a-zA-Z0-9]/g, '') || '';
                    image = `https://ddragon.leagueoflegends.com/cdn/14.10.1/img/champion/${cleanName}.png`;
                } else if (asset?.category === 'eve_faction') {
                    payout = ratePerSec * 86400;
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

    const todayStr = new Date().toISOString().split('T')[0];
    const hasTradedToday =
        transactions?.some(
            (tx) =>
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
        engagement,
        hasTradedToday
    };
};

export const actions: Actions = {
    redeem: async ({ locals: { supabase } }) => {
        const { data: response, error: dbError } = await supabase.rpc('claim_yield');

        if (dbError || !response) {
            console.error('Claim Error:', dbError);
            return fail(400, { error: dbError?.message ?? 'Failed to claim yield.' });
        }

        const result = response as unknown as ClaimYieldResult;

        return {
            success: true,
            claimedAmount: result.claimed_amount,
            newPending: result.new_pending,
            newBalance: result.new_balance
        };
    },

    claimStreak: async ({ locals: { supabase } }) => {
        const { data: response, error: dbError } = await supabase.rpc('claim_streak_bonus');

        if (dbError || !response) {
            console.error('Streak Claim Error:', dbError);
            return fail(400, { error: dbError?.message ?? 'Failed to claim streak bonus.' });
        }

        const result = response as unknown as ClaimStreakResult;

        return {
            success: true,
            bonusAmount: result.bonus_amount,
            newStreak: result.new_streak,
            newBalance: result.new_balance
        };
    },

    logout: async ({ locals: { supabase } }) => {
        await supabase.auth.signOut();
        redirect(303, '/');
    }
};