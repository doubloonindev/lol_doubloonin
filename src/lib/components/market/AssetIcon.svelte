<script lang="ts">
    import { getAssetIconPath, isEveAsset } from "$lib/utils/assets";

let {
    name,
    alias,
    displayName,
    image,
    category,
    namespace,
    size = 44,
    alt,
    class: className = ""
}: {
    name?: string | null;
    alias?: string | null;
    displayName?: string | null;
    image?: string | null;
    category?: string | null;
    namespace?: string | null;
    size?: number;
    alt?: string;
    class?: string;
} = $props();

let lookup = $derived({ name, alias, displayName, image, category, namespace });
let src = $derived(getAssetIconPath(lookup));
let eve = $derived(isEveAsset(lookup));
let label = $derived(String(alt ?? displayName ?? alias ?? name ?? "Asset").trim());

    let failedSrc = $state<string | null>(null);
    let hasError = $derived(failedSrc === src);

    let initials = $derived(
        label
            .split(/\s+/)
            .slice(0, 2)
            .map((part) => part[0]?.toUpperCase() ?? "")
            .join("") || "?"
    );
</script>

{#if hasError}
    <span
        class="asset-icon fallback {className}"
        style:--icon-size="{size}px"
        role="img"
        aria-label={label}
    >
        {initials}
    </span>
{:else}
    <img
        {src}
        alt={label}
        class="asset-icon {className}"
        class:eve-avatar={eve}
        style:--icon-size="{size}px"
        loading="lazy"
        onerror={() => (failedSrc = src)}
    />
{/if}

<style>
    .asset-icon {
        width: var(--icon-size, 44px);
        height: var(--icon-size, 44px);
        min-width: var(--icon-size, 44px);
        max-width: var(--icon-size, 44px);
        min-height: var(--icon-size, 44px);
        max-height: var(--icon-size, 44px);
        border-radius: 50%;
        border: 2px solid rgba(212, 175, 55, 0.65);
        box-shadow: 0 2px 6px rgba(0, 0, 0, 0.55);
        object-fit: cover;
        flex-shrink: 0;
        display: block;
        box-sizing: border-box;
    }

    .asset-icon.eve-avatar {
        object-fit: contain;
        background: rgba(12, 16, 24, 0.95);
        padding: 4px;
    }

    .asset-icon.fallback {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        background: rgba(24, 15, 9, 0.95);
        color: #f5cf76;
        font-family: "Cinzel", Georgia, serif;
        font-weight: 700;
        font-size: calc(var(--icon-size, 44px) * 0.36);
        user-select: none;
    }
</style>