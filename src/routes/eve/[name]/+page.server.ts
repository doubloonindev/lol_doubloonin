// src/routes/eve/[name]/+page.server.ts
import { error, fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import type { DataPoint } from '$lib/types/market';

interface FactionMeta {
    id: number;
    name: string;
    splash: string;
    accentColor: string;
}

interface TradeAssetResult {
    success: boolean;
    transaction_value: number;
    tax_paid: number;
    net_cost: number;
    new_price: number;
    new_balance: number;
    new_shares: number;
    average_buy_price: number;
}

const FACTIONS_BY_SLUG: Record<string, FactionMeta> = {
    caldari: {
        id: 500001,
        name: 'Caldari State',
        splash: '/assets/images/eve/faction-detail-backgrounds/caldari.webp',
        accentColor: '#38bdf8'
    },
    minmatar: {
        id: 500002,
        name: 'Minmatar Republic',
        splash: '/assets/images/eve/faction-detail-backgrounds/minmatar.webp',
        accentColor: '#ef4444'
    },
    amarr: {
        id: 500003,
        name: 'Amarr Empire',
        splash: '/assets/images/eve/faction-detail-backgrounds/amarr.webp',
        accentColor: '#d4af37'
    },
    gallente: {
        id: 500004,
        name: 'Gallente Federation',
        splash: '/assets/images/eve/faction-detail-backgrounds/gallente.webp',
        accentColor: '#10b981'
    },
    guristas: {
        id: 500010,
        name: 'Guristas Pirates',
        splash: '/assets/images/eve/faction-detail-backgrounds/guristas.webp',
        accentColor: '#a855f7'
    },
    angel: {
        id: 500011,
        name: 'Angel Cartel',
        splash: '/assets/images/eve/faction-detail-backgrounds/angel.webp',
        accentColor: '#f97316'
    }
};

const EMPIRE_COL_MAP: Record<number, 'caldari_dbln' | 'minmatar_dbln' | 'amarr_dbln' | 'gallente_dbln'> = {
    500001: 'caldari_dbln',
    500002: 'minmatar_dbln',
    500003: 'amarr_dbln',
    500004: 'gallente_dbln'
};

const CAMPAIGN_SELECT_COLS =
    'campaign_id, pirate_faction_id, fob_system_name, status, accumulated_dbln, caldari_dbln, gallente_dbln, amarr_dbln, minmatar_dbln, created_at';

const CAMPAIGN_STATUSES = ['ACTIVE', 'PIRATE_VICTORY', 'ANTI_PIRATE_VICTORY', 'NO_WINNER'];

export const load: PageServerLoad = async ({ params, locals: { supabase, safeGetSession } }) => {
    const slug = params.name.toLowerCase();
    const meta = FACTIONS_BY_SLUG[slug];

    if (!meta) {
        throw error(404, 'Faction not found');
    }

    const factionId = meta.id;
    const isPirate = factionId === 500010 || factionId === 500011;
    const empireCol = EMPIRE_COL_MAP[factionId];

    const { session, user } = await safeGetSession();

    // 1. Fetch all public faction, market, and escrow data in parallel
    const [
        systemsRes,
        payoutHistoryRes,
        assetRes,
        priceHistoryRes,
        currentPayoutRes,
        activeEscrowRes,
        recentCampaignsRes
    ] = await Promise.all([
        supabase
            .schema('eve')
            .from('warzone_systems')
            .select('*')
            .or(`owner_faction_id.eq.${factionId},occupier_faction_id.eq.${factionId}`),

        supabase
            .schema('eve')
            .from('faction_payout_history')
            .select('recorded_at, payout')
            .eq('faction_id', factionId)
            .order('recorded_at', { ascending: true }),

        supabase
            .from('market_assets')
            .select('asset_id, current_price')
            .eq('category', 'eve_faction')
            .eq('external_id', String(factionId))
            .maybeSingle(),

        supabase
            .from('price_history')
            .select('recorded_at, price')
            .eq('game_namespace', 'eve_faction')
            .eq('asset_id', String(factionId))
            .order('recorded_at', { ascending: true }),

        supabase
            .schema('eve')
            .from('current_faction_payouts')
            .select('faction_type, payout_mode, daily_payout, raw_payout, payout_per_system, stolen_amount, escrow_pot')
            .eq('faction_id', factionId)
            .maybeSingle(),

        supabase
            .schema('eve')
            .from('campaign_escrows')
            .select('*')
            .eq('status', 'ACTIVE'),

        isPirate
            ? supabase
                  .schema('eve')
                  .from('campaign_escrows')
                  .select(CAMPAIGN_SELECT_COLS)
                  .eq('pirate_faction_id', factionId)
                  .in('status', CAMPAIGN_STATUSES)
                  .order('created_at', { ascending: false })
                  .limit(4)
            : empireCol
              ? supabase
                    .schema('eve')
                    .from('campaign_escrows')
                    .select(CAMPAIGN_SELECT_COLS)
                    .gt(empireCol, 0)
                    .in('status', CAMPAIGN_STATUSES)
                    .order('created_at', { ascending: false })
                    .limit(4)
              : Promise.resolve({ data: [], error: null })
    ]);

    if (systemsRes.error) {
        console.error('Database error loading warzone_systems:', systemsRes.error);
        throw error(500, 'Failed to load faction data');
    }

    if (assetRes.error) console.error('Error loading market_assets:', assetRes.error);
    if (priceHistoryRes.error) console.error('Error loading price_history:', priceHistoryRes.error);
    if (currentPayoutRes.error) console.error('Error loading current_faction_payouts:', currentPayoutRes.error);
    if (recentCampaignsRes.error) console.error('Error loading recent campaigns:', recentCampaignsRes.error);

    const marketAssetId = assetRes.data?.asset_id ?? null;
    const livePrice = Number(assetRes.data?.current_price ?? 0);

    // 2. Fetch logged-in user's wallet balance, shares owned, and settled escrow receipts
    let balance = 0;
    let sharesOwned = 0;
    let avgBuyPrice: number | null = null;
    let userEscrowPayouts: Array<{
        campaign_id: number;
        shares_held: number;
        total_dbln: number;
    }> = [];

    if (user) {
        const [walletRes, positionRes, escrowReceiptsRes] = await Promise.all([
            supabase
                .from('user_wallets')
                .select('balance')
                .eq('id', user.id)
                .maybeSingle(),

            marketAssetId !== null
                ? supabase
                      .from('user_holdings')
                      .select('shares, average_buy_price')
                      .eq('user_id', user.id)
                      .eq('asset_id', marketAssetId)
                      .maybeSingle()
                : Promise.resolve({ data: null, error: null }),

            supabase
                .schema('eve')
                .from('user_escrow_payouts')
                .select('campaign_id, shares_held, total_dbln')
                .eq('user_id', user.id)
                .eq('faction_id', factionId)
        ]);

        if (walletRes.error) console.error('Error loading user_wallets:', walletRes.error);
        if (positionRes.error) console.error('Error loading user_holdings:', positionRes.error);
        if (escrowReceiptsRes.error) console.error('Error loading user_escrow_payouts:', escrowReceiptsRes.error);

        balance = Number(walletRes.data?.balance ?? 0);
        sharesOwned = Number(positionRes.data?.shares ?? 0);
        avgBuyPrice =
            positionRes.data?.average_buy_price != null
                ? Number(positionRes.data.average_buy_price)
                : null;
        userEscrowPayouts = (escrowReceiptsRes.data ?? []).map((r) => ({
            campaign_id: r.campaign_id,
            shares_held: Number(r.shares_held),
            total_dbln: Number(r.total_dbln)
        }));
    }

    const payoutHistory: DataPoint[] = (payoutHistoryRes.data ?? [])
        .filter((row): row is { recorded_at: string; payout: number } => row.recorded_at !== null);

    const priceHistory: DataPoint[] = (priceHistoryRes.data ?? [])
        .filter((row): row is { recorded_at: string; price: number } => row.recorded_at !== null);

    // Sync trailing price with market_assets.current_price when recent trades were throttled in price_history
    if (assetRes.data) {
        const lastHistory = priceHistory[priceHistory.length - 1];
        if (!lastHistory) {
            priceHistory.push({
                recorded_at: new Date().toISOString(),
                price: livePrice
            });
        } else if (Number(lastHistory.price) !== livePrice) {
            const parsedLastTime = new Date(lastHistory.recorded_at.replace(' ', 'T')).getTime();
            const syncTime = Number.isNaN(parsedLastTime)
                ? Date.now()
                : Math.min(parsedLastTime + 1000, Date.now());

            priceHistory.push({
                recorded_at: new Date(syncTime).toISOString(),
                price: livePrice
            });
        }
    }

    const recentCampaigns = (recentCampaignsRes.data ?? []).map((campaign) => ({
        ...campaign,
        created_at: campaign.created_at ?? ''
    }));

    const currentPayout = currentPayoutRes.data ?? null;

    // Single source of truth from eve.current_faction_payouts
    const latestPayout =
        currentPayout?.payout_mode === 'DAILY' ? Number(currentPayout.daily_payout) : null;

    return {
        title: meta.name,
        factionId,
        isPirate,
        systems: systemsRes.data ?? [],
        latestPayout,
        currentPayout,
        pendingPayout: currentPayout,
        activeEscrows: activeEscrowRes.data ?? [],
        recentCampaigns,
        userEscrowPayouts,

        faction: {
            id: factionId,
            assetId: marketAssetId,
            name: meta.name,
            splash: meta.splash,
            price: livePrice,
            accentColor: meta.accentColor
        },
        userFinance: {
            balance,
            sharesOwned,
            avgBuyPrice,
            isLoggedIn: Boolean(session && user)
        },
        priceHistory,
        payoutHistory
    };
};

export const actions: Actions = {
    trade: async ({ request, locals: { supabase, safeGetSession } }) => {
        const { user } = await safeGetSession();

        if (!user) {
            return fail(401, { error: 'You must be logged in to trade.' });
        }

        const formData = await request.formData();
        const assetId = String(formData.get('asset_id') ?? '');
        const actionType = String(formData.get('action_type') ?? '');
        const shares = Number(formData.get('shares'));

        if (!assetId || !['buy', 'sell'].includes(actionType) || !Number.isInteger(shares) || shares < 1) {
            return fail(400, { error: 'Invalid trade parameters.' });
        }

        const isBuy = actionType === 'buy';

        const { data: tradeResult, error: tradeError } = await supabase.rpc('trade_asset', {
            p_asset_id: assetId,
            p_shares: shares,
            p_is_buy: isBuy
        });

        if (tradeError || !tradeResult) {
            return fail(400, { error: tradeError?.message ?? 'Trade failed.' });
        }

        const result = tradeResult as unknown as TradeAssetResult;

        return {
            success: true,
            isBuy,
            shares,
            transactionValue: result.transaction_value,
            newPrice: result.new_price,
            newBalance: result.new_balance,
            newShares: result.new_shares,
            newAverageBuyPrice: result.average_buy_price,
            isGuest: user.is_anonymous ?? false
        };
    }
};