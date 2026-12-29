// src/routes/me/+page.server.ts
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

    // Inside load(), update the Promise.all:
const [walletRes, engagementRes, holdingsRes, transactionsRes, unclaimedEscrowRes, userProfileRes] =
    await Promise.all([
        supabase.from('user_wallets').select('balance, pending_payout').eq('id', userId).single(),

        supabase
            .from('user_engagement')
            .select('current_streak, last_action_date')
            .eq('user_id', userId)
            .single(),

        supabase.from('user_holdings').select('*').eq('user_id', userId),

        supabase
            .from('user_transactions')
            .select('*')
            .eq('user_id', userId)
            .order('created_at', { ascending: false })
            .limit(50),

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
                remaining_dbln,
                created_at,
                campaign:campaign_escrows (
                    fob_system_name
                )
            `)
            .eq('user_id', userId)
            .is('claimed_at', null)
            .order('created_at', { ascending: false }),

        supabase
            .from('user_profiles')
            .select('display_name, avatar_url')
            .eq('user_id', userId)
            .single()
    ]);

const userProfile = userProfileRes.data;
    const wallet = walletRes.data;
    const engagement = engagementRes.data || { current_streak: 0, last_action_date: null };
    const holdings = holdingsRes.data ?? [];
    const transactions = transactionsRes.data ?? [];
    const unclaimedEscrowRows = unclaimedEscrowRes.data ?? [];

    const portfolio: any[] = [];
    const chestContributors: ChestContributor[] = [];
    const ownedCategorySet = new Set<string>();

    let totalPortfolioValue = 0;
    let dailyYield = 0;
    let holdingsPendingTotal = 0;
    let unindexedEarnedYield = 0;

    const nowMs = Date.now();

    // 2. Process real holdings (shares > 0 go to portfolio + chest; shares === 0 with accrued yield go to chest only)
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
            for (const h of holdings) {
                const asset = assets.find((a) => a.asset_id === h.asset_id);
                const shares = Number(h.shares || 0);
                const currentPrice = Number(asset?.current_price || 0);
                const category = asset?.category ?? 'unknown';

                const baseOdometer = Number(asset?.cumulative_yield_per_share || 0);
                const ratePerSec = Number(asset?.payout_rate_per_second || 0);
                const lastUpdatedMs = asset?.odometer_last_updated_at
                    ? new Date(asset.odometer_last_updated_at).getTime()
                    : nowMs;
                const elapsedSec = Math.max(0, (nowMs - lastUpdatedMs) / 1000);
                const liveOdometer = baseOdometer + ratePerSec * elapsedSec;

                let payout = 0;
                let alias = asset?.name || 'Unknown';
                let accentColor: string | undefined;

                if (category.includes('lol')) {
                    const champ = lolData?.find((l) => l.champion_id?.toString() === asset?.external_id);
                    payout = Number(champ?.payout || 0);
                    alias = champ?.champion_alias || asset?.name || 'Unknown';
                } else if (category === 'eve_faction') {
                    payout = ratePerSec * 86400;
                    const factionMeta = EVE_FACTION_META[Number(asset?.external_id)];
                    accentColor = factionMeta?.color;
                }

                const dailyContribution = shares * payout;
                const liveDelta =
                    shares > 0 ? shares * (liveOdometer - Number(h.entry_index || 0)) : 0;
                const holdingEarned = Number(h.accrued_pending_yield || 0) + liveDelta;

                unindexedEarnedYield += liveDelta;
                holdingsPendingTotal += holdingEarned;

                if (shares > 0) {
                    ownedCategorySet.add(category);

                    const totalValue = shares * currentPrice;
                    totalPortfolioValue += totalValue;
                    dailyYield += dailyContribution;

                    portfolio.push({
                        id: h.asset_id,
                        name: asset?.name || 'Unknown',
                        alias,
                        category,
                        shares,
                        avgBuyPrice: Number(h.average_buy_price || 0),
                        currentPrice,
                        totalValue,
                        payout,
                        dailyContribution
                    });

                    if (Math.abs(holdingEarned) > 0.0001 || dailyContribution !== 0) {
                        chestContributors.push({
                            id: `holding-${h.asset_id}`,
                            name: alias,
                            category,
                            sourceType: 'daily_yield',
                            dailyRate: dailyContribution,
                            chestAmount: holdingEarned,
                            subtitle: `${shares.toLocaleString('en-US')} ${shares === 1 ? 'share' : 'shares'}`,
                            accentColor
                        });
                    }
                } else if (Math.abs(holdingEarned) > 0.0001) {
                    // Real sold-out holding awaiting next claim (automatically removed by claim_yield)
                    chestContributors.push({
                        id: `settled-${h.asset_id}`,
                        name: alias,
                        category,
                        sourceType: 'daily_yield',
                        dailyRate: 0,
                        chestAmount: holdingEarned,
                        subtitle: 'Sold position • unclaimed yield',
                        accentColor
                    });
                }
            }
        }
    }

    portfolio.sort((a, b) => b.totalValue - a.totalValue);

    // 3. Append real unclaimed escrow receipts (independent of holding yield, no offset subtraction)
    let escrowPendingTotal = 0;

    for (const row of unclaimedEscrowRows) {
        const remaining = Number(row.remaining_dbln || 0);
        if (Math.abs(remaining) <= 0.0001) continue;

        escrowPendingTotal += remaining;

        const meta = EVE_FACTION_META[row.faction_id];
        const campaign = Array.isArray(row.campaign) ? row.campaign[0] : row.campaign;
        const fobName = campaign?.fob_system_name ?? 'Unknown System';
        const sharesHeld = Number(row.shares_held);
        const perShare = Number(row.dbln_per_share);

        chestContributors.push({
            id: `escrow-${row.id}`,
            name: `${meta?.name ?? `Faction #${row.faction_id}`} • ${meta?.isPirate ? 'Insurgency Win' : 'Defense Refund'}`,
            category: 'eve_faction',
            sourceType: 'escrow_payout',
            dailyRate: 0,
            chestAmount: remaining,
            subtitle: `${sharesHeld.toLocaleString('en-US')} ${sharesHeld === 1 ? 'share' : 'shares'} × ${perShare.toFixed(2)} DBL • FOB: ${fobName}`,
            accentColor: meta?.color
        });
    }

    // 4. Derive Pending Ledger directly from the exact same formula sync_user_yield / claim_yield enforce
    const totalPendingPayout = holdingsPendingTotal + escrowPendingTotal;
    const dbPendingPlusLive = Number(wallet?.pending_payout || 0) + unindexedEarnedYield;

    // Diagnostic log only (catches pre-migration wallet drift without injecting synthetic UI rows)
    if (Math.abs(dbPendingPlusLive - totalPendingPayout) > 0.05) {
        console.warn('[me] wallet pending_payout pre-sync drift detected', {
            userId,
            dbPendingPlusLive,
            totalPendingPayout,
            drift: dbPendingPlusLive - totalPendingPayout
        });
    }

    const todayStr = new Date().toISOString().split('T')[0];
    const hasTradedToday = transactions.some(
        (tx) =>
            (tx.transaction_type === 'BUY' || tx.transaction_type === 'SELL') &&
            tx.created_at.startsWith(todayStr)
    );

    const actualBalance = Number(wallet?.balance || 0);

    return {
    profile: {
        email: user.email,
        isAnonymous: user.is_anonymous ?? false,
        displayName: userProfile?.display_name ?? (user.is_anonymous ? 'Guest Captain' : user.email?.split('@')[0] ?? 'Captain'),
        avatarUrl: userProfile?.avatar_url ?? null,
        balance: actualBalance,
        portfolioValue: totalPortfolioValue,
        netWorth: actualBalance + totalPortfolioValue,
        dailyYield,
        pendingPayout: totalPendingPayout,
        portfolio,
        transactions
    },
    engagement,
    hasTradedToday,
    chestContributors,
    ownedCategories: Array.from(ownedCategorySet)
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

    updateProfile: async ({ request, locals: { supabase } }) => {
    const {
        data: { user }
    } = await supabase.auth.getUser();

    if (!user) {
        return fail(401, { error: 'You must be logged in to update your profile.' });
    }

    const formData = await request.formData();
    const rawName = String(formData.get('display_name') ?? '').trim();
    const rawAvatar = String(formData.get('avatar_url') ?? '').trim();

    if (rawName.length < 2 || rawName.length > 24) {
        return fail(400, { error: 'Display name must be between 2 and 24 characters.' });
    }

    let avatarUrl: string | null = null;
    if (rawAvatar.length > 0) {
        try {
            const parsed = new URL(rawAvatar);
            if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
                return fail(400, { error: 'Avatar URL must start with https:// or http://.' });
            }
            avatarUrl = parsed.toString();
        } catch {
            return fail(400, { error: 'Please enter a valid image URL.' });
        }
    }

    const { error: updateError } = await supabase
        .from('user_profiles')
        .update({
            display_name: rawName,
            avatar_url: avatarUrl
        })
        .eq('user_id', user.id);

    if (updateError) {
        if (updateError.code === '23505') {
            return fail(400, { error: 'That display name is already claimed by another captain.' });
        }
        console.error('Profile Update Error:', updateError);
        return fail(400, { error: updateError.message || 'Failed to update profile.' });
    }

    return {
        success: true,
        displayName: rawName,
        avatarUrl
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