<script lang="ts">
    import { onMount } from 'svelte';
    import { uiState } from '$lib/state/ui.svelte';
    import Doubloon from '$lib/components/pirate/Doubloon.svelte';
    import ChampionAvatar from '$lib/components/lol/ChampionAvatar.svelte';

    type ArchChampion = {
        id: string;
        displayName: string;
        alias: string;
        image: string;
        payout: number;
        price: number;
    };

    let {
        champions = [],
        side = 'left',
        pivotTop = '50%',
        inset = '155px',
        radius = 520
    }: {
        champions: ArchChampion[];
        side?: 'left' | 'right';
        pivotTop?: string;
        inset?: string;
        radius?: number;
    } = $props();

    const woodGradId = $derived(`helm-handle-wood-${side}`);
    const brassGradId = $derived(`helm-brass-${side}`);

   // Rim geometry constants (kept in sync with CSS)
    const RIM_HALF = 25;        // Half of the 50px oak rim thickness
    const INNER_OFFSET = 82;    // Centers the inner oak ring under the larger coins
    const INNER_HALF = 36;      // Half of the 72px inner oak ring thickness
    const SLOT_SPACING = 88;    // Arc length per 64px medallion (24px breathing room)

    let total = $derived(champions.length);
    let slotCount = $derived(Math.max(12, Math.round((2 * Math.PI * radius) / SLOT_SPACING)));
    let slotAngle = $derived(360 / slotCount);
    let handleCount = $derived(Math.max(6, Math.round(slotCount / 3)));

    // How many slots to render on each side of the arch's center (covers ±110°, well past the visible edge)
    let halfVisible = $derived(Math.ceil(110 / slotAngle));

    let currentAngle = $state(0);
    let hoveredKey = $state<number | null>(null);
    let focusedKey = $state<number | null>(null);
    let isPaused = $derived(hoveredKey !== null || focusedKey !== null);

    let animationFrameId: number;
    let lastTime = 0;

    // Constant linear rim speed regardless of how many champions are in the list
    let degPerSecond = $derived((side === 'left' ? -360 : 360) / (slotCount * 4));

    // Virtualized track: only the champions currently on the visible half-arch are mounted
    let visibleItems = $derived.by(() => {
        if (total === 0) return [];

        const progress = -currentAngle / slotAngle;
        const centerIndex = Math.floor(progress);
        const items: { virtualIndex: number; angle: number; champ: ArchChampion }[] = [];

        for (let k = -halfVisible; k <= halfVisible; k++) {
            const virtualIndex = centerIndex + k;
            const angle = virtualIndex * slotAngle;
            const champIndex = ((virtualIndex % total) + total) % total;
            items.push({
                virtualIndex,
                angle,
                champ: champions[champIndex]
            });
        }

        return items;
    });

    function loop(now: number) {
        if (lastTime !== 0 && !isPaused) {
            const dt = Math.min((now - lastTime) / 1000, 0.1);
            currentAngle += degPerSecond * dt;
        }
        lastTime = now;
        animationFrameId = requestAnimationFrame(loop);
    }

    function clearInteractionState() {
        hoveredKey = null;
        focusedKey = null;
    }

    function handleVisibilityChange() {
        if (document.hidden) clearInteractionState();
        lastTime = 0;
    }

    onMount(() => {
        window.addEventListener('blur', clearInteractionState);
        document.addEventListener('visibilitychange', handleVisibilityChange);
        animationFrameId = requestAnimationFrame(loop);

        return () => {
            cancelAnimationFrame(animationFrameId);
            window.removeEventListener('blur', clearInteractionState);
            document.removeEventListener('visibilitychange', handleVisibilityChange);
        };
    });
</script>

