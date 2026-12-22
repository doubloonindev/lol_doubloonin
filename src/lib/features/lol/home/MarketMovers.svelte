<script lang="ts">
    import { uiState } from '$lib/state/ui.svelte';
    import Parchment from '$lib/components/pirate/Parchment.svelte';
    import Doubloon from '$lib/components/pirate/Doubloon.svelte';
    import ChampionAvatar from '$lib/components/lol/ChampionAvatar.svelte';

    type Mover = {
        champion_id: number;
        champion_name: string;
        champion_alias: string;
        current_payout: number;
        historical_payout: number;
        payout_delta: number;
        image: string;
        price: number;
    };

    type MoverSet = {
        topGainers: Mover[];
        biggestLosers: Mover[];
    };

    type Timeframe = '1D' | '1W' | '1M';

    let {
        movers1D,
        movers7D,
        movers30D
    }: {
        movers1D: MoverSet;
        movers7D: MoverSet;
        movers30D: MoverSet;
    } = $props();

    const timeframes: Timeframe[] = ['1D', '1W', '1M'];
    let activeFilter = $state<Timeframe>('1D');

    let currentMovers = $derived(
        activeFilter === '1D' ? movers1D :
        activeFilter === '1W' ? movers7D :
        movers30D
    );

    let topGainers = $derived(currentMovers.topGainers);
    let biggestLosers = $derived(currentMovers.biggestLosers);
</script>

