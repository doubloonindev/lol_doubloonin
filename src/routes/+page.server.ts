// src/routes/+page.server.ts
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals: { supabase } }) => {
    // ✨ Fetch both the main market and the 24-hour movers simultaneously 
    const [marketRes, moversRes] = await Promise.all([
        supabase
            .schema('lol')
            .from('champion_market_scores')
            .select('champion_id, champion_name, champion_alias, payout, pro_market_score, ladder_market_score'),
        
        supabase
            .schema('lol')
            .rpc('get_market_movers', { p_hours_back: 24 })
    ]);

    if (marketRes.error) {
        console.error("❌ Error fetching market scores:", marketRes.error);
        return { ladderChamps: [], proChamps: [], topGainers: [], biggestLosers: [] };
    }

    if (moversRes.error) {
        console.error("❌ Error fetching market movers RPC:", moversRes.error);
    }

    const data = marketRes.data;
    const moversData = moversRes.data || [];

    const getRiotImageUrl = (name: string) => {
        const cleanName = name.replace(/[^a-zA-Z0-9]/g, '');
        return `https://ddragon.leagueoflegends.com/cdn/14.10.1/img/champion/${cleanName}.png`;
    };

    // --- PHASE 1: PROCESS MOVERS ---
    let topGainers: any[] = [];
    let biggestLosers: any[] = [];

    if (moversData.length > 0) {
        const enrichedMovers = moversData.map((mover: any) => {
            // ✨ LOOKUP: Find the matching champion in the main data array
            const matchedChamp = data.find(c => c.champion_id === mover.champion_id);
            
            return {
                ...mover,
                // Pass the strict API name to the image builder BEFORE we overwrite it
                image: getRiotImageUrl(mover.champion_name),
                
                // ✨ OVERWRITE: Swap out the strict name for the alias
                // If it can't find an alias, it safely falls back to the standard name
                champion_name: matchedChamp?.champion_alias || mover.champion_name
            };
        });

        // SAFTEY FILTER: Explicitly separate positive and negative deltas
        const allGainers = enrichedMovers.filter((m: any) => m.payout_delta > 0);
        const allLosers = enrichedMovers.filter((m: any) => m.payout_delta < 0);

        // Grab the top 5 positive movers
        topGainers = allGainers.slice(0, 5);
        
        // Grab the absolute worst negative movers
        biggestLosers = allLosers.slice(-5).reverse();
    }

    // --- PHASE 2: PROCESS LADDER & PRO (Your existing logic) ---
    const ladderChamps: any[] = [];
    const proChamps: any[] = [];

    const proScores = data.map(c => c.pro_market_score || 0);
    const inactiveThreshold = Math.min(...proScores);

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
            payout: c.payout || 0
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