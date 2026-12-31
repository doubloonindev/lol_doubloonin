// src/routes/lol/champion/[name]/+page.server.ts
import { error, fail } from '@sveltejs/kit';
import type { PageServerLoad, Actions } from './$types';
import { getChampionIconSrc, getChampionSplashSrc } from '$lib/types/lol';

interface TradeAssetResult {
    success: boolean;
    transaction_value: number;
    tax_paid: number;
    net_cost: number;
    new_price: number;
    new_balance: number;
    new_shares: number;
    average_buy_price: number;
}

export const load: PageServerLoad = async ({ params, locals: { supabase } }) => {
    const championParam = params.name;

    // ==========================================
    // 1. PRIMARY LOOKUP: Match the Alias
    // ==========================================
    let { data: champAgg, error: aggError } = await supabase
        .schema('lol')
        .from('champion_market_30d_aggregated')
        .select('*')
        .ilike('champion_alias', championParam)
        .maybeSingle();

    // ==========================================
    // 2. FALLBACK LOOKUP: Match the API Name
    // ==========================================
    if (!champAgg) {
        const { data: fallbackAgg, error: fallbackError } = await supabase
            .schema('lol')
            .from('champion_market_30d_aggregated')
            .select('*')
            .ilike('champion_name', championParam)
            .maybeSingle();

        champAgg = fallbackAgg;
        if (fallbackError) aggError = fallbackError;
    }

    if (aggError) {
        console.error(`❌ DB Error fetching aggregated view for (${championParam}):`, aggError);
    }

    if (!champAgg || champAgg.champion_id === null || !champAgg.champion_name) {
        throw error(404, 'Champion not found on the market exchange.');
    }

    const champId = champAgg.champion_id;
    const champName = champAgg.champion_name;
    const displayName = champAgg.champion_alias || champName;

    // ==========================================
    // ✨ FIX 1: GET THE TRUE UNIVERSAL UUID
    // ==========================================
    const { data: marketAsset, error: assetError } = await supabase
        .from('market_assets')
        .select('asset_id, current_price')
        .eq('external_id', champId.toString())
        .eq('category', 'lol_champion')
        .single();

    if (assetError || !marketAsset) {
        console.error(`❌ Universal Asset missing for ID ${champId}:`, assetError);
        throw error(404, 'Asset not mapped in the universal market.');
    }

    const trueUuid = marketAsset.asset_id;
    const livePrice = Number(marketAsset.current_price ?? 1000);

    // ==========================================
    // 3. SECONDARY LOOKUP: Live daily stats
    // ==========================================
    const { data: champRaw, error: rawError } = await supabase
        .schema('lol')
        .from('champion_market_scores')
        .select('pick_count, ban_count, win_count, loss_count')
        .eq('champion_id', champId)
        .maybeSingle();

    if (rawError) {
        console.error(`❌ DB Error fetching raw stats for ID ${champId}:`, rawError);
    }

    // ==========================================
    // 4. FETCH HISTORICAL CHARTS
    // ==========================================
    const { data: rawHistoryData, error: historyError } = await supabase
        .schema('public')
        .from('price_history')
        .select('recorded_at, price')
        .eq('asset_id', champId.toString())
        .order('recorded_at', { ascending: false })
        .limit(1000);

    const { data: rawPayoutHistoryData, error: payoutHistoryError } = await supabase
        .schema('lol')
        .from('champion_payout_history')
        .select('recorded_at, payout')
        .eq('champion_id', champId)
        .order('recorded_at', { ascending: false })
        .limit(1000);

    if (historyError) console.error('❌ Price History Error:', historyError);
    if (payoutHistoryError) console.error('❌ Payout History Error:', payoutHistoryError);

    const historyData = (rawHistoryData ?? [])
        .filter((row): row is { recorded_at: string; price: number } => row.recorded_at !== null)
        .reverse();

    // Sync trailing price with market_assets.current_price when recent trades were throttled in price_history
    const lastHistory = historyData[historyData.length - 1];
    if (!lastHistory) {
        historyData.push({
            recorded_at: new Date().toISOString(),
            price: livePrice
        });
    } else if (Number(lastHistory.price) !== livePrice) {
        const parsedLastTime = new Date(lastHistory.recorded_at.replace(' ', 'T')).getTime();
        const syncTime = Number.isNaN(parsedLastTime)
            ? Date.now()
            : Math.min(parsedLastTime + 1000, Date.now());

        historyData.push({
            recorded_at: new Date(syncTime).toISOString(),
            price: livePrice
        });
    }

    const payoutHistoryData = (rawPayoutHistoryData ?? [])
        .filter((row): row is { recorded_at: string; payout: number } => row.recorded_at !== null)
        .reverse();

    const {
        data: { user }
    } = await supabase.auth.getUser();

    let userBalance = 10000;
    let userShares = 0;
    let avgBuyPrice: number | null = null;

    if (user) {
        const { data: wallet } = await supabase
            .from('user_wallets')
            .select('balance')
            .eq('id', user.id)
            .maybeSingle();

        if (wallet) userBalance = wallet.balance;

        const { data: holding } = await supabase
            .from('user_holdings')
            .select('shares, average_buy_price')
            .eq('user_id', user.id)
            .eq('asset_id', trueUuid)
            .maybeSingle();

        if (holding) {
            userShares = Number(holding.shares ?? 0);
            avgBuyPrice =
                holding.average_buy_price != null
                    ? Number(holding.average_buy_price)
                    : null;
        }
    }

    // ==========================================
    // 5. FETCH MATCHES FOR TOP TEAMS
    // ==========================================
    const rawTopTeams = Array.isArray(champAgg.top_teams)
        ? (champAgg.top_teams as Record<string, any>[])
        : [];
    let topTeams = rawTopTeams.slice(0, 5);
    const teamNames = topTeams.map((t) => String(t.name ?? '')).filter(Boolean);

    if (teamNames.length > 0) {
        const { data: teamMatches, error: matchError } = await supabase
            .schema('lol')
            .rpc('get_team_matches_for_champion', {
                p_champion_name: champName,
                p_team_names: teamNames
            });

        if (matchError) console.error('❌ Error fetching pro matches:', matchError);

        topTeams = topTeams.map((team) => {
            return {
                ...team,
                matches: (teamMatches || [])
                    .filter((m) => m.team_name === team.name)
                    .map((m) => ({
                        player: m.player_name,
                        opponent: m.opponent,
                        result: m.result,
                        action: m.action,
                        points: m.points,
                        tournament: m.tournament,
                        date: m.match_date,
                        kda: m.kda
                    }))
            };
        });
    }

    const rawTopPlayers = Array.isArray(champAgg.top_players)
        ? (champAgg.top_players as Record<string, any>[])
        : [];

    return {
        title: displayName,
        champion: {
            id: trueUuid,
            name: displayName,
            apiName: champName,
            icon: getChampionIconSrc({
                displayName: champName,
                alias: champAgg.champion_alias,
                id: champId
            }),
            splash: getChampionSplashSrc({
                displayName: champName,
                alias: champAgg.champion_alias,
                id: champId
            }),
            ladderScore: champAgg.sma_30d_ladder || 0,
            proScore: champAgg.sma_30d_pro || 0,
            payout: champAgg.payout || 0,
            picks: champRaw?.pick_count || 0,
            bans: champRaw?.ban_count || 0,
            wins: champRaw?.win_count || 0,
            losses: champRaw?.loss_count || 0,
            price: livePrice,

            topPlayers: rawTopPlayers.slice(0, 5),
            topTeams
        },

        priceHistory: historyData,
        payoutHistory: payoutHistoryData,

        userFinance: {
            balance: userBalance,
            sharesOwned: userShares,
            avgBuyPrice,
            isLoggedIn: true
        }
    };
};

