import { redirect, fail } from '@sveltejs/kit';
import type { PageServerLoad, Actions } from './$types';
import type { ChestContributor } from '$lib/types/market';
import { EVE_FACTION_META } from '$lib/types/eve';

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

    // 1. Fetch wallet, streaks, holdings, transactions, latest claim timestamp, and escrow payout receipts in parallel
    const [walletRes, engagementRes, holdingsRes, transactionsRes, latestClaimRes, escrowPayoutsRes] =
        await Promise.all([
            supabase.from('user_wallets').select('balance, pending_payout').eq('id', userId).single(),

            supabase
                .from('user_engagement')
                .select('current_streak, last_action_date')
                .eq('user_id', userId)
                .single(),

            supabase
                .from('user_holdings')
                .select('*')
                .eq('user_id', userId),

            supabase
                .from('user_transactions')
                .select('*')
                .eq('user_id', userId)
                .order('created_at', { ascending: false })
                .limit(50),

            supabase
                .from('user_transactions')
                .select('created_at')
                .eq('user_id', userId)
                .ilike('transaction_type', '%CLAIM%')
                .not('transaction_type', 'ilike', '%STREAK%')
                .order('created_at', { ascending: false })
                .limit(1)
                .maybeSingle(),

            supabase
                .schema('eve')
                .from('user_escrow_payouts')
                .select(`
                    id,
                    campaign_id,
                    faction_id,
                    shares_held,
                    dbln_per_share,
                    total_dbln,
                    created_at,
                    campaign:campaign_escrows (
                        fob_system_name
                    )
                `)
                .eq('user_id', userId)
                .order('created_at', { ascending: false })
                .limit(20)
        ]);

    const wallet = walletRes.data;
    const engagement = engagementRes.data || { current_streak: 0, last_action_date: null };
    const holdings = holdingsRes.data ?? [];
    const transactions = transactionsRes.data;

    let portfolio: any[] = [];
    let totalPortfolioValue = 0;
    let dailyYield = 0;
    let unindexedEarnedYield = 0;

    const holdingContributorsRaw: Array<{
        assetId: string;
        externalId: string;
        category: string;
        name: string;
        shares: number;
        dailyContribution: number;
        holdingEarned: number;
        accentColor?: string;
    }> = [];

    const nowSec = Date.now() / 1000;

    if (holdings.length > 0) {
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
                let accentColor: string | undefined;

                if (asset?.category?.includes('lol')) {
                    const champ = lolData?.find((l) => l.champion_id?.toString() === asset.external_id);
                    payout = champ?.payout || 0;
                    alias = champ?.champion_alias || asset.name;

                    const cleanName = asset.name.replace(/[^a-zA-Z0-9]/g, '') || '';
                    image = `https://ddragon.leagueoflegends.com/cdn/14.10.1/img/champion/${cleanName}.png`;
                } else if (asset?.category === 'eve_faction') {
                    payout = ratePerSec * 86400;
                    const factionMeta = EVE_FACTION_META[Number(asset.external_id)];
                    accentColor = factionMeta?.color;
                }

                const dailyContribution = h.shares * payout;

                // Separate live unindexed delta from stored accrued_pending_yield
                // so totalPendingPayout doesn't double-count what is already in dbPending.
                const liveDelta = h.shares * (liveOdometer - Number(h.entry_index || 0));
                const holdingEarned = Number(h.accrued_pending_yield || 0) + liveDelta;
                unindexedEarnedYield += liveDelta;

                holdingContributorsRaw.push({
                    assetId: h.asset_id,
                    externalId: String(asset?.external_id ?? ''),
                    category: asset?.category ?? 'unknown',
                    name: alias,
                    shares: Number(h.shares),
                    dailyContribution,
                    holdingEarned,
                    accentColor
                });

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

    // 2. Build Chest Contribution Breakdown (active holdings + unclaimed escrow payouts for owned EVE factions)
    const lastClaimMs = latestClaimRes.data?.created_at
        ? new Date(latestClaimRes.data.created_at).getTime()
        : 0;

    const lastTradeMs = (transactions ?? [])
        .filter((tx) => tx.transaction_type === 'BUY' || tx.transaction_type === 'SELL')
        .reduce((max, tx) => Math.max(max, new Date(tx.created_at).getTime()), 0);

    const hasUnclaimedTradeSinceClaim = lastTradeMs > lastClaimMs;

    const ownedCategories = Array.from(new Set(holdingContributorsRaw.map((h) => h.category)));
    const ownedEveFactionIds = new Set(
        holdingContributorsRaw
            .filter((h) => h.category === 'eve_faction')
            .map((h) => h.externalId)
    );

    const chestContributors: ChestContributor[] = [];
    const unclaimedEscrowByFaction = new Map<string, number>();

    const hasActiveActivity =
        Math.abs(totalPendingPayout) > 0.0001 ||
        holdingContributorsRaw.some((h) => h.dailyContribution !== 0);

    if (hasActiveActivity) {
        const unclaimedEscrowRows = (escrowPayoutsRes.data ?? []).filter(
            (row) =>
                new Date(row.created_at).getTime() > lastClaimMs &&
                Number(row.total_dbln) > 0 &&
                ownedEveFactionIds.has(String(row.faction_id))
        );

        for (const row of unclaimedEscrowRows) {
            const factionKey = String(row.faction_id);
            const meta = EVE_FACTION_META[row.faction_id];
            const campaign = Array.isArray(row.campaign) ? row.campaign[0] : row.campaign;
            const fobName = campaign?.fob_system_name ?? 'Unknown System';
            const sharesHeld = Number(row.shares_held);
            const perShare = Number(row.dbln_per_share);
            const amount = Number(row.total_dbln);

            unclaimedEscrowByFaction.set(
                factionKey,
                (unclaimedEscrowByFaction.get(factionKey) ?? 0) + amount
            );

            chestContributors.push({
                id: `escrow-${row.id}`,
                name: `${meta?.name ?? `Faction #${row.faction_id}`} • ${meta?.isPirate ? 'Insurgency Win' : 'Defense Refund'}`,
                category: 'eve_faction',
                sourceType: 'escrow_payout',
                dailyRate: 0,
                chestAmount: amount,
                subtitle: `${sharesHeld.toLocaleString('en-US')} ${sharesHeld === 1 ? 'share' : 'shares'} × ${perShare.toFixed(2)} DBL • FOB: ${fobName}`,
                accentColor: meta?.color
            });
        }

        for (const h of holdingContributorsRaw) {
            const escrowOffset =
                h.category === 'eve_faction' ? (unclaimedEscrowByFaction.get(h.externalId) ?? 0) : 0;
            const netEarned = h.holdingEarned - escrowOffset;

            if (Math.abs(netEarned) > 0.0001 || h.dailyContribution !== 0) {
                chestContributors.push({
                    id: `holding-${h.assetId}`,
                    name: h.name,
                    category: h.category,
                    sourceType: 'daily_yield',
                    dailyRate: h.dailyContribution,
                    chestAmount: netEarned,
                    subtitle: `${h.shares.toLocaleString('en-US')} ${h.shares === 1 ? 'share' : 'shares'}`,
                    accentColor: h.accentColor
                });
            }
        }

        // Only show residual carry-over if a trade occurred after the last claim and remains unclaimed
        const accountedTotal = chestContributors.reduce((sum, item) => sum + item.chestAmount, 0);
        const residualPending = totalPendingPayout - accountedTotal;
        if (hasUnclaimedTradeSinceClaim && Math.abs(residualPending) > 0.05) {
            chestContributors.push({
                id: 'settled-positions',
                name: 'Settled Positions',
                sourceType: 'daily_yield',
                dailyRate: 0,
                chestAmount: residualPending,
                subtitle: 'Historical carry-over offset by active yield'
            });
        }
    }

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
        hasTradedToday,
        hasUnclaimedTradeSinceClaim,
        chestContributors,
        ownedCategories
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