<!-- Shared SVG gradients for turned handles (keep width/height 0, not display: none) -->
<svg width="0" height="0" class="svg-defs" aria-hidden="true">
    <defs>
        <linearGradient id={woodGradId} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="#221208" />
            <stop offset="24%" stop-color="#5d381e" />
            <stop offset="44%" stop-color="#8d5b34" />
            <stop offset="68%" stop-color="#4e2e17" />
            <stop offset="100%" stop-color="#1b0e06" />
        </linearGradient>

        <linearGradient id={brassGradId} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="#422c0d" />
            <stop offset="30%" stop-color="#c9a046" />
            <stop offset="50%" stop-color="#f2d382" />
            <stop offset="76%" stop-color="#997023" />
            <stop offset="100%" stop-color="#352208" />
        </linearGradient>
    </defs>
</svg>

<div
    class="side-wheel-container side-{side} desktop-only"
    style:--radius="{radius}px"
    style:--inset={inset}
>
    <!-- Rotating ship's helm + locked champion medallions -->
    <div
        class="wheel-pivot"
        style:top={pivotTop}
        style:transform="rotate({currentAngle}deg)"
    >
        <div class="helm-structure" aria-hidden="true">
            {#each Array.from({ length: handleCount }) as _, j}
                {@const angle = j * (360 / handleCount)}
                <div
                    class="helm-spoke"
                    style:width="{radius - RIM_HALF + 3}px"
                    style:transform="rotate({angle}deg)"
                ></div>

                <svg
                    class="helm-handle"
                    width="140"
                    height="44"
                    viewBox="0 0 140 44"
                    style:transform="rotate({angle}deg) translateX({radius + RIM_HALF - 3}px)"
                >
                    <rect
                        x="0"
                        y="7"
                        width="14"
                        height="30"
                        rx="2.5"
                        fill="url(#{brassGradId})"
                        stroke="#1f1107"
                        stroke-width="1.4"
                    />
                    <path
                        d="M 13 13
                           C 24 13, 30 5, 49 5
                           C 68 5, 72 13, 78 13
                           C 80 8.5, 84 8.5, 86 13
                           L 94 14.5
                           C 100 4, 118 3.5, 128 9.5
                           C 133.5 13, 136 17.5, 136 22
                           C 136 26.5, 133.5 31, 128 34.5
                           C 118 40.5, 100 40, 94 29.5
                           L 86 31
                           C 84 35.5, 80 35.5, 78 31
                           C 72 31, 68 39, 49 39
                           C 30 39, 24 31, 13 31 Z"
                        fill="url(#{woodGradId})"
                        stroke="#1a0e06"
                        stroke-width="1.5"
                        stroke-linejoin="round"
                    />
                    <rect
                        x="88"
                        y="13.5"
                        width="5.5"
                        height="17"
                        rx="1.2"
                        fill="url(#{brassGradId})"
                        stroke="#1f1107"
                        stroke-width="1"
                    />
                    <path
                        d="M 25 11.5 Q 49 7.5 69 11.5"
                        fill="none"
                        stroke="rgba(255, 224, 175, 0.34)"
                        stroke-width="1.8"
                        stroke-linecap="round"
                    />
                    <path
                        d="M 101 11.5 Q 115 7 127 12.5"
                        fill="none"
                        stroke="rgba(255, 224, 175, 0.34)"
                        stroke-width="1.8"
                        stroke-linecap="round"
                    />
                </svg>
            {/each}

            <div
                class="helm-inner-ring"
                style:width="{(radius - INNER_OFFSET + INNER_HALF) * 2}px"
                style:height="{(radius - INNER_OFFSET + INNER_HALF) * 2}px"
                style:left="-{radius - INNER_OFFSET + INNER_HALF}px"
                style:top="-{radius - INNER_OFFSET + INNER_HALF}px"
            ></div>

            <div
                class="helm-rim"
                style:width="{(radius + RIM_HALF) * 2}px"
                style:height="{(radius + RIM_HALF) * 2}px"
                style:left="-{radius + RIM_HALF}px"
                style:top="-{radius + RIM_HALF}px"
            ></div>

            <div class="helm-hub"></div>
        </div>

        <!-- Virtualized champion medallions locked to the same rotating pivot -->
        {#each visibleItems as item (item.virtualIndex)}
            <a
                href="/lol/{encodeURIComponent(item.champ.alias)}"
                class="wheel-item"
                style:transform="rotate({item.angle}deg) translateX({side === 'left' ? radius : -radius}px)"
                onpointerenter={() => (hoveredKey = item.virtualIndex)}
                onpointerleave={() => {
                    if (hoveredKey === item.virtualIndex) hoveredKey = null;
                }}
                onfocus={() => (focusedKey = item.virtualIndex)}
                onblur={() => {
                    if (focusedKey === item.virtualIndex) focusedKey = null;
                }}
            >
                <ChampionAvatar
                    champion={item.champ}
                    alt={item.champ.displayName}
                    size={64}
                    surface="helm"
                />

                <Doubloon size="sm" surface="dark" class="wheel-coin">
                    <span
                        class="coin-val"
                        class:positive={uiState.displayMode === 'payout' && item.champ.payout > 0}
                        class:negative={uiState.displayMode === 'payout' && item.champ.payout < 0}
                    >
                        {#if uiState.displayMode === 'payout'}
                            {item.champ.payout > 0 ? '+' : ''}{item.champ.payout}
                        {:else}
                            {item.champ.price}
                        {/if}
                    </span>
                </Doubloon>
            </a>
        {/each}
    </div>
</div>

<style>
    .svg-defs {
        position: absolute;
        pointer-events: none;
    }

    .side-wheel-container {
        position: absolute;
        top: 0;
        bottom: 0;
        width: calc(var(--inset) + 185px);
        overflow-x: clip;
        overflow-y: visible;
        z-index: 10;
        pointer-events: none;
    }

    .side-left {
        left: 0;
    }

    .side-right {
        right: 0;
    }

    .wheel-pivot {
        position: absolute;
        top: 50%;
        width: 0;
        height: 0;
        will-change: transform;
    }

    .side-left .wheel-pivot {
        left: calc(var(--radius) * -1 + var(--inset));
    }

    .side-right .wheel-pivot {
        right: calc(var(--radius) * -1 + var(--inset));
    }

    .side-right .wheel-item :global(.wheel-coin) {
        left: 100%;
        right: auto;
        margin-left: 14px;
        margin-right: 0;
    }

    .wheel-item :global(.wheel-coin) {
        position: absolute;
        right: 100%;
        top: 50%;
        transform: translateY(-50%);
        margin-right: 12px;
        pointer-events: none;
    }

    .side-right .wheel-item :global(.wheel-coin) {
        left: 100%;
        right: auto;
        margin-left: 12px;
        margin-right: 0;
    }

    /* Larger, easier-to-read coin resting flush on the oak ring */
    .wheel-item :global(.wheel-coin .doubloon) {
        --coin-min-w: 72px;
        --coin-h: 48px;
        --coin-pad-x: 0.95rem;
        --coin-font: 1.45rem;
        --rim-inset: 4px;
        filter: drop-shadow(0 2px 2px rgba(0, 0, 0, 0.85));
    }

    /* --- Ship's Helm Structure --- */
    .helm-structure {
        position: absolute;
        left: 0;
        top: 0;
        z-index: 1;
        pointer-events: none;
    }

    .helm-rim {
        position: absolute;
        box-sizing: border-box;
        border-radius: 50%;
        border: 50px solid #4a2d18;
        z-index: 2;
        box-shadow:
            inset 0 0 0 2px #1c0f06,
            inset 0 0 0 6px #a88032,
            inset 0 0 0 8px #1c0f06,
            inset 0 0 18px 8px rgba(0, 0, 0, 0.55),
            0 0 0 2px #1c0f06,
            0 0 0 6px #a88032,
            0 0 0 8px #1c0f06,
            0 0 18px 6px rgba(0, 0, 0, 0.65);
    }

    .helm-rim::before {
        content: "";
        position: absolute;
        inset: -50px;
        border-radius: 50%;
        background: radial-gradient(
            circle closest-side,
            transparent calc(100% - 50px),
            rgba(18, 9, 4, 0.72) calc(100% - 50px),
            rgba(38, 20, 9, 0.35) calc(100% - 41px),
            rgba(255, 214, 156, 0.16) calc(100% - 31px),
            rgba(255, 222, 172, 0.24) calc(100% - 25px),
            rgba(22, 11, 5, 0.22) calc(100% - 14px),
            rgba(16, 8, 3, 0.78) 100%,
            transparent 100%
        );
    }

    .helm-inner-ring {
        position: absolute;
        box-sizing: border-box;
        border-radius: 50%;
        border: 72px solid #3f2614;
        z-index: 2;
        box-shadow:
            inset 0 0 0 2px #190d05,
            inset 0 0 0 5px #8e6b29,
            inset 0 0 0 7px #190d05,
            inset 0 0 16px 6px rgba(0, 0, 0, 0.6),
            0 0 0 2px #190d05,
            0 0 0 5px #8e6b29,
            0 0 0 7px #190d05,
            0 0 12px 4px rgba(0, 0, 0, 0.6);
    }

    .helm-spoke {
        position: absolute;
        left: 0;
        top: -11px;
        height: 22px;
        transform-origin: 0 50%;
        z-index: 1;
        background: linear-gradient(
            to bottom,
            #1e1007 0%,
            #5a371e 25%,
            #885832 45%,
            #4b2d17 75%,
            #1a0d05 100%
        );
        box-shadow: 0 2px 6px rgba(0, 0, 0, 0.65);
    }

    .helm-spoke::after {
        content: "";
        position: absolute;
        right: 2px;
        top: -5px;
        width: 16px;
        height: 32px;
        border-radius: 2.5px;
        border: 1px solid #1d1007;
        box-sizing: border-box;
        background:
            radial-gradient(circle at 50% 24%, #2b1a07 1.6px, #f2d388 2.3px, transparent 3px),
            radial-gradient(circle at 50% 76%, #2b1a07 1.6px, #f2d388 2.3px, transparent 3px),
            linear-gradient(to bottom, #422c0d 0%, #c9a046 32%, #f0cf7d 50%, #997023 76%, #352208 100%);
    }

    .helm-spoke::before {
        content: "";
        position: absolute;
        right: 92px;
        top: -4px;
        width: 12px;
        height: 30px;
        border-radius: 2px;
        border: 1px solid #1d1007;
        box-sizing: border-box;
        background: linear-gradient(to bottom, #3b270b 0%, #be943d 34%, #ebd082 50%, #8c661e 76%, #2e1d07 100%);
    }

    .helm-handle {
        position: absolute;
        left: 0;
        top: -22px;
        transform-origin: 0 50%;
        z-index: 3;
        filter: drop-shadow(0 4px 5px rgba(0, 0, 0, 0.72));
    }

    .helm-hub {
        position: absolute;
        left: -70px;
        top: -70px;
        width: 140px;
        height: 140px;
        border-radius: 50%;
        z-index: 3;
        background: radial-gradient(circle, #f0cf7d 0%, #9e7529 24%, #261509 26%, #59351c 62%, #241308 100%);
        border: 6px solid #a88032;
        box-sizing: border-box;
        box-shadow: 0 0 0 3px #1c0f06, 0 0 24px rgba(0, 0, 0, 0.8);
    }

    /* --- Interactive Champion Medallions --- */
    .wheel-item {
        position: absolute;
        left: -32px;
        top: -32px;
        width: 64px;
        height: 64px;
        color: inherit;
        z-index: 5;
        pointer-events: auto;
        text-decoration: none;
        transition: filter 0.2s ease;
        cursor: pointer;
    }

    .wheel-item:hover {
        filter: brightness(1.18) drop-shadow(0 0 14px rgba(240, 207, 115, 0.75));
        z-index: 15;
    }

    

    .coin-val {
        white-space: nowrap;
        color: #26160a;
    }

    .coin-val.positive {
        color: #10471d;
    }

    .coin-val.negative {
        color: #6e1111;
    }

    @media (max-width: 1280px) {
        .desktop-only {
            display: none !important;
        }
    }
</style>