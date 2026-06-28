<script lang="ts">
    import { onMount } from 'svelte';
    import { uiState } from '$lib/state/ui.svelte';

    type ArchChampion = {
        id: string;
        displayName: string;
        alias: string;
        image: string;
        payout: number;
        price: number; // Add this!
    };

    let { champions = [] }: { champions: ArchChampion[] } = $props();

    let total = $derived(Math.max(champions.length, 1));
    let radius = $derived(Math.max(450, (total * 90) / (2 * Math.PI)));
    
    // Simplified State
    let currentAngle = $state(0);
    let isHovered = $state(false); 
    
    let animationFrameId: number;
    let speed = $derived(-360 / (total * 4 * 60));

    // The infinite smooth rotation loop
    function loop() {
        if (!isHovered) {
            currentAngle += speed;
        }
        animationFrameId = requestAnimationFrame(loop);
    }

    onMount(() => {
        loop();
        return () => cancelAnimationFrame(animationFrameId);
    });
</script>

<div 
    class="side-wheel-container desktop-only"
    style="position: fixed; top: 0; left: 0; width: 450px; height: 100vh; overflow: hidden; z-index: 40; pointer-events: none;"
>
    <div 
        class="wheel-pivot" 
        style="position: absolute; top: 50%; left: calc(-{radius}px + 250px); width: 0; height: 0; transform: rotate({currentAngle}deg);"
        onmouseenter={() => isHovered = true}
        onmouseleave={() => isHovered = false}
    >
        {#each champions as champ, i}
            {@const angle = i * (360 / total)}
            <a 
                href="/champion/{encodeURIComponent(champ.alias)}" 
                class="wheel-item"
                style="position: absolute; left: -32px; top: -32px; transform: rotate({angle}deg) translateX({radius}px); pointer-events: auto; text-decoration: none;"
            >
                <img src={champ.image} alt={champ.displayName} class="wheel-avatar" />
                
<span 
                    class="wheel-payout" 
                    class:positive={uiState.displayMode === 'payout' && champ.payout > 0} 
                    class:negative={uiState.displayMode === 'payout' && champ.payout < 0}
                    class:is-price={uiState.displayMode === 'price'}
                >
                    {#if uiState.displayMode === 'payout'}
                        {champ.payout > 0 ? "+" : ""}{champ.payout}
                    {:else}
                        {champ.price} 
                    {/if}
                </span>
            </a>
        {/each}
    </div>
</div>

<style>
    .side-wheel-container {
        mask-image: linear-gradient(to bottom, transparent 5%, black 25%, black 75%, transparent 95%);
        -webkit-mask-image: linear-gradient(to bottom, transparent 5%, black 25%, black 75%, transparent 95%);
    }

    .wheel-pivot {
        will-change: transform; 
    }

    .wheel-item {
        position: absolute;
        width: 64px;
        height: 64px;
        color: inherit;
        transition: filter 0.2s ease, transform 0.2s ease;
        /* ✨ UPDATED: Standard pointer for links! */
        cursor: pointer;
    }

    .wheel-item:hover {
        filter: brightness(1.2) drop-shadow(0 0 15px rgba(212, 175, 55, 0.8));
        z-index: 10;
    }

    .wheel-avatar {
        width: 100%;
        height: 100%;
        border-radius: 12px; 
        border: 2px solid #5d4037;
        box-shadow: 0 4px 10px rgba(0,0,0,0.6);
        background-color: #1e1b18;
        transition: transform 0.2s ease, border-color 0.2s ease;
    }
    
    .wheel-item:hover .wheel-avatar {
        transform: scale(1.15);
        border-color: #d4af37;
    }

    .wheel-payout {
        position: absolute;
        right: 100%; 
        top: 50%;
        transform: translateY(-50%);
        margin-right: 12px; 
        font-size: 0.95rem;
        font-weight: 700;
        font-family: ui-monospace, SFMono-Regular, monospace;
        text-shadow: 1px 1px 3px rgba(0,0,0,0.8);
        background: rgba(10, 10, 15, 0.7);
        padding: 3px 8px;
        border-radius: 12px;
        border: 1px solid rgba(255,255,255,0.05);
        backdrop-filter: blur(4px);
        white-space: nowrap; 
    }

    .wheel-payout.positive { color: #4caf50; }
    .wheel-payout.negative { color: #f44336; }
    /* ✨ NEW: Make prices look like gold doubloons */
    .wheel-payout.is-price { color: #ffd700; border-color: rgba(212, 175, 55, 0.2); }

    @media (max-width: 1000px) {
        .desktop-only { display: none !important; }
    }
</style>