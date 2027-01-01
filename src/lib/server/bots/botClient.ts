import { env } from '$env/dynamic/private';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '$lib/models/database.types';

export const TRADABLE_CATEGORIES = ['lol_champion', 'eve_faction'] as const;

const ASSET_DISPLAY_NAMES: Record<string, string> = {
    MonkeyKing: 'Wukong'
};

export const formatAssetName = (name: string) => ASSET_DISPLAY_NAMES[name] ?? name;

export interface BotCredentials {
    name: string;
    email: string;
    password: string;
}

export interface BotContext {
    supabase: SupabaseClient<Database>;
    botId: string;
    botName: string;
}

export interface MarketAssetRow {
    asset_id: string;
    external_id: string | null;
    category: string;
    name: string;
    displayName: string;
    current_price: number;
    payout_rate_per_second: number;
    dailyPayout: number;
    yieldRatio: number;
}

export interface BotHoldingRow {
    asset_id: string;
    shares: number;
    average_buy_price: number;
}

export interface ClaimYieldResult {
    claimed_amount: number;
    new_pending: number;
    new_balance: number;
}

export interface ClaimStreakResult {
    bonus_amount: number;
    new_streak: number;
    new_balance: number;
}

/** Checks the Authorization header against CRON_SECRET */
export function verifyCronRequest(request: Request): boolean {
    return request.headers.get('Authorization') === `Bearer ${env.CRON_SECRET}`;
}

/** Creates an isolated, stateless Supabase client and signs in the bot */
export async function signInBot(creds: BotCredentials): Promise<BotContext> {
    if (!env.SUPABASE_URL || !env.SUPABASE_KEY) {
        throw new Error('Missing SUPABASE_URL or SUPABASE_KEY');
    }

    if (!creds.email || !creds.password) {
        throw new Error(`Missing credentials for bot "${creds.name}"`);
    }

    const supabase = createClient<Database>(env.SUPABASE_URL, env.SUPABASE_KEY, {
        auth: {
            persistSession: false,
            autoRefreshToken: false
        }
    });

    const { data, error } = await supabase.auth.signInWithPassword({
        email: creds.email,
        password: creds.password
    });

    if (error || !data.user) {
        throw new Error(`[${creds.name}] Auth failed: ${error?.message ?? 'No user returned'}`);
    }

    return {
        supabase,
        botId: data.user.id,
        botName: creds.name
    };
}

/** Fetches the bot's current liquid doubloon balance */
export async function getWalletBalance(ctx: BotContext): Promise<number> {
    const { data, error } = await ctx.supabase
        .from('user_wallets')
        .select('balance')
        .eq('id', ctx.botId)
        .single();

    if (error || !data) {
        throw new Error(`[${ctx.botName}] Failed to fetch wallet: ${error?.message}`);
    }

    return Number(data.balance ?? 0);
}

/** Fetches all active holdings (shares > 0) for the bot */
export async function getHoldings(ctx: BotContext): Promise<BotHoldingRow[]> {
    const { data, error } = await ctx.supabase
        .from('user_holdings')
        .select('asset_id, shares, average_buy_price')
        .eq('user_id', ctx.botId)
        .gt('shares', 0);

    if (error) {
        throw new Error(`[${ctx.botName}] Failed to fetch holdings: ${error.message}`);
    }

    return (data ?? []).map((h) => ({
        asset_id: h.asset_id,
        shares: Number(h.shares ?? 0),
        average_buy_price: Number(h.average_buy_price ?? 0)
    }));
}

/** Fetches tradable market assets with pre-computed dailyPayout and yieldRatio */
export async function getMarketAssets(
    ctx: BotContext,
    categories: readonly string[] = TRADABLE_CATEGORIES
): Promise<MarketAssetRow[]> {
    const { data, error } = await ctx.supabase
        .from('market_assets')
        .select('asset_id, external_id, category, name, current_price, payout_rate_per_second')
        .in('category', [...categories])
        .gt('current_price', 0);

    if (error || !data) {
        throw new Error(`[${ctx.botName}] Failed to fetch market assets: ${error?.message}`);
    }

    return data.map((asset) => {
        const price = Number(asset.current_price ?? 0);
        const rate = Number(asset.payout_rate_per_second ?? 0);
        const dailyPayout = rate * 86400;

        return {
            asset_id: asset.asset_id,
            external_id: asset.external_id,
            category: asset.category,
            name: asset.name,
            displayName: formatAssetName(asset.name),
            current_price: price,
            payout_rate_per_second: rate,
            dailyPayout,
            yieldRatio: price > 0 ? dailyPayout / price : 0
        };
    });
}

/** Buys shares of a target asset */
export async function buyAsset(ctx: BotContext, asset: MarketAssetRow, shares = 1) {
    const { error } = await ctx.supabase.rpc('trade_asset', {
        p_asset_id: asset.asset_id,
        p_shares: shares,
        p_is_buy: true
    });

    if (error) {
        throw new Error(`[${ctx.botName}] Buy failed (${asset.displayName}): ${error.message}`);
    }

    return {
        asset,
        shares,
        totalCost: shares * asset.current_price
    };
}

/** Sells shares of a target asset */
export async function sellAsset(ctx: BotContext, asset: MarketAssetRow, shares = 1) {
    const { error } = await ctx.supabase.rpc('trade_asset', {
        p_asset_id: asset.asset_id,
        p_shares: shares,
        p_is_buy: false
    });

    if (error) {
        throw new Error(`[${ctx.botName}] Sell failed (${asset.displayName}): ${error.message}`);
    }

    return {
        asset,
        shares,
        totalProceeds: shares * asset.current_price
    };
}

/** Claims pending yield; returns skipped: true instead of throwing if < 1 DBL */
export async function claimPayout(ctx: BotContext) {
    const { data, error } = await ctx.supabase.rpc('claim_yield');

    if (error) {
        const msg = error.message ?? '';
        if (msg.toLowerCase().includes('minimum') || msg.toLowerCase().includes('nothing')) {
            return { skipped: true as const, claimedAmount: 0, reason: msg };
        }
        throw new Error(`[${ctx.botName}] Claim payout failed: ${msg}`);
    }

    const result = data as unknown as ClaimYieldResult;
    const claimedAmount = Number(result?.claimed_amount ?? 0);

    if (claimedAmount < 1) {
        return { skipped: true as const, claimedAmount, reason: 'Below 1 DBL minimum' };
    }

    return {
        skipped: false as const,
        claimedAmount,
        newBalance: Number(result.new_balance ?? 0),
        newPending: Number(result.new_pending ?? 0)
    };
}

/** Claims daily streak bonus; returns skipped: true if already claimed or not eligible */
export async function claimStreak(ctx: BotContext) {
    const { data, error } = await ctx.supabase.rpc('claim_streak_bonus');

    if (error) {
        const msg = error.message ?? '';
        if (
            msg.toLowerCase().includes('already') ||
            msg.toLowerCase().includes('trade') ||
            msg.toLowerCase().includes('not eligible')
        ) {
            return { skipped: true as const, bonusAmount: 0, reason: msg };
        }
        throw new Error(`[${ctx.botName}] Claim streak failed: ${msg}`);
    }

    const result = data as unknown as ClaimStreakResult;
    return {
        skipped: false as const,
        bonusAmount: Number(result?.bonus_amount ?? 0),
        newStreak: Number(result?.new_streak ?? 0),
        newBalance: Number(result?.new_balance ?? 0)
    };
}