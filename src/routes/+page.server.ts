// src/routes/+page.server.ts
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals: { supabase } }) => {
    const { data, error } = await supabase
        .schema('lol')
        .from('champion_market_scores')
        .select('*');

    if (error) {
        console.error("Error fetching market scores:", error);
        return { ladderChamps: [], proChamps: [] };
    }

    const getRiotImageUrl = (name: string) => {
        const cleanName = name.replace(/[^a-zA-Z0-9]/g, '');
        return `https://ddragon.leagueoflegends.com/cdn/14.10.1/img/champion/${cleanName}.png`;
    };

    const ladderChamps: any[] = [];
    const proChamps: any[] = [];

    // 1. Separate champions with NO pro activity from those WITH pro activity
    const activePro = data.filter(c => (c.pro_market_score || 0) > 41);
    const inactivePro = data.filter(c => (c.pro_market_score || 0) <= 41);

    // 2. Rank the active Pro champions by their "Pro Affinity" 
    // (How much higher is their Pro score compared to their Ladder score?)
    activePro.sort((a, b) => {
        const aAffinity = (a.pro_market_score || 0) - (a.ladder_market_score || 0);
        const bAffinity = (b.pro_market_score || 0) - (b.ladder_market_score || 0);
        return bAffinity - aAffinity; // Descending order
    });

    // 3. Combine them back into a single allocation queue
    const allocationQueue = [...activePro, ...inactivePro];

    // 4. Calculate exactly half the roster to ensure perfectly even columns
    const targetProCount = Math.floor(data.length / 2);

    // 5. Deal them out! Top half goes to Pro, bottom half goes to Ladder
    allocationQueue.forEach((c, index) => {
        const champBase = {
            id: c.champion_id.toString(),
            name: c.champion_name,
            image: getRiotImageUrl(c.champion_name),
            payout: c.payout || 0
        };

        if (index < targetProCount) {
            proChamps.push({ ...champBase, score: c.pro_market_score || 0 });
        } else {
            ladderChamps.push({ ...champBase, score: c.ladder_market_score || 0 });
        }
    });

    // 6. Finally, sort both columns highest-to-lowest for the UI display
    ladderChamps.sort((a, b) => b.score - a.score);
    proChamps.sort((a, b) => b.score - a.score);

    return {
        ladderChamps,
        proChamps
    };
};