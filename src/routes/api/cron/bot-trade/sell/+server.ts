// src/routes/api/cron/bot-trade/sell/+server.ts
import { json, type RequestEvent } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';
import { createClient } from '@supabase/supabase-js';
import type { Database } from '$lib/models/database.types';
import { sendDiscordAlert, DISCORD_COLORS } from '$lib/server/discord';

const TRADABLE_CATEGORIES = ['lol_champion', 'eve_faction'];

const ASSET_DISPLAY_NAMES: Record<string, string> = {
    MonkeyKing: 'Wukong'
};

const formatAssetName = (name: string) => ASSET_DISPLAY_NAMES[name] ?? name;

export async function GET({ request }: RequestEvent) {
    console.log('🤖 --- BOT LIQUIDATION PIPELINE INITIATED ---');
    const authHeader = request.headers.get('Authorization');

    if (authHeader !== `Bearer ${env.CRON_SECRET}`) {
        console.error('❌ CRON Auth Failed: Invalid Secret');
        return json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (!env.SUPABASE_URL || !env.SUPABASE_KEY) {
        return json({ error: 'Missing Supabase environment variables' }, { status: 500 });
    }

    // Create an isolated, stateless client for this cron execution
    const supabase = createClient<Database>(env.SUPABASE_URL, env.SUPABASE_KEY, {
        auth: {
            persistSession: false,
            autoRefreshToken: false
        }
    });

    try {
        // 1. Authenticate
        console.log('🔑 Authenticating bot user...');
        const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
            email: env.BOT_EMAIL as string,
            password: env.BOT_PASSWORD as string
        });

        if (authError || !authData.user) {
            throw new Error(`Bot Auth Failed: ${authError?.message ?? 'No user returned'}`);
        }
        const botId = authData.user.id;
        console.log(`✅ Bot Authenticated (ID: ${botId})`);

        // 2. Scan Market (LoL + EVE)
        console.log('📊 Scanning market to establish baseline yields...');
        const { data: assets, error: assetError } = await supabase
            .from('market_assets')
            .select('asset_id, category, name, current_price, payout_rate_per_second')
            .in('category', TRADABLE_CATEGORIES)
            .gt('current_price', 0);

        if (assetError || !assets || assets.length === 0) {
            throw new Error('Failed to fetch market assets.');
        }

        type RankedAsset = (typeof assets)[number] & { ratio: number };
        const assetMap = new Map<string, RankedAsset>();

        for (const asset of assets) {
            const dailyPayout = (asset.payout_rate_per_second || 0) * 86400;
            const ratio = dailyPayout / (asset.current_price || 1);
            assetMap.set(asset.asset_id, { ...asset, ratio });
        }

        // 3. Evaluate Portfolio & Find the Single Worst Asset
        console.log('📦 Evaluating current portfolio to find the worst performer...');
        const { data: holdings, error: holdingsError } = await supabase
            .from('user_holdings')
            .select('asset_id, shares')
            .eq('user_id', botId)
            .gt('shares', 0);

        if (holdingsError) throw new Error(`Failed to fetch holdings: ${holdingsError.message}`);

        if (!holdings || holdings.length === 0) {
            console.log('💤 Portfolio is empty. No liquidations possible.');
            return json({ success: true, message: 'No assets owned to sell.' });
        }

        let worstRatio = Infinity;
        let worstHolding: (typeof holdings)[number] | null = null;
        let worstAssetInfo: RankedAsset | null = null;

        for (const holding of holdings) {
            const assetInfo = assetMap.get(holding.asset_id);
            if (!assetInfo) continue;

            if (assetInfo.ratio < worstRatio) {
                worstRatio = assetInfo.ratio;
                worstHolding = holding;
                worstAssetInfo = assetInfo;
            }
        }

        // 4. Sell Exactly 1 Share of the Worst Asset
        if (worstHolding && worstAssetInfo) {
            const displayName = formatAssetName(worstAssetInfo.name);

            console.log(
                `🗑️ Worst Performer Found: [${worstAssetInfo.category}] ${displayName} (Ratio: ${worstRatio.toFixed(4)}). Selling 1 share...`
            );

            const { error: sellError } = await supabase.rpc('trade_asset', {
                p_asset_id: worstHolding.asset_id,
                p_is_buy: false,
                p_shares: 1
            });

            if (sellError) {
                console.error(`Failed to sell ${displayName}:`, sellError);
                throw new Error(`Sell RPC failed: ${sellError.message}`);
            }

            console.log('✅ Liquidation completed successfully!');

            await sendDiscordAlert({
                channel: 'auto_trading',
                title: '📉 Bot Liquidated Worst Asset',
                description: `**Sold:** 1x ${displayName} (\`${worstAssetInfo.category}\`)\n**Price:** ${worstAssetInfo.current_price}/share\n**Yield Ratio:** ${worstRatio.toFixed(4)} (Worst in portfolio)`,
                color: DISCORD_COLORS.CRIMSON
            });

            return json({
                success: true,
                message: `Liquidated 1 share of ${displayName}.`
            });
        } else {
            return json({
                success: true,
                message: 'Failed to identify the worst asset.'
            });
        }
    } catch (error: any) {
        console.error('❌ Bot liquidation pipeline crashed:', error);
        await sendDiscordAlert({
            channel: 'database_errors',
            title: '❌ Bot Liquidation Failed',
            description: `**Error:** \`${error.message}\``,
            color: DISCORD_COLORS.ERROR
        });
        return json({ error: 'Bot liquidation failed', details: error.message }, { status: 500 });
    }
}