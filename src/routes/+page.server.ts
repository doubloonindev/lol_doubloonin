// src/routes/+page.server.ts
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ setHeaders, locals: { supabase } }) => {
    setHeaders({
        'cache-control': 'public, max-age=60'
    });

    // Fetch aggregated scores, live prices, and all three mover timeframes in parallel
    const [aggRes, priceRes, movers1dRes, movers7dRes, movers30dRes, queueLogRes] = await Promise.all([
        supabase.schema('lol').from('champion_market_30d_aggregated').select('champion_id, champion_name, champion_alias, payout, sma_30d_pro, sma_30d_ladder'),
        supabase.schema('public').from('market_assets').select('external_id, current_price').eq('category', 'lol_champion'),
        supabase.schema('lol').rpc('get_market_movers', { p_hours_back: 24 }),
        supabase.schema('lol').rpc('get_market_movers', { p_hours_back: 168 }),
        supabase.schema('lol').rpc('get_market_movers', { p_hours_back: 720 }),
        supabase.schema('lol').from('match_queue_logs').select('*').order('created_at', { ascending: false }).limit(1).single()
    ]);

    if (aggRes.error || !aggRes.data) {
        console.error("❌ Error fetching aggregated market scores:", aggRes.error);
        return { 
            marketChamps: [], 
            movers1D: { topGainers: [], biggestLosers: [] }, 
            movers7D: { topGainers: [], biggestLosers: [] }, 
            movers30D: { topGainers: [], biggestLosers: [] } 
        };
    }

    const data = aggRes.data;
    const prices = priceRes.data || [];
    const priceMap = new Map(prices.map(p => [parseInt(p.external_id, 10), p.current_price]));

    const getRiotImageUrl = (name: string) => {
        const cleanName = (name || '').replace(/[^a-zA-Z0-9]/g, '');
        return `https://ddragon.leagueoflegends.com/cdn/14.10.1/img/champion/${cleanName}.png`;
    };

    // --- HELPER: PROCESS MOVERS ---
    const processMovers = (moversData: any[]) => {
        if (!moversData || moversData.length === 0) return { topGainers: [], biggestLosers: [] };

        const enriched = moversData.map((mover: any) => {
            const matchedChamp = data.find(c => c.champion_id === mover.champion_id);
            return {
                ...mover,
                image: getRiotImageUrl(mover.champion_name),
                champion_name: mover.champion_name,
                champion_alias: mover.champion_alias || matchedChamp?.champion_alias || mover.champion_name,
                price: priceMap.get(mover.champion_id) || 1000
            };
        });

        return {
            topGainers: enriched.filter((m: any) => m.payout_delta > 0).slice(0, 5),
            biggestLosers: enriched.filter((m: any) => m.payout_delta < 0).slice(-5).reverse()
        };
    };

    // --- PROCESS MARKET LIST ---
    const marketChamps = data.map((c) => {
        const livePrice = priceMap.get(c.champion_id) || 1000;
        return {
            id: c.champion_id.toString(),
            apiName: c.champion_name, 
            displayName: c.champion_alias, 
            alias: c.champion_alias, 
            image: getRiotImageUrl(c.champion_name),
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
        initialQueueLog: queueLogRes.data || null // ✨ NEW: Pass log to frontend
    };
};