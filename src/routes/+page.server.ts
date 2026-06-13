// src/routes/+page.server.ts
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals: { supabase } }) => {
    // ✨ OPTIMIZATION: Now requesting 6 columns, including champion_alias
    const { data, error } = await supabase
        .schema('lol')
        .from('champion_market_scores')
        .select('champion_id, champion_name, champion_alias, payout, pro_market_score, ladder_market_score');

    if (error) {
        console.error("Error fetching market scores:", error);
        return { ladderChamps: [], proChamps: [] };
    }

    // This still safely relies on the strict API name
    const getRiotImageUrl = (name: string) => {
        const cleanName = name.replace(/[^a-zA-Z0-9]/g, '');
        return `https://ddragon.leagueoflegends.com/cdn/14.10.1/img/champion/${cleanName}.png`;
    };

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
            // ✨ NEW: Keep the raw API name for background searches
            apiName: c.champion_name, 
            // ✨ NEW: Fallback to champion_name if alias is null
            displayName: c.champion_alias || c.champion_name, 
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
        proChamps
    };
};