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

        // 2. Scan Market (To establish the benchmark "Best Ratio")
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
        let bestRatio = -1;

        for (const asset of assets) {
            const dailyPayout = (asset.payout_rate_per_second || 0) * 86400;
            const ratio = dailyPayout / (asset.current_price || 1);
            
            assetMap.set(asset.asset_id, { ...asset, ratio });

            if (ratio > bestRatio) {
                bestRatio = ratio;
            }
        }

        // Define a "poor ratio" threshold (e.g., yields less than 40% of the best market option)
        const POOR_RATIO_THRESHOLD = bestRatio * 0.4;
        console.log(`📉 Liquidation Threshold set at ratio: ${POOR_RATIO_THRESHOLD.toFixed(4)}`);

        // 3. Evaluate Portfolio & Sell Poor Assets
        console.log('📦 Evaluating current portfolio...');
        const { data: holdings, error: holdingsError } = await supabase
            .from('user_holdings')
            .select('asset_id, shares')
            .eq('user_id', botId)
            .gt('shares', 0);

        if (holdingsError) throw new Error(`Failed to fetch holdings: ${holdingsError.message}`);

        let sellLogs = [];
        
        if (holdings && holdings.length > 0) {
            for (const holding of holdings) {
                const assetInfo = assetMap.get(holding.asset_id);
                if (!assetInfo) continue;

                if (assetInfo.ratio < POOR_RATIO_THRESHOLD) {
                    console.log(`🗑️ Selling ${holding.shares}x ${assetInfo.name} (Ratio: ${assetInfo.ratio.toFixed(4)})`);
                    
                    const { error: sellError } = await supabase.rpc('trade_asset', {
                        p_asset_id: holding.asset_id,
                        p_is_buy: false,
                        p_shares: holding.shares
                    });

                    if (sellError) {
                        console.error(`Failed to sell ${assetInfo.name}:`, sellError);
                    } else {
                        sellLogs.push(`**Sold:** ${holding.shares}x ${assetInfo.name}\n**Price:** ${assetInfo.current_price}/share\n**Yield Ratio:** ${assetInfo.ratio.toFixed(4)} (Poor)`);
                    }
                }
            }
        }

        // 4. Log Results
        if (sellLogs.length > 0) {
            console.log('✅ Liquidations completed successfully!');
            // Send red colored embed for liquidations
            await sendDiscordLog("📉 Bot Liquidated Poor Assets", sellLogs.join('\n\n'), 15548997); 
            
            return json({
                success: true,
                message: `Liquidated ${sellLogs.length} poor performing assets.`
            });
        } else {
            console.log('💤 Portfolio is healthy. No liquidations needed.');
            
            return json({
                success: true,
                message: 'No poor assets found to sell.'
            });
        }

    } catch (error: any) {
        console.error('❌ Bot liquidation pipeline crashed:', error);
        await sendDiscordLog("❌ Bot Liquidation Failed", `**Error:** \`${error.message}\``, 15158332);
        return json({ error: 'Bot liquidation failed', details: error.message }, { status: 500 });
    }
}