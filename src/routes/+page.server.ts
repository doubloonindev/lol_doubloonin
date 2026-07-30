// src/routes/+page.server.ts
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ setHeaders, locals: { supabase } }) => {

    // Tell the browser and CDNs to cache this data for 60 seconds
    setHeaders({
        'cache-control': 'public, max-age=60'
    });

    // Fetch market scores and movers in parallel
    const [marketRes, moversRes] = await Promise.all([
        supabase
            .schema('lol')
            .from('champion_market_scores')
            .select('champion_id, champion_name, champion_alias, payout, price, pro_market_score, ladder_market_score'),
        
        supabase
            .schema('lol')
            .rpc('get_market_movers', { p_hours_back: 24 })
    ]);

    // 🚨 FIX 1: Early return if main market query fails so server doesn't crash
    if (marketRes.error || !marketRes.data) {
        console.error("❌ Error fetching market scores:", marketRes.error);
        return { ladderChamps: [], proChamps: [], topGainers: [], biggestLosers: [] };
    }

    if (moversRes.error) {
        console.error("❌ Error fetching market movers RPC:", moversRes.error);
    } else {
        console.log("📊 Raw Market Movers Count:", moversRes.data?.length || 0);
    }

    // Safely default to arrays
    const data = marketRes.data;
    const moversData = moversRes.data || [];

    // 🚨 FIX 2: Added `(name || '')` to prevent crashing if a name is null/undefined
    const getRiotImageUrl = (name: string) => {
        const cleanName = (name || '').replace(/[^a-zA-Z0-9]/g, '');
        return `https://ddragon.leagueoflegends.com/cdn/14.10.1/img/champion/${cleanName}.png`;
    };

// Inside your +page.server.ts

    // --- PHASE 1: PROCESS MOVERS ---
    let topGainers: any[] = [];
    let biggestLosers: any[] = [];

    if (moversData.length > 0) {
        const enrichedMovers = moversData.map((mover: any) => {
            const matchedChamp = data.find(c => c.champion_id === mover.champion_id);
            
            return {
                ...mover,
                image: getRiotImageUrl(mover.champion_name),
                // Keep the original API name intact for routing/images
                champion_name: mover.champion_name,
                // Add the alias explicitly for the UI display
                champion_alias: mover.champion_alias || matchedChamp?.champion_alias || mover.champion_name,
                price: matchedChamp?.price || 100 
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

    const proScores = data.map(c => c.pro_market_score || 0);
    const inactiveThreshold = proScores.length > 0 ? Math.min(...proScores) : 0;

    const activePro = data.filter(c => (c.pro_market_score || 0) > inactiveThreshold);
    const inactivePro = data.filter(c => (c.pro_market_score || 0) <= inactiveThreshold);

    activePro.sort((a, b) => {
        const aAffinity = (a.pro_market_score || 0) - (a.ladder_market_score || 0);
        const bAffinity = (b.pro_market_score || 0) - (b.ladder_market_score || 0);
        return bAffinity - aAffinity;
    });

    const allocationQueue = [...activePro, ...inactivePro];
    const targetProCount = Math.floor(data.length / 2);

    allocationQueue.forEach((c, index) => {
        const champBase = {
            id: c.champion_id.toString(),
            apiName: c.champion_name, 
            displayName: c.champion_alias, 
            alias: c.champion_alias, 
            image: getRiotImageUrl(c.champion_name),
            payout: c.payout || 0,
            price: c.price || 100 
        };

        if (index < targetProCount) {
            proChamps.push({ ...champBase, score: c.pro_market_score || 0 });
        } else {
            ladderChamps.push({ ...champBase, score: c.ladder_market_score || 0 });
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