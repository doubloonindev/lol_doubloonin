// src/routes/api/cron/bot-trade/buy/+server.ts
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
    console.log('🤖 --- BOT TRADE PIPELINE INITIATED ---');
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

        // 2. Check Wallet
        console.log('💰 Fetching wallet balance...');
        const { data: wallet, error: walletError } = await supabase
            .from('user_wallets')
            .select('balance')
            .eq('id', botId)
            .single();

        if (walletError || !wallet) throw new Error('Failed to fetch bot wallet balance.');
        console.log(`🏦 Current Balance: ${wallet.balance}`);

        const availableFunds = wallet.balance - 100;
        if (availableFunds <= 0) {
            console.log('💤 Skipping trade: Insufficient funds above reserve.');
            await sendDiscordAlert({
                channel: 'auto_trading',
                title: '💤 Bot Trade Skipped',
                description: `Insufficient funds. Balance: **${wallet.balance}** (Reserve: 100)`,
                color: DISCORD_COLORS.NEUTRAL
            });
            return json({ success: true, message: 'Bot has insufficient funds.' });
        }

        // 3. Scan Market (LoL + EVE)
        const currentMinute = new Date().getUTCMinutes();
        const isOddMinute = currentMinute % 2 === 1;
        const strategyLabel = isOddMinute ? 'Best Yield' : 'Random Pick';

        console.log(`📊 Scanning market assets (Minute :${String(currentMinute).padStart(2, '0')} — ${strategyLabel})...`);
        const { data: assets, error: assetError } = await supabase
            .from('market_assets')
            .select('asset_id, category, name, current_price, payout_rate_per_second')
            .in('category', TRADABLE_CATEGORIES)
            .gt('current_price', 0);

        if (assetError || !assets || assets.length === 0) {
            throw new Error('Failed to fetch market assets or no assets available.');
        }

        const getYieldRatio = (asset: (typeof assets)[number]) => {
            const dailyPayout = (asset.payout_rate_per_second || 0) * 86400;
            return dailyPayout / (asset.current_price || 1);
        };

        let targetAsset = assets[0];
        let targetRatio = getYieldRatio(targetAsset);

        if (isOddMinute) {
            targetRatio = -Infinity;
            for (const asset of assets) {
                const ratio = getYieldRatio(asset);
                if (ratio > targetRatio) {
                    targetRatio = ratio;
                    targetAsset = asset;
                }
            }
        } else {
            const randomIndex = Math.floor(Math.random() * assets.length);
            targetAsset = assets[randomIndex];
            targetRatio = getYieldRatio(targetAsset);
        }

        const displayName = formatAssetName(targetAsset.name);

        console.log(
            `🎯 Target Locked (${strategyLabel}): [${targetAsset.category}] ${displayName} at ${targetAsset.current_price} (Ratio: ${targetRatio.toFixed(4)})`
        );

        const sharesToBuy = 1;

        console.log(`🛒 Attempting to buy ${sharesToBuy} shares of ${displayName}...`);

        const { error: tradeError } = await supabase.rpc('trade_asset', {
            p_asset_id: targetAsset.asset_id,
            p_shares: sharesToBuy,
            p_is_buy: true
        });

        if (tradeError) throw new Error(`Trade RPC Failed: ${tradeError.message}`);

        console.log('✅ Trade executed successfully!');

        const totalCost = sharesToBuy * (targetAsset.current_price || 1);
        await sendDiscordAlert({
            channel: 'auto_trading',
            title: `🤖 Bot Trade Executed (${strategyLabel})`,
            description: `**Action:** Bought ${sharesToBuy}x ${displayName} (\`${targetAsset.category}\`)\n**Cost:** ${totalCost} (${targetAsset.current_price}/share)\n**Yield Ratio:** ${targetRatio.toFixed(4)}`,
            color: DISCORD_COLORS.SUCCESS
        });

        return json({
            success: true,
            strategy: strategyLabel,
            message: 'Bot trade executed successfully'
        });
    } catch (error: any) {
        console.error('❌ Bot trader pipeline crashed:', error);
        await sendDiscordAlert({
            channel: 'database_errors',
            title: '❌ Bot Trade Pipeline Failed',
            description: `**Error:** \`${error.message}\``,
            color: DISCORD_COLORS.ERROR
        });
        return json({ error: 'Bot trader failed', details: error.message }, { status: 500 });
    }
}