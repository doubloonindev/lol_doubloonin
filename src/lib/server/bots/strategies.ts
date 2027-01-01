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
const BILGEWATER_CREW = new Set([
    'gangplank',
    'missfortune',
    'graves',
    'twistedfate',
    'pyke',
    'nautilus',
    'fizz',
    'illaoi',
    'tahmkench',
    'nilah'
]);

const EVE_EMPIRE_KEYWORDS = ['amarr', 'caldari', 'gallente', 'minmatar'];

const normalizeName = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, '');

export const BOT_STRATEGIES: Record<string, BotStrategy> = {
    bilgewater: {
        id: 'bilgewater',
        name: 'Bilgewater Crew',
        getCredentials: () => makeCredentials('Bilgewater Crew', env.BOT_BILGEWATER_EMAIL),
        execute: (ctx) =>
            runThemedBuyCycle(ctx, {
                categories: ['lol_champion'],
                filter: (a) => BILGEWATER_CREW.has(normalizeName(a.name))
            })
    },

    'eve-empires': {
        id: 'eve-empires',
        name: 'Empire Loyalist',
        getCredentials: () => makeCredentials('Empire Loyalist', env.BOT_EVE_EMPIRES_EMAIL),
        execute: (ctx) =>
            runThemedBuyCycle(ctx, {
                categories: ['eve_faction'],
                filter: (a) =>
                    EVE_EMPIRE_KEYWORDS.some((kw) => a.name.toLowerCase().includes(kw))
            })
    },

    'a-to-z': {
        id: 'a-to-z',
        name: 'Alphabetical Collector',
        getCredentials: () => makeCredentials('Alphabetical Collector', env.BOT_ATOZ_EMAIL),
        execute: async (ctx) => {
            const holdings = await getHoldings(ctx);
            const shareMap = new Map(holdings.map((h) => [h.asset_id, h.shares]));

            return runThemedBuyCycle(ctx, {
                categories: TRADABLE_CATEGORIES,
                filter: () => true,
                // Buys 1 of everything A→Z, then loops for a 2nd share of each, etc.
                pickTarget: (candidates) => {
                    const minShares = Math.min(
                        ...candidates.map((a) => shareMap.get(a.asset_id) ?? 0)
                    );
                    return candidates
                        .filter((a) => (shareMap.get(a.asset_id) ?? 0) === minShares)
                        .sort((a, b) => a.displayName.localeCompare(b.displayName))[0];
                }
            });
        }
    },

    chaos: {
        id: 'chaos',
        name: 'Chaos Monkey',
        getCredentials: () => makeCredentials('Chaos Monkey', env.BOT_CHAOS_EMAIL),
        execute: async (ctx) => {
            const sellActions: BotActionLog[] = [];

            // 30% chance to randomly sell 1 share of a random holding
            if (Math.random() < 0.3) {
                const [holdings, assets] = await Promise.all([
                    getHoldings(ctx),
                    getMarketAssets(ctx, TRADABLE_CATEGORIES)
                ]);
                const assetMap = new Map(assets.map((a) => [a.asset_id, a]));
                const heldAssets = holdings
                    .map((h) => assetMap.get(h.asset_id))
                    .filter((a): a is MarketAssetRow => Boolean(a));

                if (heldAssets.length > 0) {
                    const victim = heldAssets[Math.floor(Math.random() * heldAssets.length)];
                    await sellAsset(ctx, victim, 1);
                    sellActions.push({
                        type: 'sell',
                        summary: `Randomly dumped 1x ${victim.displayName} @ ${victim.current_price} DBL`
                    });
                }
            }

            // Always buy 1 share of a random affordable asset
            const buyResult = await runThemedBuyCycle(ctx, {
                categories: TRADABLE_CATEGORIES,
                filter: () => true,
                pickTarget: (candidates) =>
                    candidates[Math.floor(Math.random() * candidates.length)]
            });

            return {
                actions: [...sellActions, ...buyResult.actions],
                skipped: sellActions.length === 0 && buyResult.skipped
            };
        }
    },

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
            const sellActions: BotActionLog[] = [];
            const isHourlySellWindow = new Date().getUTCMinutes() < 15; // Triggers on the :10 run

            // 1. Once per hour, sell 1 share of the worst-yielding holding
            if (isHourlySellWindow) {
                const [holdings, assets] = await Promise.all([
                    getHoldings(ctx),
                    getMarketAssets(ctx, TRADABLE_CATEGORIES)
                ]);

                const assetMap = new Map(assets.map((a) => [a.asset_id, a]));
                const heldAssets = holdings
                    .map((h) => assetMap.get(h.asset_id))
                    .filter((a): a is MarketAssetRow => Boolean(a));

                // Only rebalance once he holds multiple positions
                if (heldAssets.length > 1) {
                    const worst = [...heldAssets].sort((a, b) => a.yieldRatio - b.yieldRatio)[0];
                    const bestMarket = [...assets].sort((a, b) => b.yieldRatio - a.yieldRatio)[0];

                    // Avoid selling an asset only to immediately buy it back
                    if (bestMarket && worst.asset_id !== bestMarket.asset_id) {
                        await sellAsset(ctx, worst, 1);
                        sellActions.push({
                            type: 'sell',
                            summary: `Sold 1x ${worst.displayName} @ ${worst.current_price} DBL (Ratio: ${worst.yieldRatio.toFixed(4)})`
                        });
                    }
                }
            }

            // 2. Every 15 mins: claim payout, buy best yield, claim streak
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