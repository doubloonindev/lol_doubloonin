<script lang="ts">
    import WarzoneHalf from './WarzoneHalf.svelte';
    import {
        buildWarzoneLayouts,
        type CampaignEscrow,
        type FactionPayout,
        type SystemNode
    } from './warzoneMath';

    let {
        systems = [],
        escrows = [],
        payouts = []
    }: {
        systems: SystemNode[];
        escrows?: CampaignEscrow[];
        payouts?: FactionPayout[];
    } = $props();

    let now = $state(Date.now());

    $effect(() => {
        const interval = setInterval(() => {
            now = Date.now();
        }, 30_000);
        return () => clearInterval(interval);
    });

    let layouts = $derived(buildWarzoneLayouts(systems, escrows, payouts));
</script>

<section class="warzone-bleed py-12 relative bg-[#0A1118]">
    <svg class="absolute w-0 h-0" aria-hidden="true">
        <defs>
            <filter id="weathered-ink" x="-20%" y="-20%" width="140%" height="140%">
                <feTurbulence type="fractalNoise" baseFrequency="0.02" numOctaves="3" result="noise" />
                <feDisplacementMap
                    in="SourceGraphic"
                    in2="noise"
                    scale="150"
                    xChannelSelector="R"
                    yChannelSelector="G"
                />
            </filter>

            <radialGradient id="territory-gallente" cx="40%" cy="50%" r="65%">
                <stop offset="0%" stop-color="#297A6D" />
                <stop offset="70%" stop-color="#1E5E53" />
                <stop offset="100%" stop-color="#14423A" />
            </radialGradient>

            <radialGradient id="territory-caldari" cx="40%" cy="50%" r="65%">
                <stop offset="0%" stop-color="#2A629C" />
                <stop offset="70%" stop-color="#1D4773" />
                <stop offset="100%" stop-color="#133152" />
            </radialGradient>

            <radialGradient id="territory-minmatar" cx="60%" cy="50%" r="65%">
                <stop offset="0%" stop-color="#99322C" />
                <stop offset="70%" stop-color="#75231E" />
                <stop offset="100%" stop-color="#521613" />
            </radialGradient>

            <radialGradient id="territory-amarr" cx="60%" cy="50%" r="65%">
                <stop offset="0%" stop-color="#BD862A" />
                <stop offset="70%" stop-color="#94661C" />
                <stop offset="100%" stop-color="#6B4811" />
            </radialGradient>

            <radialGradient id="territory-guristas" cx="50%" cy="50%" r="65%">
                <stop offset="0%" stop-color="#785E33" />
                <stop offset="75%" stop-color="#594524" />
                <stop offset="100%" stop-color="#3D2F17" />
            </radialGradient>

            <radialGradient id="territory-angel" cx="50%" cy="50%" r="65%">
                <stop offset="0%" stop-color="#566070" />
                <stop offset="75%" stop-color="#3D4452" />
                <stop offset="100%" stop-color="#282D36" />
            </radialGradient>
        </defs>
    </svg>

    <div class="max-w-7xl mx-auto px-6 relative z-10 mb-8 text-center">
        <h2
            class="pirate-heading text-4xl sm:text-6xl text-[#e0cfa1] mb-4 tracking-wide drop-shadow-[0_4px_6px_rgba(0,0,0,0.8)]"
        >
            Live Warzone Control
        </h2>
        <p class="text-[#b39e72] max-w-2xl mx-auto text-lg font-serif">
            Territory size reflects warzone control share, displaying live daily Doubloon yield
            per share. Pirate insurgencies anchor to their primary victim and slide toward
            secondary targets.
        </p>
    </div>

    <div class="warzone-split">
        <WarzoneHalf layout={layouts.left} {now} />
        <WarzoneHalf layout={layouts.right} {now} />
    </div>
</section>

<style>
    :global(html) {
        scroll-behavior: smooth;
    }

    .pirate-heading {
        font-family: 'Pirata One', Georgia, serif;
    }

    .warzone-bleed {
        width: 100vw;
        margin-left: calc(50% - 50vw);
        margin-right: calc(50% - 50vw);
        overflow-x: clip;
    }

    .warzone-split {
        display: grid;
        grid-template-columns: 1fr 1fr;
        width: 100%;
        position: relative;
        z-index: 10;
    }
</style>