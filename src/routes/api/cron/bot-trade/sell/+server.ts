import { json, type RequestEvent } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(env.SUPABASE_URL, env.SUPABASE_KEY);

// Helper function to send Discord alerts
async function sendDiscordLog(title: string, description: string, color: number) {
    if (!env.DISCORD_WEBHOOK_URL) return;
    try {
        await fetch(env.DISCORD_WEBHOOK_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                embeds: [{ title, description, color, timestamp: new Date().toISOString() }]
            })
        });
    } catch (e) {
        console.error("Failed to send Discord webhook:", e);
    }
}

export async function GET({ request }: RequestEvent) {
    console.log('🤖 --- BOT LIQUIDATION PIPELINE INITIATED ---');
    const authHeader = request.headers.get('Authorization');
    
    if (authHeader !== `Bearer ${env.CRON_SECRET}`) {
        console.error('❌ CRON Auth Failed: Invalid Secret');
        return json({ error: 'Unauthorized' }, { status: 401 });
    }

    try {
        // 1. Authenticate
        console.log('🔑 Authenticating bot user...');
        const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
            email: env.BOT_EMAIL as string,
            password: env.BOT_PASSWORD as string
        });

        if (authError) throw new Error(`Bot Auth Failed: ${authError.message}`);
        const botId = authData.user.id;
        console.log(`✅ Bot Authenticated (ID: ${botId})`);

        // 2. Scan Market (To calculate current ratios for all assets)
        console.log('📊 Scanning market to establish baseline yields...');
        const { data: assets, error: assetError } = await supabase
            .from('market_assets')
            .select('asset_id, name, current_price, payout_rate_per_second')
            .eq('category', 'lol_champion')
            .gt('current_price', 0);

        if (assetError || !assets || assets.length === 0) {
            throw new Error('Failed to fetch market assets.');
        }

        const assetMap = new Map();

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
        let worstHolding = null;
        let worstAssetInfo = null;

        // Iterate through all holdings to find the absolute lowest ratio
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
            console.log(`🗑️ Worst Performer Found: ${worstAssetInfo.name} (Ratio: ${worstRatio.toFixed(4)}). Selling 1 share...`);
            
            const { error: sellError } = await supabase.rpc('trade_asset', {
                p_asset_id: worstHolding.asset_id,
                p_is_buy: false,
                p_shares: 1 // Hardcoded to 1 share
            });

            if (sellError) {
                console.error(`Failed to sell ${worstAssetInfo.name}:`, sellError);
                throw new Error(`Sell RPC failed: ${sellError.message}`);
            }

            console.log('✅ Liquidation completed successfully!');
            
            const logMessage = `**Sold:** 1x ${worstAssetInfo.name}\n**Price:** ${worstAssetInfo.current_price}/share\n**Yield Ratio:** ${worstRatio.toFixed(4)} (Worst in portfolio)`;
            await sendDiscordLog("📉 Bot Liquidated Worst Asset", logMessage, 15548997); 
            
            return json({
                success: true,
                message: `Liquidated 1 share of ${worstAssetInfo.name}.`
            });
        } else {
            return json({
                success: true,
                message: 'Failed to identify the worst asset.'
            });
        }

    } catch (error: any) {
        console.error('❌ Bot liquidation pipeline crashed:', error);
        await sendDiscordLog("❌ Bot Liquidation Failed", `**Error:** \`${error.message}\``, 15158332);
        return json({ error: 'Bot liquidation failed', details: error.message }, { status: 500 });
    }
}