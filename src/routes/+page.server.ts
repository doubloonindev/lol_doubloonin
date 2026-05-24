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

    data.forEach(c => {
        const ladderScore = c.ladder_market_score || 0;
        const proScore = c.pro_market_score || 0;

        const champBase = {
            id: c.champion_id.toString(),
            name: c.champion_name,
            image: getRiotImageUrl(c.champion_name),
            payout: c.payout || 0
        };

        // ✨ THE FIX: Filter out unplayed Pro champions first
        if (proScore <= 41) {
            // Force them to the Ladder side using their ladder score
            ladderChamps.push({ ...champBase, score: ladderScore });
        }
        // Then continue with the normal comparison for the active champions
        else if (proScore > ladderScore) {
            proChamps.push({ ...champBase, score: proScore });
        } else if (ladderScore > proScore) {
            ladderChamps.push({ ...champBase, score: ladderScore });
        } else {
            // Tie-breaker for active champions with identical high scores
            if (proChamps.length < ladderChamps.length) {
                proChamps.push({ ...champBase, score: proScore });
            } else {
                ladderChamps.push({ ...champBase, score: ladderScore });
            }
        }
    });

    // Sort both arrays from highest score to lowest
    ladderChamps.sort((a, b) => b.score - a.score);
    proChamps.sort((a, b) => b.score - a.score);

    return {
        ladderChamps,
        proChamps
    };
};