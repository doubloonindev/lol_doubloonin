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
            .schema('lol')
            .from('champion_market_scores')
            .select('champion_id, price'),
            
        supabase
            .schema('lol')
            .rpc('get_market_movers', { p_hours_back: 24 })
    ]);

    // 🚨 FIX 1: Early return if main market query fails so server doesn't crash
    if (aggRes.error || !aggRes.data) {
        console.error("❌ Error fetching aggregated market scores:", aggRes.error);
        return { ladderChamps: [], proChamps: [], topGainers: [], biggestLosers: [] };
    }

    if (moversRes.error) {
        console.error("❌ Error fetching market movers RPC:", moversRes.error);
    } else {
        console.log("📊 Raw Market Movers Count:", moversRes.data?.length || 0);
    }

    // Safely default to arrays
    const data = aggRes.data;
    const prices = priceRes.data || [];
    const moversData = moversRes.data || [];

    // Create a fast lookup map for live prices
    const priceMap = new Map(prices.map(p => [p.champion_id, p.price]));

    // 🚨 FIX 2: Added `(name || '')` to prevent crashing if a name is null/undefined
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
            const livePrice = priceMap.get(mover.champion_id) || 100;
            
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

    // --- PHASE 2: PROCESS LADDER & PRO ---
    const ladderChamps: any[] = [];
    const proChamps: any[] = [];

    // Update affinity logic to use the new SMA columns from the aggregated view
    const proScores = data.map(c => c.sma_30d_pro || 0);
    const inactiveThreshold = proScores.length > 0 ? Math.min(...proScores) : 0;

    const activePro = data.filter(c => (c.sma_30d_pro || 0) > inactiveThreshold);
    const inactivePro = data.filter(c => (c.sma_30d_pro || 0) <= inactiveThreshold);

    activePro.sort((a, b) => {
        const aAffinity = (a.sma_30d_pro || 0) - (a.sma_30d_ladder || 0);
        const bAffinity = (b.sma_30d_pro || 0) - (b.sma_30d_ladder || 0);
        return bAffinity - aAffinity;
    });

    const allocationQueue = [...activePro, ...inactivePro];
    const targetProCount = Math.floor(data.length / 2);

    allocationQueue.forEach((c, index) => {
        const livePrice = priceMap.get(c.champion_id) || 100;

        const champBase = {
            id: c.champion_id.toString(),
            apiName: c.champion_name, 
            displayName: c.champion_alias, 
            alias: c.champion_alias, 
            image: getRiotImageUrl(c.champion_name),
            payout: c.payout || 0,
            price: livePrice 
        };

        if (index < targetProCount) {
            proChamps.push({ ...champBase, score: c.sma_30d_pro || 0 });
        } else {
            ladderChamps.push({ ...champBase, score: c.sma_30d_ladder || 0 });
        }
    });

    ladderChamps.sort((a, b) => b.payout - a.payout);
    proChamps.sort((a, b) => b.payout - a.payout);

    return {
        ladderChamps,
        proChamps,
        topGainers,
        biggestLosers
    };
};