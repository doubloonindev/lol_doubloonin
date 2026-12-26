// src/lib/utils/lolAssets.ts
const CHAMPION_ICON_BASE = '/assets/images/lol/champion-icons';
const CHAMPION_SPLASH_BASE = '/assets/images/lol/champion-splash-art';

// Keep filename quirks (like LeBlanc -> Leblanc) in one place
const CHAMPION_FILE_OVERRIDES: Record<string, string> = {
    leblanc: 'Leblanc',
    fiddlesticks: 'Fiddlesticks',
    monkeyking: 'Wukong',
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

function resolveChampionFileName(champ: ChampionIconInput): string | null {
    const source =
        champ.displayName ||
        champ.alias ||
        (champ.id !== undefined && champ.id !== null ? String(champ.id) : '');

    const slug = toChampionIconSlug(source);
    if (!slug) return null;

    return CHAMPION_FILE_OVERRIDES[slug.toLowerCase()] ?? slug;
}

export function getChampionIconSrc(champ: ChampionIconInput): string {
    if (champ.image?.startsWith('/assets/')) {
        return champ.image;
    }

    const fileName = resolveChampionFileName(champ);
    if (!fileName) {
        return champ.image || `${CHAMPION_ICON_BASE}/Aatrox.webp`;
    }

    return `${CHAMPION_ICON_BASE}/${encodeURIComponent(fileName)}.webp`;
}

export function getChampionSplashSrc(champ: ChampionIconInput): string {
    if (champ.image?.startsWith('/assets/')) {
        return champ.image;
    }

    const fileName = resolveChampionFileName(champ);
    if (!fileName) {
        return champ.image || `${CHAMPION_SPLASH_BASE}/Aatrox_0.webp`;
    }

    return `${CHAMPION_SPLASH_BASE}/${encodeURIComponent(fileName)}_0.webp`;
}