{#snippet moverRow(mover: Mover, direction: 'up' | 'down')}
    <a href="/lol/champion/{encodeURIComponent(mover.champion_alias)}" class="mover-row">
        <Doubloon size="sm" surface="parchment" class="mover-coin">
            <span
                class="coin-val"
                class:positive={uiState.displayMode === 'payout' && mover.current_payout > 0}
                class:negative={uiState.displayMode === 'payout' && mover.current_payout < 0}
            >
                {#if uiState.displayMode === 'payout'}
                    {mover.current_payout > 0 ? '+' : ''}{mover.current_payout}
                {:else}
                    {mover.price}
                {/if}
            </span>
        </Doubloon>

        <ChampionAvatar
    champion={{
        id: mover.champion_id,
        displayName: mover.champion_name,
        alias: mover.champion_alias,
        image: mover.image
    }}
    alt={mover.champion_name}
    size={32}
    surface="parchment"
/>
        <span class="mover-name">{mover.champion_alias}</span>

        <span class="mover-delta" class:gainer={direction === 'up'} class:loser={direction === 'down'}>
            {#if direction === 'up'}
                <svg width="11" height="11" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M12 4 L22 20 H2 Z" fill="#18602a" />
                </svg>
                {mover.payout_delta}
            {:else}
                <svg width="11" height="11" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M12 20 L2 4 H22 Z" fill="#8f1d1d" />
                </svg>
                {Math.abs(mover.payout_delta)}
            {/if}
        </span>
    </a>
{/snippet}

<div class="momentum-container">
    <div class="filter-controls">
        {#each timeframes as tf}
            <button
                class="filter-btn"
                class:active={activeFilter === tf}
                onclick={() => (activeFilter = tf)}
            >
                {tf}
            </button>
        {/each}
    </div>

    <div class="momentum-panel">
        <Parchment title="Top Gainers" padding="sm" variant={1} class="mover-parchment">
            <div class="mover-list">
                {#each topGainers as mover (mover.champion_id)}
                    {@render moverRow(mover, 'up')}
                {/each}
            </div>
        </Parchment>

        <Parchment title="Biggest Losers" padding="sm" variant={2} class="mover-parchment">
            <div class="mover-list">
                {#each biggestLosers as mover (mover.champion_id)}
                    {@render moverRow(mover, 'down')}
                {/each}
            </div>
        </Parchment>
    </div>
</div>

<style>
    .momentum-container {
        margin-top: 32px;
    }

    .filter-controls {
        display: flex;
        justify-content: center;
        gap: 8px;
        margin-bottom: 12px;
    }

    .filter-btn {
        background: transparent;
        border: 1px solid rgba(255, 255, 255, 0.1);
        color: #8b949e;
        border-radius: 6px;
        padding: 4px 12px;
        font-family: inherit;
        font-size: 0.75rem;
        font-weight: 600;
        cursor: pointer;
        transition: all 0.2s ease;
    }

    .filter-btn:hover {
        background: rgba(255, 255, 255, 0.05);
        color: #e5e7eb;
    }

    .filter-btn.active {
        background: rgba(255, 255, 255, 0.1);
        border-color: #e5e7eb;
        color: #e5e7eb;
    }

    .momentum-panel {
        display: flex;
        align-items: stretch;
        gap: 16px;
    }

    .momentum-panel :global(.mover-parchment) {
        flex: 1;
        min-width: 0;
    }

    .momentum-panel :global(.mover-parchment .parchment-title) {
        text-align: center;
        font-size: 1.75rem;
        margin: 0 0 0.85rem;
        padding-bottom: 0.5rem;
        border-bottom: 1px solid rgba(58, 34, 16, 0.32);
    }

    .mover-list {
        display: flex;
        flex-direction: column;
        gap: 4px;
    }

    .mover-row {
        display: flex;
        align-items: center;
        gap: 10px;
        margin: 0 -8px;
        padding: 6px 8px;
        border-radius: 6px;
        border-bottom: 1px solid rgba(68, 38, 14, 0.18);
        text-decoration: none;
        color: #2b1a0e;
        transition: background-color 0.2s ease, transform 0.2s ease;
    }

    .mover-row:last-child {
        border-bottom: none;
    }

    .mover-row:hover {
        background: rgba(74, 42, 16, 0.14);
        transform: translateX(3px);
    }

    /* Compact coin proportions so 5-row lists stay crisp inside a 2-column layout */
    .mover-row :global(.mover-coin) {
        flex-shrink: 0;
    }

    .mover-row :global(.mover-coin .doubloon.size-sm) {
        --coin-min-w: 52px;
        --coin-h: 34px;
        --coin-pad-x: 0.55rem;
        --coin-font: 1.2rem;
        --depth-x: -3px;
        --depth-y: 2px;
    }

    /* Spin the coin whenever the user hovers anywhere on the row */
    .mover-row:hover :global(.mover-coin .doubloon) {
        transform: rotate(-6deg);
    }

    .mover-row:hover :global(.mover-coin .doubloon::before) {
        transform: rotate(6deg) translate(var(--depth-x), var(--depth-y)) rotate(-6deg);
    }

    .coin-val {
        color: #26160a;
    }

    .coin-val.positive {
        color: #10471d;
    }

    .coin-val.negative {
        color: #6e1111;
    }

    .mover-avatar {
        width: 32px;
        height: 32px;
        border-radius: 50%;
        border: 2px solid #5a3818;
        box-shadow: 0 2px 5px rgba(36, 18, 5, 0.45);
        flex-shrink: 0;
    }

    .mover-name {
        flex: 1;
        min-width: 0;
        font-family: var(--font-pirate-body, 'IM Fell English', Georgia, serif);
        font-size: 1.08rem;
        color: #261509;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
    }

    .mover-delta {
        display: flex;
        align-items: center;
        justify-content: flex-end;
        gap: 5px;
        min-width: 36px;
        flex-shrink: 0;
        font-family: var(--font-pirate-display, 'Pirata One', Georgia, serif);
        font-size: 1.15rem;
        font-variant-numeric: tabular-nums;
        letter-spacing: 0.02em;
    }

    .mover-delta.gainer {
        color: #18602a;
    }

    .mover-delta.loser {
        color: #8f1d1d;
    }

    @media (max-width: 768px) {
        .momentum-panel {
            flex-direction: column;
            gap: 12px;
        }
    }
</style>