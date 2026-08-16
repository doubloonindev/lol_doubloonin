// src/routes/+page.server.ts
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ setHeaders, locals: { supabase } }) => {

    // Tell the browser and CDNs to cache this data for 60 seconds
    setHeaders({
        'cache-control': 'public, max-age=60'
    });

    // Fetch aggregated scores, live prices, and movers in parallel
    const [aggRes, priceRes, moversRes] = await Promise.all([
        supabase
            .schema('lol')
            .from('champion_market_30d_aggregated')
            .select('champion_id, champion_name, champion_alias, payout, sma_30d_pro, sma_30d_ladder'),
        
        supabase
            .schema('public') 
            .from('market_assets')
            .select('external_id, current_price')
            .eq('category', 'lol_champion'),
            
        supabase
            .schema('lol')
            .rpc('get_market_movers', { p_hours_back: 24 })
    ]);

    // Early return if main market query fails so server doesn't crash
    if (aggRes.error || !aggRes.data) {
        console.error("❌ Error fetching aggregated market scores:", aggRes.error);
        return { marketChamps: [], topGainers: [], biggestLosers: [] };
    }

    if (moversRes.error) {
        console.error("❌ Error fetching market movers RPC:", moversRes.error);
    }

    // Safely default to arrays
    const data = aggRes.data;
    const prices = priceRes.data || [];
    const moversData = moversRes.data || [];

    // Map external_id (string) to champion_id (integer) and use current_price
    const priceMap = new Map(prices.map(p => [parseInt(p.external_id, 10), p.current_price]));

    const getRiotImageUrl = (name: string) => {
        const cleanName = (name || '').replace(/[^a-zA-Z0-9]/g, '');
        return `https://ddragon.leagueoflegends.com/cdn/14.10.1/img/champion/${cleanName}.png`;
    };

    // --- PHASE 1: PROCESS MOVERS ---
    let topGainers: any[] = [];
    let biggestLosers: any[] = [];

    if (moversData.length > 0) {
        const enrichedMovers = moversData.map((mover: any) => {
            const matchedChamp = data.find(c => c.champion_id === mover.champion_id);
            const livePrice = priceMap.get(mover.champion_id) || 1000; 
            
            return {
                ...mover,
                image: getRiotImageUrl(mover.champion_name),
                // Keep the original API name intact for routing/images
                champion_name: mover.champion_name,
                // Add the alias explicitly for the UI display
                champion_alias: mover.champion_alias || matchedChamp?.champion_alias || mover.champion_name,
                price: livePrice
            };
        });

        const allGainers = enrichedMovers.filter((m: any) => m.payout_delta > 0);
        const allLosers = enrichedMovers.filter((m: any) => m.payout_delta < 0);

        topGainers = allGainers.slice(0, 5);
        biggestLosers = allLosers.slice(-5).reverse();
    }

    // --- PHASE 2: PROCESS MARKET LIST ---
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
            // Keeping these intact just in case you want to display them in a tooltip later
            ladderScore: c.sma_30d_ladder || 0,
            proScore: c.sma_30d_pro || 0
        };
    });

    // Sort the entire unified list by payout descending for the scrolling wheel
    marketChamps.sort((a, b) => b.payout - a.payout);

    return {
        marketChamps,
        topGainers,
        biggestLosers
    };
};