// src/routes/me/+page.server.ts
import { redirect, fail } from '@sveltejs/kit';
import type { PageServerLoad, Actions } from './$types';

export const load: PageServerLoad = async ({ locals: { supabase } }) => {
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
        throw redirect(303, '/login');
    }

    const userId = user.id;

    // 1. Fetch liquid balance and pending vault (last_checkpoint is removed)
    const { data: wallet } = await supabase
        .from('user_wallets')
        .select('balance, pending_payout')
        .eq('id', userId)
        .single();

    // 2. Fetch user holdings (including entry_index for accumulator math)
    const { data: holdings } = await supabase
        .from('user_holdings')
        .select('*')
        .eq('user_id', userId);

    let portfolio: any[] = [];
    let totalPortfolioValue = 0;
    let dailyYield = 0;
    let unindexedEarnedYield = 0;

    // 3. Build Portfolio & Calculate Real-Time Accumulator Yield
    if (holdings && holdings.length > 0) {
        const assetIds = holdings.map(h => h.asset_id);

        // ✨ FIX 1: Add cumulative_yield_per_share to the universal assets query
        const { data: assets } = await supabase
            .from('market_assets')
            .select('asset_id, external_id, category, name, current_price, cumulative_yield_per_share')
            .in('asset_id', assetIds);

        const externalIds = assets?.map(a => a.external_id) || [];

        // ✨ FIX 2: Remove the odometer from the game-specific query (it's dead data now)
        const { data: lolData } = await supabase
            .schema('lol')
            .from('champion_market_30d_aggregated')
            .select('champion_id, champion_alias, payout')
            .in('champion_id', externalIds);

        if (assets) {
            portfolio = holdings.map(h => {
                const asset = assets.find(a => a.asset_id === h.asset_id);
                const currentPrice = asset?.current_price || 0;
                
                // ✨ FIX 3: Pull the live odometer directly from the universal asset
                const currentOdometer = Number(asset?.cumulative_yield_per_share || 0);

                let payout = 0;
                let alias = asset?.name || 'Unknown';
                let image = '';

                if (asset?.category?.includes('lol')) {
                    const champ = lolData?.find(l => l.champion_id.toString() === asset.external_id);
                    payout = champ?.payout || 0;
                    alias = champ?.champion_alias || asset.name;

                    const cleanName = asset.name.replace(/[^a-zA-Z0-9]/g, '') || '';
                    image = `https://ddragon.leagueoflegends.com/cdn/14.10.1/img/champion/${cleanName}.png`;
                } else {
                    image = 'https://via.placeholder.com/150?text=Asset';
                }

                const totalValue = h.shares * currentPrice;
                const dailyContribution = h.shares * payout;

                // Accumulator Math: (Current Odometer - Entry Index) * Shares
                const holdingEarned = h.shares * Math.max(0, currentOdometer - Number(h.entry_index || 0));
                unindexedEarnedYield += holdingEarned;

                return {
                    id: h.asset_id,
                    name: asset?.name || 'Unknown',
                    alias,
                    image,
                    shares: h.shares,
                    avgBuyPrice: Number(h.average_buy_price).toFixed(2),
                    currentPrice,
                    totalValue,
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

    const actualBalance = wallet?.balance || 0;
    const dbPending = Number(wallet?.pending_payout || 0);
    const totalPendingPayout = Math.max(0, dbPending + unindexedEarnedYield);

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
        }
    };
};

export const actions: Actions = {
    redeem: async ({ locals: { supabase } }) => {
        // Calls the claim_yield RPC function
        const { data: response, error: dbError } = await supabase.rpc('claim_yield');

        if (dbError) {
            console.error('Claim Error:', dbError);
            return fail(400, { error: dbError.message });
        }

        return {
            success: true,
            claimedAmount: response.claimed_amount
        };
    },

    logout: async ({ locals: { supabase } }) => {
        await supabase.auth.signOut();
        redirect(303, '/');
    }
};