export const actions: Actions = {
    trade: async ({ request, locals: { supabase } }) => {
        const formData = await request.formData();

        const assetId = formData.get('champion_id') as string;
        const shares = parseInt(formData.get('shares') as string);
        const actionType = formData.get('action_type');

        if (!assetId || shares < 1 || !actionType) {
            return fail(400, { error: 'Invalid trade parameters.' });
        }

        const isBuy = actionType === 'buy';

        let isGuest = true;
        const {
            data: { user }
        } = await supabase.auth.getUser();

        if (user && !user.is_anonymous) {
            isGuest = false;
        } else if (!user) {
            const { error: authError } = await supabase.auth.signInAnonymously();
            if (authError) {
                console.error('Guest Auth Error:', authError);
                return fail(500, { error: 'Failed to initialize market session.' });
            }
        }

        const { data: response, error: dbError } = await supabase.rpc('trade_asset', {
            p_asset_id: assetId,
            p_shares: shares,
            p_is_buy: isBuy
        });

        if (dbError || !response) {
            console.error('Trade Error:', dbError);
            return fail(400, { error: dbError?.message ?? 'Trade failed.' });
        }

        const result = response as unknown as TradeAssetResult;

        return {
            success: true,
            isBuy,
            shares,
            isGuest,
            transactionValue: result.transaction_value,
            newPrice: result.new_price,
            newBalance: result.new_balance,
            newShares: result.new_shares,
            newAverageBuyPrice: result.average_buy_price
        };
    }
};