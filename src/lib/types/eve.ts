import type { Database } from '$lib/models/database.types';

export type CampaignEscrow = Database['eve']['Tables']['campaign_escrows']['Row'];
export type WarzoneSystem = Database['eve']['Tables']['warzone_systems']['Row'];
export type CurrentFactionPayout = Database['eve']['Views']['current_faction_payouts']['Row'];
export type MarketAssetRow = Database['public']['Tables']['market_assets']['Row'];

const EVE_FACTION_ICON_BASE = '/assets/images/eve/faction-icons';

export function getEveFactionHref(factionOrName: number | string): string {
    const meta = getEveFactionMeta(factionOrName);
    return meta ? `/eve/${encodeURIComponent(meta.slug)}` : '/eve';
}

export function getEveFactionIconSrc(factionOrName: number | string): string {
    const meta = getEveFactionMeta(factionOrName);
    const slug = meta?.slug ?? 'caldari';
    return `${EVE_FACTION_ICON_BASE}/${slug}.webp`;
}

export interface EveFactionMeta {
    id: number;
    slug: 'caldari' | 'minmatar' | 'amarr' | 'gallente' | 'guristas' | 'angel';
    name: string;
    color: string;
    isPirate: boolean;
}

export const EVE_FACTION_META: Record<number, EveFactionMeta> = {
    500001: { id: 500001, slug: 'caldari', name: 'Caldari State', color: '#38bdf8', isPirate: false },
    500002: { id: 500002, slug: 'minmatar', name: 'Minmatar Republic', color: '#ef4444', isPirate: false },
    500003: { id: 500003, slug: 'amarr', name: 'Amarr Empire', color: '#d4af37', isPirate: false },
    500004: { id: 500004, slug: 'gallente', name: 'Gallente Federation', color: '#10b981', isPirate: false },
    500010: { id: 500010, slug: 'guristas', name: 'Guristas Pirates', color: '#a855f7', isPirate: true },
    500011: { id: 500011, slug: 'angel', name: 'Angel Cartel', color: '#f97316', isPirate: true }
};

export function getEveFactionSlug(factionOrName: number | string): string | null {
    if (typeof factionOrName === 'number') {
        return EVE_FACTION_META[factionOrName]?.slug ?? null;
    }

    const normalized = factionOrName.trim().toLowerCase();
    if (!normalized) return null;

    if (EVE_FACTION_META[Number(normalized)]) {
        return EVE_FACTION_META[Number(normalized)].slug;
    }

    const match = Object.values(EVE_FACTION_META).find(
        (faction) =>
            normalized.includes(faction.slug) ||
            normalized.includes(faction.name.toLowerCase())
    );

    return match?.slug ?? normalized.split(/\s+/)[0];
}

export function getEveFactionMeta(factionOrName: number | string): EveFactionMeta | null {
    if (typeof factionOrName === 'number') {
        return EVE_FACTION_META[factionOrName] ?? null;
    }

    const normalized = factionOrName.trim().toLowerCase();
    if (!normalized) return null;

    if (EVE_FACTION_META[Number(normalized)]) {
        return EVE_FACTION_META[Number(normalized)];
    }

    return (
        Object.values(EVE_FACTION_META).find(
            (faction) =>
                faction.slug === normalized ||
                normalized.includes(faction.slug) ||
                normalized.includes(faction.name.toLowerCase())
        ) ?? null
    );
}