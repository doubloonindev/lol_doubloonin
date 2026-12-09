// src/routes/eve/[name]/+page.server.ts
import { error, fail } from '@sveltejs/kit';
import { createClient } from '@supabase/supabase-js';
import { env } from '$env/dynamic/private';
import type { Actions, PageServerLoad } from './$types';
import type { DataPoint } from '$lib/types/market';
import type { Database } from '$lib/models/database.types';

const supabase = createClient<Database>(env.SUPABASE_URL, env.SUPABASE_KEY);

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

export const load: PageServerLoad = async ({ params, locals }) => {
    const slug = params.name.toLowerCase();
    const meta = FACTIONS_BY_SLUG[slug];

    if (!meta) {
        throw error(404, 'Faction not found');
    }

    const factionId = meta.id;
    const isPirate = factionId === 500010 || factionId === 500011;

    const { session, user } = locals.safeGetSession
        ? await locals.safeGetSession()
        : { session: null, user: null };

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
                  .select(
                      'campaign_id, pirate_faction_id, fob_system_name, status, accumulated_dbln, caldari_dbln, gallente_dbln, amarr_dbln, minmatar_dbln, created_at'
                  )
                  .eq('pirate_faction_id', factionId)
                  .in('status', ['PIRATE_VICTORY', 'ANTI_PIRATE_VICTORY', 'NO_WINNER'])
                  .order('created_at', { ascending: false })
                  .limit(3)
            : Promise.resolve({ data: [], error: null })
    ]);

    if (systemsRes.error) {
        console.error('Database error loading warzone_systems:', systemsRes.error);
        throw error(500, 'Failed to load faction data');
    }

    if (assetRes.error) console.error('Error loading market_assets:', assetRes.error);
    if (currentPayoutRes.error) console.error('Error loading current_faction_payouts:', currentPayoutRes.error);
    if (recentCampaignsRes.error) console.error('Error loading recent campaigns:', recentCampaignsRes.error);

    const marketAssetId = assetRes.data?.asset_id ?? null;

    // 2. Fetch logged-in user's wallet balance and shares owned for this faction
    let balance = 0;
    let sharesOwned = 0;

    if (user) {
        const [walletRes, positionRes] = await Promise.all([
            supabase
                .from('user_wallets')
                .select('balance')
                .eq('id', user.id)
                .maybeSingle(),

            marketAssetId !== null
                ? supabase
                      .from('user_holdings')
                      .select('shares')
                      .eq('user_id', user.id)
                      .eq('asset_id', marketAssetId)
                      .maybeSingle()
                : Promise.resolve({ data: null, error: null })
        ]);

        if (walletRes.error) console.error('Error loading user_wallets:', walletRes.error);
        if (positionRes.error) console.error('Error loading user_holdings:', positionRes.error);

        balance = Number(walletRes.data?.balance ?? 0);
        sharesOwned = Number(positionRes.data?.shares ?? 0);
    }

    const payoutHistory: DataPoint[] = (payoutHistoryRes.data ?? [])
        .filter((row): row is { recorded_at: string; payout: number } => row.recorded_at !== null);

    const priceHistory: DataPoint[] = (priceHistoryRes.data ?? [])
        .filter((row): row is { recorded_at: string; price: number } => row.recorded_at !== null);
    const currentPayout = currentPayoutRes.data ?? null;

    // Single source of truth from eve.current_faction_payouts
    const latestPayout =
        currentPayout?.payout_mode === 'DAILY' ? Number(currentPayout.daily_payout) : null;

    return {
        factionId,
        isPirate,
        systems: systemsRes.data ?? [],
        latestPayout,
        currentPayout,
        pendingPayout: currentPayout, // kept for backward compatibility with +page.svelte
        activeEscrows: activeEscrowRes.data ?? [],
        recentCampaigns: recentCampaignsRes.data ?? [],

        faction: {
            id: factionId,
            assetId: marketAssetId,
            name: meta.name,
            splash: meta.splash,
            price: Number(assetRes.data?.current_price ?? 0),
            accentColor: meta.accentColor
        },
        userFinance: {
            balance,
            sharesOwned,
            isLoggedIn: Boolean(session && user)
        },
        priceHistory,
        payoutHistory
    };
};

export const actions: Actions = {
    trade: async ({ request, locals }) => {
        const { user } = locals.safeGetSession
            ? await locals.safeGetSession()
            : { user: null };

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

        const { data: tradeResult, error: tradeError } = await locals.supabase.rpc('trade_asset', {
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
            isGuest: user.is_anonymous ?? false
        };
    }
};