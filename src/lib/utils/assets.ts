// src/lib/utils/assets.ts
import { getEveFactionHref, getEveFactionIconSrc, getEveFactionMeta } from '$lib/types/eve';
import { getChampionHref, getChampionIconSrc } from '$lib/types/lol';

export type AssetGame = 'eve' | 'lol' | 'unknown';

export interface AssetLookup {
    name?: string | null;
    alias?: string | null;
    displayName?: string | null;
    image?: string | null;
    category?: string | null;
    namespace?: string | null;
}

function resolveLabel(asset: AssetLookup): string {
    return (
        asset.displayName?.trim() ||
        asset.alias?.trim() ||
        asset.name?.trim() ||
        ''
    );
}

export function resolveAssetGame(asset: AssetLookup): AssetGame {
    const scope = String(asset.category ?? asset.namespace ?? '').toLowerCase();

    // 1. Trust explicit category / namespace first
    if (scope.includes('eve') || scope.includes('faction')) return 'eve';
    if (scope.includes('lol') || scope.includes('champion')) return 'lol';

    // 2. Fallback to name matching only when category/namespace is absent
    const label = resolveLabel(asset);
    if (label && getEveFactionMeta(label)) return 'eve';
    if (label) return 'lol';

    return 'unknown';
}

export function isEveAsset(asset: AssetLookup): boolean {
    return resolveAssetGame(asset) === 'eve';
}

export function getAssetHref(asset: AssetLookup): string | null {
    const label = resolveLabel(asset);
    if (!label) return null;

    switch (resolveAssetGame(asset)) {
        case 'eve':
            return getEveFactionHref(label);
        case 'lol':
            return getChampionHref(asset);
        default:
            return null;
    }
}

export function getAssetIconPath(asset: AssetLookup): string {
    const label = resolveLabel(asset);

    switch (resolveAssetGame(asset)) {
        case 'eve':
            return getEveFactionIconSrc(label);
        case 'lol':
            return getChampionIconSrc(asset);
        default:
            return '';
    }
}