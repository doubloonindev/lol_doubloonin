<script lang="ts">
    import { onMount } from 'svelte';
    import { uiState } from '$lib/state/ui.svelte';
    import Doubloon from '$lib/components/pirate/Doubloon.svelte';

    type ArchChampion = {
        id: string;
        displayName: string;
        alias: string;
        image: string;
        payout: number;
        price: number;
    };

    let { champions = [] }: { champions: ArchChampion[] } = $props();

    let total = $derived(Math.max(champions.length, 1));
    let radius = $derived(Math.max(450, (total * 90) / (2 * Math.PI)));

    // Decoupled handle count so spokes & handles stay uniformly spaced all 360° with no seam
    let handleCount = $derived(Math.max(1, Math.round(total / 3)));

    // Rim geometry constants (kept in sync with CSS)
    const RIM_HALF = 25;       // Half of the 50px oak rim thickness
    const INNER_OFFSET = 126;  // Distance of inner support ring inside main rim

    // Simplified State
    let currentAngle = $state(0);
    let isHovered = $state(false);
    let isFocused = $state(false);
    let isPaused = $derived(isHovered || isFocused);

    let animationFrameId: number;
    let speed = $derived(-360 / (total * 4 * 60));

    function loop() {
        if (!isPaused) {
            currentAngle += speed;
        }
        animationFrameId = requestAnimationFrame(loop);
    }

    onMount(() => {
        loop();
        return () => cancelAnimationFrame(animationFrameId);
    });
</script>

<!-- Shared SVG gradients for turned handles (keep width/height 0, not display: none) -->
<svg width="0" height="0" style="position: absolute; pointer-events: none;" aria-hidden="true">
    <defs>
        <linearGradient id="helm-handle-wood" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="#221208" />
            <stop offset="24%" stop-color="#5d381e" />
            <stop offset="44%" stop-color="#8d5b34" />
            <stop offset="68%" stop-color="#4e2e17" />
            <stop offset="100%" stop-color="#1b0e06" />
        </linearGradient>

        <linearGradient id="helm-brass" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="#422c0d" />
            <stop offset="30%" stop-color="#c9a046" />
            <stop offset="50%" stop-color="#f2d382" />
            <stop offset="76%" stop-color="#997023" />
            <stop offset="100%" stop-color="#352208" />
        </linearGradient>
    </defs>
</svg>

<div
    class="side-wheel-container desktop-only"
    style="position: fixed; top: 0; left: 0; width: 340px; height: 100vh; overflow: hidden; z-index: 40; pointer-events: none;"
