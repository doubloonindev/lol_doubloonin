import { json, type RequestEvent } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';
import { createClient } from '@supabase/supabase-js';

// We must initialize a standard client, not the Service Role client, 
// so we can log in and receive a user-scoped JWT for RLS.
const supabase = createClient(env.SUPABASE_URL, env.SUPABASE_KEY);

export async function GET({ request }: RequestEvent) {
    // 1. Verify cron authorization
    const authHeader = request.headers.get('Authorization');
    if (authHeader !== `Bearer ${env.CRON_SECRET}`) {
        return json({ error: 'Unauthorized' }, { status: 401 });
    }

    try {
        // 2. Authenticate as the Bot User
        const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
            email: env.BOT_EMAIL as string,
            password: env.BOT_PASSWORD as string
        });

        if (authError) throw new Error(`Bot Auth Failed: ${authError.message}`);
        const botId = authData.user.id;

        // 3. Fetch Bot's Wallet Balance
        const { data: wallet, error: walletError } = await supabase
            .from('user_wallets')
            .select('balance')
            .eq('id', botId)
            .single();

        if (walletError || !wallet) throw new Error('Failed to fetch bot wallet balance.');
        
        // Keep a minimum reserve so the bot doesn't completely drain itself
        const availableFunds = wallet.balance - 100; 
        if (availableFunds <= 0) {
            return json({ success: true, message: 'Bot has insufficient funds to trade this hour.' });
        }

        // 4. Find the Best Asset (Highest Payout / Price Ratio)
        const { data: assets, error: assetError } = await supabase
            .from('market_assets')
            .select('asset_id, name, current_price, payout_rate_per_second')
            .eq('category', 'lol_champion')
            .gt('current_price', 0); // Prevent division by zero

        if (assetError || !assets || assets.length === 0) {
            throw new Error('Failed to fetch market assets.');
        }

        let bestAsset = assets[0];
        let bestRatio = -1;

        for (const asset of assets) {
            // Calculate daily yield ratio (Payout per day / Price)
            const dailyPayout = (asset.payout_rate_per_second || 0) * 86400;
            const ratio = dailyPayout / (asset.current_price || 1);
            
            if (ratio > bestRatio) {
                bestRatio = ratio;
                bestAsset = asset;
            }
        }

        // 5. Calculate Maximum Affordable Shares
        const maxAffordableShares = Math.floor(availableFunds / (bestAsset.current_price || 1));
        
        // Buy a random chunk of affordable shares (between 10% and 50% of buying power) to simulate human pacing
        const sharesToBuy = Math.max(1, Math.floor(maxAffordableShares * (Math.random() * 0.4 + 0.1)));

        console.log(`🤖 Bot initiating trade: Buying ${sharesToBuy} shares of ${bestAsset.name} at ${bestAsset.current_price} (Ratio: ${bestRatio.toFixed(4)})`);

        // 6. Execute the Trade via RPC
        const { data: tradeResult, error: tradeError } = await supabase.rpc('trade_asset', {
            p_asset_id: bestAsset.asset_id,
            p_is_buy: true,
            p_shares: sharesToBuy
        });

        if (tradeError) throw new Error(`Trade RPC Failed: ${tradeError.message}`);

        return json({
            success: true,
            message: 'Bot trade executed successfully',
            trade: {
                champion: bestAsset.name,
                shares: sharesToBuy,
                price_per_share: bestAsset.current_price,
                total_cost: sharesToBuy * (bestAsset.current_price || 1)
            }
        });

    } catch (error: any) {
        console.error('Bot trader pipeline crashed:', error);
        return json({ error: 'Bot trader failed', details: error.message }, { status: 500 });
    }
}