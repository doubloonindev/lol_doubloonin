// src/routes/me/+page.server.ts
import { redirect, fail } from '@sveltejs/kit';
import type { PageServerLoad, Actions } from './$types';

export const load: PageServerLoad = async ({ locals: { supabase } }) => {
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
    
 // 4. Build Portfolio using the Universal Market Structure
    if (holdings && holdings.length > 0) {
        // These are now true UUIDs from your updated table!
        const assetIds = holdings.map(h => h.asset_id);

        // Fetch universal details from public.market_assets using UUID
        const { data: assets } = await supabase
            .from('market_assets')
            .select('asset_id, external_id, category, name, current_price')
            .in('asset_id', assetIds);

        // Extract the external_ids (e.g., '64') to fetch game-specific yields
        const externalIds = assets?.map(a => a.external_id) || [];

        // Fetch dynamic payouts from game-specific schemas
        const { data: lolPayouts } = await supabase
            .schema('lol')
            .from('champion_market_30d_aggregated')
            .select('champion_id, champion_alias, payout')
            .in('champion_id', externalIds);

        if (assets) {
            portfolio = holdings.map(h => {
                // Match perfectly on the new UUID
                const asset = assets.find(a => a.asset_id === h.asset_id); 
                const currentPrice = asset?.current_price || 0;
                
                let payout = 0;
                let alias = asset?.name || 'Unknown';
                let image = '';

                if (asset?.category?.includes('lol')) {
                    // Match on external_id for League-specific data
                    const lolData = lolPayouts?.find(l => l.champion_id.toString() === asset.external_id);
                    payout = lolData?.payout || 0;
                    alias = lolData?.champion_alias || asset.name;
                    
                    const cleanName = asset.name.replace(/[^a-zA-Z0-9]/g, '') || '';
                    image = `https://ddragon.leagueoflegends.com/cdn/14.10.1/img/champion/${cleanName}.png`;
                } else {
                    image = 'https://via.placeholder.com/150?text=Asset';
                }

                const totalValue = h.shares * currentPrice;
                const dailyContribution = h.shares * payout;

                return {
                    id: h.asset_id, // The UUID
                    name: asset?.name || 'Unknown',
                    alias: alias,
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
    
    logout: async ({ locals: { supabase } }) => {
        await supabase.auth.signOut();
        redirect(303, '/');
    }
};