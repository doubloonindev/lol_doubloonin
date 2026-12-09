import type { Database } from '$lib/models/database.types';

export type CampaignEscrow = Database['eve']['Tables']['campaign_escrows']['Row'];
export type WarzoneSystem = Database['eve']['Tables']['warzone_systems']['Row'];
export type CurrentFactionPayout = Database['eve']['Views']['current_faction_payouts']['Row'];
export type MarketAssetRow = Database['public']['Tables']['market_assets']['Row'];