<!-- src/lib/components/lol/ChampionAvatar.svelte -->
<script lang="ts">
    import { getChampionIconSrc, type ChampionIconInput } from '$lib/utils/lolAssets';

    let {
        champion,
        alt,
        size = 32,
        surface = 'parchment',
        eager = false,
        fallbackSrc = '/assets/images/lol/champion-icons/Aatrox.webp',
        style = ''
    }: {
        champion: ChampionIconInput;
        alt: string;
        size?: number;
        surface?: 'parchment' | 'helm';
        eager?: boolean;
        fallbackSrc?: string;
        style?: string;
    } = $props();

    let primarySrc = $derived(getChampionIconSrc(champion));
    let currentSrc = $state('');
    let triedRemoteFallback = $state(false);

    $effect(() => {
        currentSrc = primarySrc;
        triedRemoteFallback = false;
    });

    function handleError() {
        if (
            !triedRemoteFallback &&
            champion.image?.startsWith('http') &&
            currentSrc !== champion.image
        ) {
            triedRemoteFallback = true;
            currentSrc = champion.image;
            return;
        }
        if (currentSrc !== fallbackSrc) {
            currentSrc = fallbackSrc;
        }
    }
</script>

<img
    src={currentSrc}
    {alt}
    width={size}
    height={size}
    loading={eager ? 'eager' : 'lazy'}
    onerror={handleError}
    class="champion-avatar surface-{surface}"
    style:--avatar-size="{size}px"
    {style}
/>

<style>
    .champion-avatar {
        display: block;
        width: var(--avatar-size);
        height: var(--avatar-size);
        flex: 0 0 var(--avatar-size);
        border-radius: 50%;
        object-fit: cover;
        box-sizing: border-box;
        background-color: #1e1b18;
    }

    .surface-parchment {
        border: 2px solid #5a3818;
        box-shadow: 0 2px 5px rgba(36, 18, 5, 0.45);
    }

    .surface-helm {
        border: 3px solid #b88f39;
        box-shadow:
            0 0 0 2px #241409,
            0 0 0 4px #6d4f19,
            0 4px 10px rgba(0, 0, 0, 0.75);
    }
</style>