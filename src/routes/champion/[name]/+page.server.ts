// src/routes/champion/[name]/+page.server.ts
import { error, fail } from '@sveltejs/kit';
import type { PageServerLoad, Actions } from './$types';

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

    if (!champAgg) {
        throw error(404, 'Champion not found on the market exchange.');
    }

    // ==========================================
    // ✨ FIX 1: GET THE TRUE UNIVERSAL UUID
    // ==========================================
    const { data: marketAsset, error: assetError } = await supabase
        .from('market_assets')
        .select('asset_id, current_price')
        .eq('external_id', champAgg.champion_id.toString())
        .eq('category', 'lol_champion')
        .single();

    if (assetError || !marketAsset) {
        console.error(`❌ Universal Asset missing for ID ${champAgg.champion_id}:`, assetError);
        throw error(404, 'Asset not mapped in the universal market.');
    }

    const trueUuid = marketAsset.asset_id;

    // ==========================================
    // 3. SECONDARY LOOKUP: Live daily stats
    // ==========================================
    const { data: champRaw, error: rawError } = await supabase
        .schema('lol')
        .from('champion_market_scores')
        .select('pick_count, ban_count, win_count, loss_count')
        .eq('champion_id', champAgg.champion_id)
        .maybeSingle();

    if (rawError) {
        console.error(`❌ DB Error fetching raw stats for ID ${champAgg.champion_id}:`, rawError);
    }

    // ==========================================
    // 4. FETCH HISTORICAL CHARTS
    // ==========================================
    const { data: rawHistoryData, error: historyError } = await supabase
        .schema('public')
        .from('price_history')
        .select('recorded_at, price')
        .eq('asset_id', champAgg.champion_id.toString())
        // ✨ FIX: Fetch newest first to bypass the 1000 row limit cutoff
        .order('recorded_at', { ascending: false })
        .limit(1000);

    const { data: rawPayoutHistoryData, error: payoutHistoryError } = await supabase
        .schema('lol')
        .from('champion_payout_history')
        .select('recorded_at, payout')
        .eq('champion_id', champAgg.champion_id)
        // ✨ FIX: Fetch newest first
        .order('recorded_at', { ascending: false })
        .limit(1000);

    if (historyError) console.error("❌ Price History Error:", historyError);
    if (payoutHistoryError) console.error("❌ Payout History Error:", payoutHistoryError);

    // ✨ FIX: Reverse the arrays back to chronological order for the chart
    const historyData = (rawHistoryData || []).reverse();
    const payoutHistoryData = (rawPayoutHistoryData || []).reverse();

    const getRiotImageUrl = (name: string, type: 'splash' | 'icon' = 'icon') => {
        const cleanName = (name || '').replace(/[^a-zA-Z0-9]/g, '');
        if (type === 'splash') {
            return `https://ddragon.leagueoflegends.com/cdn/img/champion/splash/${cleanName}_0.jpg`;
        }
        return `https://ddragon.leagueoflegends.com/cdn/14.10.1/img/champion/${cleanName}.png`;
    };

    const { data: { user } } = await supabase.auth.getUser();

    let userBalance = 10000; 
    let userShares = 0;

    if (user) {
        const { data: wallet } = await supabase
            .from('user_wallets')
            .select('balance')
            .eq('id', user.id)
            .single();

        if (wallet) userBalance = wallet.balance;

        const { data: holding } = await supabase
            .from('user_holdings')
            .select('shares')
            .eq('user_id', user.id)
            // ✨ FIX 2: Use the newly fetched UUID when checking holdings!
            .eq('asset_id', trueUuid)
            .single();

        if (holding) userShares = holding.shares;
    }

// ==========================================
    // 5. FETCH MATCHES FOR TOP TEAMS
    // ==========================================
    let topTeams = (champAgg.top_teams || []).slice(0, 3);
    const teamNames = topTeams.map((t: any) => t.name);

if (teamNames.length > 0) {
        const { data: teamMatches, error: matchError } = await supabase
            .schema('lol')
            .rpc('get_team_matches_for_champion', {
                p_champion_name: champAgg.champion_name,
                p_team_names: teamNames
            });

        if (matchError) console.error("❌ Error fetching pro matches:", matchError);

        topTeams = topTeams.map((team: any) => {
            return {
                ...team,
                matches: (teamMatches || [])
                    .filter((m: any) => m.team_name === team.name)
                    .map((m: any) => ({
                        player: m.player_name,
                        opponent: m.opponent,
                        result: m.result,
                        action: m.action, // NEW
                        points: m.points, // NEW
                        tournament: m.tournament,
                        date: m.match_date,
                        kda: m.kda
                    }))
            };
        });
    }

    return {
        champion: {
            // ✨ FIX 3: Pass the true UUID to the frontend so it gets correctly submitted!
            id: trueUuid,
            name: champAgg.champion_alias || champAgg.champion_name,
            apiName: champAgg.champion_name,
            icon: getRiotImageUrl(champAgg.champion_name, 'icon'),
            splash: getRiotImageUrl(champAgg.champion_name, 'splash'),
            ladderScore: champAgg.sma_30d_ladder || 0,
            proScore: champAgg.sma_30d_pro || 0,
            payout: champAgg.payout || 0,
            picks: champRaw?.pick_count || 0,
            bans: champRaw?.ban_count || 0,
            wins: champRaw?.win_count || 0,
            losses: champRaw?.loss_count || 0,
            price: marketAsset.current_price || 1000,
            
            topPlayers: (champAgg.top_players || []).slice(0, 3),
            topTeams: topTeams // ✨ Pass the enriched team array to the UI
        },
        
        priceHistory: historyData || [],
        payoutHistory: payoutHistoryData || [],
        
        userFinance: {
            balance: userBalance,
            sharesOwned: userShares,
            isLoggedIn: true 
        }
    };
};

export const actions: Actions = {
    trade: async ({ request, locals: { supabase } }) => {
        const formData = await request.formData();
        
        // This will now successfully receive the true UUID passed down from the load function
        const assetId = formData.get('champion_id') as string; 
        const shares = parseInt(formData.get('shares') as string);
        const actionType = formData.get('action_type');

        if (!assetId || shares < 1 || !actionType) {
            return fail(400, { error: "Invalid trade parameters." });
        }

        const isBuy = actionType === 'buy';

        let isGuest = true;
        const { data: { user } } = await supabase.auth.getUser();
        
        if (user && !user.is_anonymous) {
            isGuest = false; 
        } else if (!user) {
            const { error: authError } = await supabase.auth.signInAnonymously();
            if (authError) {
                console.error("Guest Auth Error:", authError);
                return fail(500, { error: "Failed to initialize market session." });
            }
        }

        const { data: response, error: dbError } = await supabase
            .rpc('trade_asset', {
                p_asset_id: assetId,
                p_shares: shares,
                p_is_buy: isBuy
            });

        if (dbError) {
            console.error("Trade Error:", dbError);
            return fail(400, { error: dbError.message });
        }

        return {
            success: true,
            isBuy,
            shares,
            isGuest, 
            transactionValue: response.transaction_value,
            newPrice: response.new_price,
            newBalance: response.new_balance,
            newShares: response.new_shares
        };
    }
};