>
    <div
        class="wheel-pivot"
        style="position: absolute; top: 50%; left: calc(-{radius}px + 155px); width: 0; height: 0; transform: rotate({currentAngle}deg);"
    >
        <!-- Decorative ship's helm layer (non-interactive) -->
        <div class="helm-structure" aria-hidden="true">
            <!-- 1. Uniformly spaced oak spokes & lathe-turned outward handles -->
            {#each Array.from({ length: handleCount }) as _, j}
                {@const angle = j * (360 / handleCount)}
                <div
                    class="helm-spoke"
                    style="width: {radius - RIM_HALF + 3}px; transform: rotate({angle}deg);"
                ></div>

                <svg
                    class="helm-handle"
                    width="140"
                    height="44"
                    viewBox="0 0 140 44"
                    style="transform: rotate({angle}deg) translateX({radius + RIM_HALF - 3}px);"
                >
                    <!-- Larger brass ferrule collar exiting the rim -->
                    <rect
                        x="0"
                        y="7"
                        width="14"
                        height="30"
                        rx="2.5"
                        fill="url(#helm-brass)"
                        stroke="#1f1107"
                        stroke-width="1.4"
                    />
                    <!-- Larger lathe-turned oak grip and pommel knob -->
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
                        fill="url(#helm-handle-wood)"
                        stroke="#1a0e06"
                        stroke-width="1.5"
                        stroke-linejoin="round"
                    />
                    <!-- Carved brass waist band -->
                    <rect
                        x="88"
                        y="13.5"
                        width="5.5"
                        height="17"
                        rx="1.2"
                        fill="url(#helm-brass)"
                        stroke="#1f1107"
                        stroke-width="1"
                    />
                    <!-- Subtle sheen on top of grip & knob -->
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

            <!-- 2. Inner concentric support ring (sits behind the doubloon badges) -->
            <div
                class="helm-inner-ring"
                style="
                    width: {(radius - INNER_OFFSET + 8) * 2}px;
                    height: {(radius - INNER_OFFSET + 8) * 2}px;
                    left: -{radius - INNER_OFFSET + 8}px;
                    top: -{radius - INNER_OFFSET + 8}px;
                "
            ></div>

            <!-- 3. Primary thick oak rim with brass hoops -->
            <div
                class="helm-rim"
                style="
                    width: {(radius + RIM_HALF) * 2}px;
                    height: {(radius + RIM_HALF) * 2}px;
                    left: -{radius + RIM_HALF}px;
                    top: -{radius + RIM_HALF}px;
                "
            ></div>

            <!-- 4. Central brass-capped hub (off-screen on large radii) -->
            <div class="helm-hub"></div>
        </div>

        <!-- Interactive champion medallions mounted onto the rim -->
        {#each champions as champ, i}
            {@const angle = i * (360 / total)}
            <a
                href="/lol/champion/{encodeURIComponent(champ.alias)}"
                class="wheel-item"
                style="position: absolute; left: -32px; top: -32px; transform: rotate({angle}deg) translateX({radius}px); pointer-events: auto; text-decoration: none;"
                onmouseenter={() => (isHovered = true)}
                onmouseleave={() => (isHovered = false)}
                onfocus={() => (isFocused = true)}
                onblur={() => (isFocused = false)}
            >
                <img src={champ.image} alt={champ.displayName} class="wheel-avatar" />

                <Doubloon size="sm" surface="dark" class="wheel-coin">
                    <span
                        class="coin-val"
                        class:positive={uiState.displayMode === 'payout' && champ.payout > 0}
                        class:negative={uiState.displayMode === 'payout' && champ.payout < 0}
                    >
                        {#if uiState.displayMode === 'payout'}
                            {champ.payout > 0 ? '+' : ''}{champ.payout}
                        {:else}
                            {champ.price}
                        {/if}
                    </span>
                </Doubloon>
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

    /* --- Ship's Helm Structure --- */
    .helm-structure {
        position: absolute;
        left: 0;
        top: 0;
        z-index: 1;
        pointer-events: none;
    }

    /* Main Thick Oak Rim */
    .helm-rim {
        position: absolute;
        box-sizing: border-box;
        border-radius: 50%;
        border: 50px solid #4a2d18;
        z-index: 2;

        /* Inner & outer raised brass hoops with dark bevel outlines */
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

    /* Rounded timber highlight running around the 50px border face */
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

    /* Secondary Inner Oak Ring */
    .helm-inner-ring {
        position: absolute;
        box-sizing: border-box;
        border-radius: 50%;
        border: 16px solid #3f2614;
        z-index: 2;
        box-shadow:
            inset 0 0 0 1.5px #190d05,
            inset 0 0 0 3.5px #8e6b29,
            0 0 0 1.5px #190d05,
            0 0 0 3.5px #8e6b29,
            0 0 10px 2px rgba(0, 0, 0, 0.55);
    }

    /* Heavier Turned Wooden Spokes */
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

    /* Brass Collar & Rivets Where Spoke Meets the Outer Rim */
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

    /* Brass Collar Where Spoke Exits the Inner Support Ring */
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

    /* Outward Lathe-Turned Handle (centered at y = 22) */
    .helm-handle {
        position: absolute;
        left: 0;
        top: -22px;
        transform-origin: 0 50%;
        z-index: 3;
        filter: drop-shadow(0 4px 5px rgba(0, 0, 0, 0.72));
    }

    /* Central Hub */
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
        width: 64px;
        height: 64px;
        color: inherit;
        z-index: 5;
        transition: filter 0.2s ease, transform 0.2s ease;
        cursor: pointer;
    }

    .wheel-item:hover {
        filter: brightness(1.18) drop-shadow(0 0 14px rgba(240, 207, 115, 0.75));
        z-index: 15;
    }

    /* Circular Brass Porthole Frame */
    .wheel-avatar {
        width: 100%;
        height: 100%;
        object-fit: cover;
        border-radius: 50%;
        border: 3px solid #b88f39;
        box-sizing: border-box;
        background-color: #1e1b18;
        box-shadow:
            0 0 0 2px #241409,
            0 0 0 4px #6d4f19,
            0 4px 10px rgba(0, 0, 0, 0.75);
        transition: transform 0.2s ease, border-color 0.2s ease;
    }

    .wheel-item:hover .wheel-avatar {
        transform: scale(1.14);
        border-color: #f0cf73;
    }

    /* Gold Doubloon Seated Along the Spoke */
    .wheel-item :global(.wheel-coin) {
        position: absolute;
        right: 100%;
        top: 50%;
        transform: translateY(-50%);
        margin-right: 12px;
        pointer-events: none;
    }

    .wheel-item :global(.wheel-coin .doubloon.size-sm) {
        --coin-min-w: 50px;
        --coin-h: 32px;
        --coin-pad-x: 0.5rem;
        --coin-font: 1.15rem;
        --depth-x: -3px;
        --depth-y: 2px;
        /* Single lighter shadow keeps 60fps smooth across ~173 rotating coins */
        filter: drop-shadow(-2px 3px 3px rgba(0, 0, 0, 0.72));
    }

    /* Spin the coin when hovering the champion medallion */
    .wheel-item:hover :global(.wheel-coin .doubloon) {
        transform: rotate(-6deg);
    }

    .wheel-item:hover :global(.wheel-coin .doubloon::before) {
        transform: rotate(6deg) translate(var(--depth-x), var(--depth-y)) rotate(-6deg);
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

    @media (max-width: 1000px) {
        .desktop-only { display: none !important; }
    }
</style>