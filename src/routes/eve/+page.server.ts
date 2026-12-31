import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals: { supabase } }) => {
    const [systemsRes, escrowsRes, factionAssetsRes] = await Promise.all([
        supabase
            .schema('eve')
            .from('warzone_systems')
            .select('system_id, owner_faction_id, occupier_faction_id, corruption_state, suppression_state'),

        supabase
            .schema('eve')
            .from('campaign_escrows')
            .select(
                'campaign_id, pirate_faction_id, fob_system_name, status, accumulated_dbln, caldari_dbln, gallente_dbln, amarr_dbln, minmatar_dbln, victim_breakdown, created_at, settled_at'
            )
            .order('created_at', { ascending: false })
            .limit(12),

        supabase
            .from('market_assets')
            .select('external_id, payout_rate_per_second')
            .eq('category', 'eve_faction')
    ]);

    if (systemsRes.error) {
        console.error('Error loading warzone_systems:', systemsRes.error);
    }

    if (escrowsRes.error) {
        console.error('Error loading campaign_escrows:', escrowsRes.error);
    }

    if (factionAssetsRes.error) {
        console.error('Error loading eve_faction market_assets:', factionAssetsRes.error);
    }

    const payouts = (factionAssetsRes.data ?? []).map((asset) => ({
        faction_id: Number(asset.external_id),
        daily_payout: Number(asset.payout_rate_per_second ?? 0) * 86400
    }));

    return {
        warzoneSystems: systemsRes.data ?? [],
        escrows: escrowsRes.data ?? [],
        payouts
    };
};