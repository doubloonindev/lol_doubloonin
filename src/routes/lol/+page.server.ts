// src/routes/+page.server.ts
import type { PageServerLoad } from './$types';
import { getChampionIconSrc } from '$lib/utils/lolAssets';

export const load: PageServerLoad = async ({ setHeaders, locals: { supabase } }) => {
    setHeaders({ 'cache-control': 'public, max-age=60' });

    // ✨ CHANGED: Fetch from lol.matches instead of queue logs
    const [aggRes, priceRes, movers1dRes, movers7dRes, movers30dRes, recentMatchesRes] = await Promise.all([
        supabase.schema('lol').from('champion_market_30d_aggregated').select('champion_id, champion_name, champion_alias, payout, sma_30d_pro, sma_30d_ladder'),
        supabase.schema('public').from('market_assets').select('external_id, current_price').eq('category', 'lol_champion'),
        supabase.schema('lol').rpc('get_market_movers', { p_hours_back: 24 }),
        supabase.schema('lol').rpc('get_market_movers', { p_hours_back: 168 }),
        supabase.schema('lol').rpc('get_market_movers', { p_hours_back: 720 }),
        supabase.schema('lol').from('matches')
            .select('match_id, region, added_time')
            .eq('processed', true)
            .order('added_time', { ascending: false })
            .limit(5)
    ]);

    // ✨ NEW: Catch and log any hidden Supabase errors for the matches query
    if (recentMatchesRes.error) {
        console.error('❌ Error fetching recent matches:', recentMatchesRes.error.message);
    }

    if (aggRes.error || !aggRes.data) {
        return {
            marketChamps: [],
            movers1D: { topGainers: [], biggestLosers: [] },
            movers7D: { topGainers: [], biggestLosers: [] },
            movers30D: { topGainers: [], biggestLosers: [] },
            initialMatches: []
        };
    }

    const data = aggRes.data;
    const prices = priceRes.data || [];
    const priceMap = new Map(prices.map(p => [parseInt(p.external_id, 10), p.current_price]));

    const processMovers = (moversData: any[]) => {
        if (!moversData || moversData.length === 0) return { topGainers: [], biggestLosers: [] };
        const enriched = moversData.map((mover: any) => {
            const matchedChamp = data.find(c => c.champion_id === mover.champion_id);
            const alias = mover.champion_alias || matchedChamp?.champion_alias || mover.champion_name;
            return {
                ...mover,
                image: getChampionIconSrc({
                    id: mover.champion_id,
                    displayName: mover.champion_name,
                    alias
                }),
                champion_name: mover.champion_name,
                champion_alias: alias,
                price: priceMap.get(mover.champion_id) || 1000
            };
        });
        return {
            topGainers: enriched.filter((m: any) => m.payout_delta > 0).slice(0, 5),
            biggestLosers: enriched.filter((m: any) => m.payout_delta < 0).slice(-5).reverse()
        };
    };

    const marketChamps = data
        .filter((c): c is typeof c & { champion_id: number } => c.champion_id !== null)
        .map((c) => {
            const livePrice = priceMap.get(c.champion_id) || 1000;
            const alias = c.champion_alias ?? c.champion_name ?? '';
            return {
                id: c.champion_id.toString(),
                apiName: c.champion_name ?? '',
                displayName: alias,
                alias,
                image: getChampionIconSrc({
                    id: c.champion_id,
                    displayName: c.champion_name,
                    alias
                }),
                payout: c.payout || 0,
                price: livePrice,
                ladderScore: c.sma_30d_ladder || 0,
                proScore: c.sma_30d_pro || 0
            };
        });

    marketChamps.sort((a, b) => b.payout - a.payout);

    return {
        marketChamps,
        movers1D: processMovers(movers1dRes.data || []),
        movers7D: processMovers(movers7dRes.data || []),
        movers30D: processMovers(movers30dRes.data || []),
        initialMatches: recentMatchesRes.data || [] // ✨ NEW: Pass recent matches to frontend
    };
};