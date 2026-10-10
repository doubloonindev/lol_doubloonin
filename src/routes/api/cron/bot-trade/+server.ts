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
    console.log('🤖 --- BOT TRADE PIPELINE INITIATED ---');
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
            await sendDiscordLog("💤 Bot Trade Skipped", `Insufficient funds. Balance: **${wallet.balance}** (Reserve: 100)`, 10197915);
            return json({ success: true, message: 'Bot has insufficient funds.' });
        }

        // 3. Scan Market
        console.log('📊 Scanning market assets for best yield...');
        const { data: assets, error: assetError } = await supabase
            .from('market_assets')
            .select('asset_id, name, current_price, payout_rate_per_second')
            .eq('category', 'lol_champion')
            .gt('current_price', 0);

        if (assetError || !assets || assets.length === 0) {
            throw new Error('Failed to fetch market assets or no assets available.');
        }

        let bestAsset = assets[0];
        let bestRatio = -1;

        for (const asset of assets) {
            const dailyPayout = (asset.payout_rate_per_second || 0) * 86400;
            const ratio = dailyPayout / (asset.current_price || 1);
            
            if (ratio > bestRatio) {
                bestRatio = ratio;
                bestAsset = asset;
            }
        }
        
        console.log(`🎯 Target Locked: ${bestAsset.name} at ${bestAsset.current_price} (Ratio:${bestRatio.toFixed(4)})`);

        // 4. Calculate Shares & Execute
        const maxAffordableShares = Math.floor(availableFunds / (bestAsset.current_price || 1));
        const sharesToBuy = Math.max(1, Math.floor(maxAffordableShares * (Math.random() * 0.4 + 0.1)));

        console.log(`🛒 Attempting to buy ${sharesToBuy} shares of${bestAsset.name}...`);

        const { data: tradeResult, error: tradeError } = await supabase.rpc('trade_asset', {
            p_asset_id: bestAsset.asset_id,
            p_is_buy: true,
            p_shares: sharesToBuy
        });

        if (tradeError) throw new Error(`Trade RPC Failed: ${tradeError.message}`);

        console.log('✅ Trade executed successfully!');
        
        const totalCost = sharesToBuy * (bestAsset.current_price || 1);
        await sendDiscordLog(
            "🤖 Bot Trade Executed", 
            `**Action:** Bought ${sharesToBuy}x${bestAsset.name}\n**Cost:** ${totalCost} (${bestAsset.current_price}/share)\n**Yield Ratio:** ${bestRatio.toFixed(4)}`, 
            5763719
        );

        return json({
            success: true,
            message: 'Bot trade executed successfully'
        });

    } catch (error: any) {
        console.error('❌ Bot trader pipeline crashed:', error);
        await sendDiscordLog("❌ Bot Trade Pipeline Failed", `**Error:** \`${error.message}\``, 15158332);
        return json({ error: 'Bot trader failed', details: error.message }, { status: 500 });
    }
}