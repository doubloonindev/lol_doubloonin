<script lang="ts">
    import Doubloon from '$lib/components/pirate/Doubloon.svelte';
    import {
        formatCoinYield,
        formatForecastRemaining,
        formatPrice,
        type WarzoneHalfLayout
    } from './warzoneMath';

    let {
        layout,
        now
    }: {
        layout: WarzoneHalfLayout;
        now: number;
    } = $props();

    let empires = $derived([layout.top, layout.bottom]);
    let pirate = $derived(layout.pirate);
    let aspect = $derived(layout.side === 'left' ? 'xMinYMid meet' : 'xMaxYMid meet');
</script>

<div class="warzone-half">
    <svg viewBox="0 -140 800 1280" preserveAspectRatio={aspect} class="warzone-svg overflow-visible">
        <!-- LAYER 1: Territory Circles -->
        {#each empires as emp (emp.name)}
            <a href={emp.href} class="faction-link" aria-label={emp.ariaLabel}>
                <circle
                    cx={emp.cx}
                    cy={emp.cy}
                    r={emp.r}
                    fill="url(#{emp.fillId})"
                    stroke={emp.stroke}
                    stroke-width="8"
                    class="transition-all duration-1000 main-faction"
                />
            </a>
        {/each}

        <a href={pirate.href} class="faction-link" aria-label={pirate.ariaLabel}>
            <circle
                cx={pirate.cx}
                cy={pirate.cy}
                r={pirate.r}
                fill="url(#{pirate.fillId})"
                stroke={pirate.stroke}
                stroke-width="8"
                class="transition-all duration-1000 main-faction"
            />
        </a>

        <!-- LAYER 2: Labels rendered above all territories -->
        {#each empires as emp (emp.name)}
            <a href={emp.href} class="faction-link" aria-label={emp.ariaLabel}>
                <g transform="translate({emp.label.x}, {emp.label.y})" class="transition-all duration-1000">
                    <text
                        x="0"
                        y="0"
                        text-anchor="middle"
                        fill={emp.textFill}
                        dominant-baseline="auto"
                        class="map-text faction-name"
                    >
                        {emp.name}
                    </text>
                    <text
                        x="0"
                        y="34"
                        text-anchor="middle"
                        fill="#FAF3E0"
                        dominant-baseline="auto"
                        class="map-text faction-sub"
                    >
                        {emp.systems} {emp.systems === 1 ? 'System' : 'Systems'}
                    </text>
                    <foreignObject x="-180" y="46" width="360" height="84" class="coin-fo">
                        <div class="coin-row-inline" class:negative-coin={emp.dailyPayout < 0}>
                            <Doubloon
                                value={formatCoinYield(emp.dailyPayout)}
                                size="md"
                                surface="dark"
                                variant={emp.coinVariant}
                            />
                        </div>
                    </foreignObject>
                </g>
            </a>
        {/each}

        <a href={pirate.href} class="faction-link" aria-label={pirate.ariaLabel}>
            <g transform="translate({pirate.label.x}, {pirate.label.y})" class="transition-all duration-1000">
                <text
                    x="0"
                    y="-22"
                    text-anchor="middle"
                    fill={pirate.nameFill}
                    dominant-baseline="bottom"
                    class="map-text pirate-name"
                >
                    {pirate.name}
                </text>
                <text
                    x="0"
                    y="12"
                    text-anchor="middle"
                    fill={pirate.subFill}
                    dominant-baseline="top"
                    class="map-text pirate-sub"
                >
                    {pirate.status === 'PIRATE_VICTORY'
                        ? `Victory • ${pirate.corruption} Corrupted`
                        : pirate.status === 'FORECAST'
                          ? formatForecastRemaining(pirate.startedAt, now)
                          : `${pirate.corruption} Corrupted`}
                </text>
                <foreignObject x="-180" y="28" width="360" height="84" class="coin-fo">
                    <div class="coin-row-inline">
                        <Doubloon
                            value={formatPrice(pirate.stolen)}
                            size="md"
                            surface="dark"
                            variant={pirate.coinVariant}
                        />
                    </div>
                </foreignObject>
            </g>
        </a>
    </svg>
</div>

<style>
    .warzone-half {
        width: 100%;
        min-width: 0;
    }

    .warzone-svg {
        display: block;
        width: 100%;
        height: clamp(680px, 72vw, 1020px);
    }

    .main-faction {
        filter: url(#weathered-ink);
    }

    .map-text {
        paint-order: stroke fill;
        stroke: #120d09;
        stroke-width: 10px;
        stroke-linejoin: round;
        font-family: 'Pirata One', Georgia, serif;
        letter-spacing: 0.03em;
    }

    .faction-name {
        font-size: 68px;
    }

    .pirate-name {
        font-size: 50px;
    }

    .faction-link {
        cursor: pointer;
    }

    .faction-link:focus-visible {
        outline: none;
    }

    .faction-link:hover .main-faction,
    .faction-link:focus-visible .main-faction {
        filter: url(#weathered-ink) brightness(1.16);
    }

    .faction-link:hover .faction-name,
    .faction-link:hover .pirate-name,
    .faction-link:focus-visible .faction-name,
    .faction-link:focus-visible .pirate-name {
        filter: brightness(1.15) drop-shadow(0 0 12px rgba(255, 255, 255, 0.4));
    }

    .coin-fo {
        overflow: visible;
        pointer-events: none;
    }

    .coin-row-inline {
        width: 100%;
        height: 100%;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 10px;
    }

    .negative-coin :global(.emblem) {
        color: #7a120d;
    }

    .faction-sub {
        font-family: 'Cinzel', Georgia, serif;
        font-weight: 700;
        font-size: 24px;
        text-transform: uppercase;
        letter-spacing: 0.08em;
        stroke-width: 7px;
    }

    .pirate-sub {
        font-family: 'Cinzel', Georgia, serif;
        font-weight: 700;
        font-size: 21px;
        text-transform: uppercase;
        letter-spacing: 0.08em;
        stroke-width: 7px;
    }
</style>