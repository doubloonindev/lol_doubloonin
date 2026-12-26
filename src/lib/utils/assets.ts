// src/lib/utils/assets.ts
import { getEveFactionHref, getEveFactionIconSrc, getEveFactionMeta } from '$lib/types/eve';
import { getChampionHref, getChampionIconSrc } from '$lib/types/lol';

export interface AssetLookup {
    name?: string | null;
    alias?: string | null;
    displayName?: string | null;
    image?: string | null;
    category?: string | null;
    namespace?: string | null;
}

function resolveLabel(asset: AssetLookup): string {
    return String(asset.displayName ?? asset.alias ?? asset.name ?? '').trim();
}

export function isEveAsset(asset: AssetLookup): boolean {
    const scope = String(asset.category ?? asset.namespace ?? '').toLowerCase();
    const label = resolveLabel(asset);
    return (
        scope.includes('eve') ||
        scope.includes('faction') ||
        Boolean(label && getEveFactionMeta(label))
    );
}

export function getAssetHref(asset: AssetLookup): string | null {
    const label = resolveLabel(asset);
    if (!label) return null;

    if (isEveAsset(asset)) {
        return getEveFactionHref(label);
    }

    return getChampionHref(asset);
}

export function getAssetIconPath(asset: AssetLookup): string {
    const label = resolveLabel(asset);

    if (isEveAsset(asset)) {
        return getEveFactionIconSrc(label);
    }

    return getChampionIconSrc(asset);
}