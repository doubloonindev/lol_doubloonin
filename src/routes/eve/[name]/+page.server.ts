// src/routes/eve/[name]/+page.server.ts
import { error, fail } from '@sveltejs/kit';
import { createClient } from '@supabase/supabase-js';
import { env } from '$env/dynamic/private';
import type { Actions, PageServerLoad } from './$types';
import type { DataPoint } from '$lib/types/market';

const supabase = createClient(env.SUPABASE_URL, env.SUPABASE_KEY);

interface FactionMeta {
    id: number;
    name: string;
    splash: string;
    accentColor: string;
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

    // Resolve current user session from hooks.server.ts
    const { session, user } = locals.safeGetSession
        ? await locals.safeGetSession()
        : { session: null, user: null };

    // 1. Fetch all public faction, market, and escrow data in parallel
    const [
        systemsRes,
        payoutHistoryRes,
        assetRes,
        priceHistoryRes,
        pendingPayoutRes,
        activeEscrowRes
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

        // Verify your public market_assets column names (e.g., asset_id vs id, current_price vs price)
        supabase
            .from('market_assets')
            .select('id, current_price')
            .eq('id', factionId)
            .maybeSingle(),

        // Verify your price history table & column names
        supabase
            .schema('eve')
            .from('faction_price_history')
            .select('recorded_at, price')
            .eq('faction_id', factionId)
            .order('recorded_at', { ascending: true }),

        supabase
            .schema('eve')
            .from('current_faction_payouts') 
            .select('raw_payout, payout_per_system, stolen_amount')
            .eq('faction_id', factionId)
            .maybeSingle(),

        supabase
            .schema('eve')
            .from('campaign_escrows')
            .select('*')
            .eq('status', 'ACTIVE')
    ]);

    if (systemsRes.error) {
        console.error('Database error loading warzone_systems:', systemsRes.error);
        throw error(500, 'Failed to load faction data');
    }

    // 2. Fetch logged-in user's wallet balance and shares owned for this faction
    let balance = 0;
    let sharesOwned = 0;

    if (user) {
        const [walletRes, positionRes] = await Promise.all([
            supabase
                .from('user_wallets')
                .select('balance')
                .eq('user_id', user.id)
                .maybeSingle(),

            // Verify your portfolio / positions table & column names
            supabase
                .from('user_portfolios')
                .select('shares')
                .eq('user_id', user.id)
                .eq('asset_id', factionId)
                .maybeSingle()
        ]);

        balance = Number(walletRes.data?.balance ?? 0);
        sharesOwned = Number(positionRes.data?.shares ?? 0);
    }

    const payoutHistory: DataPoint[] = payoutHistoryRes.data ?? [];
    const priceHistory: DataPoint[] = priceHistoryRes.data ?? [];
    const latestPayout =
        payoutHistory.length > 0 ? Number(payoutHistory[payoutHistory.length - 1].payout) : null;

    return {
        // Existing EVE-specific fields
        factionId,
        systems: systemsRes.data ?? [],
        latestPayout,
        pendingPayout: pendingPayoutRes.data ?? null,
        activeEscrows: activeEscrowRes.data ?? [],

        // Normalized fields for AssetDetailsTemplate
        faction: {
            id: factionId,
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

        // Match these RPC parameter names and return keys to your existing LoL trade_asset call
        const { data: tradeResult, error: tradeError } = await locals.supabase.rpc('trade_asset', {
            p_asset_id: assetId,
            p_shares: shares,
            p_is_buy: isBuy
        });

        if (tradeError) {
            return fail(400, { error: tradeError.message });
        }

        return {
            success: true,
            isBuy,
            shares,
            transactionValue: tradeResult.transaction_value,
            newPrice: tradeResult.new_price,
            newBalance: tradeResult.new_balance,
            newShares: tradeResult.new_shares,
            isGuest: user.is_anonymous ?? false
        };
    }
};