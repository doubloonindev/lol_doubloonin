// src/lib/utils/lolAssets.ts
const CHAMPION_ICON_BASE = '/assets/images/lol/champion-icons';

// Keep filename quirks (like LeBlanc -> Leblanc.webp) in one place
const CHAMPION_ICON_OVERRIDES: Record<string, string> = {
    leblanc: 'Leblanc',
    //monkeyking: 'Wukong',
    nunuwillump: 'Nunu',
    renataglasc: 'Renata'
};

export function toChampionIconSlug(raw: string): string {
    return raw
        .normalize('NFKD')
        .replace(/[\u0300-\u036f]/g, '') // strip accents
        .replace(/['’.\s&-]+/g, '')     // remove apostrophes, spaces, dots, hyphens
        .trim();
}

export interface ChampionIconInput {
    image?: string | null;
    displayName?: string | null;
    alias?: string | null;
    id?: string | number | null;
}

export function getChampionIconSrc(champ: ChampionIconInput): string {
    if (champ.image?.startsWith('/assets/')) {
        return champ.image;
    }

    const source =
        champ.displayName ||
        champ.alias ||
        (champ.id !== undefined && champ.id !== null ? String(champ.id) : '');

    const slug = toChampionIconSlug(source);
    if (!slug) {
        return champ.image || `${CHAMPION_ICON_BASE}/Aatrox.webp`;
    }

    const fileName = CHAMPION_ICON_OVERRIDES[slug.toLowerCase()] ?? slug;
    return `${CHAMPION_ICON_BASE}/${encodeURIComponent(fileName)}.webp`;
}