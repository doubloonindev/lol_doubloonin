import { env } from '$env/dynamic/private';
import {
    TRADABLE_CATEGORIES,
    buyAsset,
    claimPayout,
    claimStreak,
    getHoldings,
    getMarketAssets,
    getWalletBalance,
    sellAsset,
    type BotContext,
    type BotCredentials,
    type MarketAssetRow
} from './botClient';

export interface BotActionLog {
    type: 'buy' | 'sell' | 'claim_payout' | 'claim_streak' | 'skip';
    summary: string;
}

export interface BotRunResult {
    actions: BotActionLog[];
    skipped: boolean;
}

export interface BotStrategy {
    id: string;
    name: string;
    getCredentials: () => BotCredentials;
    execute: (ctx: BotContext) => Promise<BotRunResult>;
}

interface ThemedBuyConfig {
    categories: readonly string[];
    reserve?: number;
    sharesPerTrade?: number;
    filter: (asset: MarketAssetRow) => boolean;
    pickTarget?: (candidates: MarketAssetRow[]) => MarketAssetRow;
}

function makeCredentials(
    name: string,
    email: string | undefined,
    passwordOverride?: string
): BotCredentials {
    return {
        name,
        email: email ?? '',
        password: passwordOverride || env.BOT_PASSWORD || ''
    };
}

/**
 * Shared runner for standard themed buyer bots:
 * 1. Claim pending payout chest
 * 2. Filter market assets by theme + affordability
 * 3. Buy target asset
 * 4. Claim daily streak bonus
 */
async function runThemedBuyCycle(
    ctx: BotContext,
    config: ThemedBuyConfig
): Promise<BotRunResult> {
    const actions: BotActionLog[] = [];
    const reserve = config.reserve ?? 100;
    const shares = config.sharesPerTrade ?? 1;

    // 1. Compound any pending yield first
    const payout = await claimPayout(ctx);
    if (!payout.skipped) {
        actions.push({
            type: 'claim_payout',
            summary: `Claimed +${payout.claimedAmount.toLocaleString('en-US')} DBL`
        });
    }

    // 2. Check balance & find affordable themed candidates
    const balance = await getWalletBalance(ctx);
    const available = balance - reserve;

    if (available <= 0) {
        actions.push({
            type: 'skip',
            summary: `Insufficient funds (Balance: ${balance}, Reserve: ${reserve})`
        });
        return { actions, skipped: true };
    }

    const assets = await getMarketAssets(ctx, config.categories);
    const candidates = assets.filter(
        (a) => config.filter(a) && a.current_price * shares <= available
    );

    if (candidates.length === 0) {
        actions.push({
            type: 'skip',
            summary: `No affordable themed assets (Available: ${available} DBL)`
        });
        return { actions, skipped: true };
    }

    // 3. Pick target (defaults to highest yield ratio) and buy
    const pickTarget =
        config.pickTarget ??
        ((list: MarketAssetRow[]) => [...list].sort((a, b) => b.yieldRatio - a.yieldRatio)[0]);

    const target = pickTarget(candidates);
    const trade = await buyAsset(ctx, target, shares);

    actions.push({
        type: 'buy',
        summary: `Bought ${trade.shares}x ${target.displayName} @ ${target.current_price} DBL (Ratio: ${target.yieldRatio.toFixed(4)})`
    });

    // 4. Claim daily streak bonus now that a trade was executed
    const streak = await claimStreak(ctx);
    if (!streak.skipped) {
        actions.push({
            type: 'claim_streak',
            summary: `Streak #${streak.newStreak}: +${streak.bonusAmount.toLocaleString('en-US')} DBL`
        });
    }

    return { actions, skipped: false };
}

// --- Themed Bot Definitions ---

const KDA_MEMBERS = new Set(['Ahri', 'Akali', 'Evelynn', 'Kaisa', 'Seraphine']);
const EVE_PIRATE_NAMES = new Set(['Angel Cartel', 'Guristas Pirates']);

export const BOT_STRATEGIES: Record<string, BotStrategy> = {
    kda: {
        id: 'kda',
        name: 'K/DA Stan',
        getCredentials: () => makeCredentials('K/DA Stan', env.BOT_KDA_EMAIL),
        execute: (ctx) =>
            runThemedBuyCycle(ctx, {
                categories: ['lol_champion'],
                filter: (a) => KDA_MEMBERS.has(a.name)
            })
    },

    'eve-pirates': {
        id: 'eve-pirates',
        name: 'Pirate Sympathizer',
        getCredentials: () => makeCredentials('Pirate Sympathizer', env.BOT_EVE_PIRATES_EMAIL),
        execute: (ctx) =>
            runThemedBuyCycle(ctx, {
                categories: ['eve_faction'],
                filter: (a) =>
                    EVE_PIRATE_NAMES.has(a.name) ||
                    a.name.toLowerCase().includes('angel') ||
                    a.name.toLowerCase().includes('guristas')
            })
    },

    'yield-hunter': {
        id: 'yield-hunter',
        name: 'Yield Hunter',
        getCredentials: () => makeCredentials('Yield Hunter', env.BOT_YIELD_EMAIL ?? env.BOT_EMAIL),
        execute: async (ctx) => {
            // 1. Sell 1 share of the worst-yielding holding (replaces legacy /sell)
            const [holdings, assets] = await Promise.all([
                getHoldings(ctx),
                getMarketAssets(ctx, TRADABLE_CATEGORIES)
            ]);

            const assetMap = new Map(assets.map((a) => [a.asset_id, a]));
            const heldAssets = holdings
                .map((h) => assetMap.get(h.asset_id))
                .filter((a): a is MarketAssetRow => Boolean(a));

            const sellActions: BotActionLog[] = [];
            if (heldAssets.length > 0) {
                const worst = [...heldAssets].sort((a, b) => a.yieldRatio - b.yieldRatio)[0];
                await sellAsset(ctx, worst, 1);
                sellActions.push({
                    type: 'sell',
                    summary: `Sold 1x ${worst.displayName} @ ${worst.current_price} DBL (Ratio: ${worst.yieldRatio.toFixed(4)})`
                });
            }

            // 2. Claim payout, buy best yield, claim streak (replaces legacy /buy)
            const buyResult = await runThemedBuyCycle(ctx, {
                categories: TRADABLE_CATEGORIES,
                filter: () => true
            });

            return {
                actions: [...sellActions, ...buyResult.actions],
                skipped: sellActions.length === 0 && buyResult.skipped
            };
        }
    }
};