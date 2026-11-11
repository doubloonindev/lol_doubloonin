<script lang="ts">
    import { uiState } from '$lib/state/ui.svelte';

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

    let {
        movers1D,
        movers7D,
        movers30D
    }: {
        movers1D: MoverSet;
        movers7D: MoverSet;
        movers30D: MoverSet;
    } = $props();

    // The active timeframe filter
    let activeFilter = $state<'1D' | '1W' | '1M'>('1D');

    // Automatically swap the active dataset when the filter changes
    let currentMovers = $derived(
        activeFilter === '1D' ? movers1D :
        activeFilter === '1W' ? movers7D :
        movers30D
    );

    let topGainers = $derived(currentMovers.topGainers);
    let biggestLosers = $derived(currentMovers.biggestLosers);
</script>

<div class="momentum-container">
    <!-- The Filter Controls -->
    <div class="filter-controls">
        <button class:active={activeFilter === '1D'} onclick={() => activeFilter = '1D'}>24H</button>
        <button class:active={activeFilter === '1W'} onclick={() => activeFilter = '1W'}>7D</button>
        <button class:active={activeFilter === '1M'} onclick={() => activeFilter = '1M'}>30D</button>
    </div>

   <div class="momentum-panel">
        <div class="momentum-column">
            <h2>📈 Rising Tide</h2>
            <div class="mover-list">
                {#each topGainers as mover}
                    <a href="/lol/champion/{encodeURIComponent(mover.champion_alias)}" class="mover-row">
                        <span 
                            class="mover-payout" 
                            class:positive={uiState.displayMode === 'payout' && mover.current_payout > 0} 
                            class:negative={uiState.displayMode === 'payout' && mover.current_payout < 0}
                            class:is-price={uiState.displayMode === 'price'}
                        >
                            {#if uiState.displayMode === 'payout'}
                                {mover.current_payout > 0 ? '+' : ''}{mover.current_payout}
                            {:else}
                                {mover.price}
                            {/if}
                        </span>
                        
                        <img src={mover.image} alt={mover.champion_name} class="mover-avatar" />
                        <span class="mover-name">{mover.champion_alias}</span>
                        
                        <div class="mover-stats">
                            <span class="mover-delta gainer">
                                <svg width="12" height="12" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                                    <path d="M12 4 L22 20 H2 Z" fill="#4caf50"/>
                                </svg>
                                {mover.payout_delta}
                            </span>
                        </div>
                    </a>
                {/each}
            </div>
        </div>

        <div class="momentum-column">
            <h2>📉 Sinking Ships</h2>
            <div class="mover-list">
                {#each biggestLosers as mover}
                    <a href="/lol/champion/{encodeURIComponent(mover.champion_alias)}" class="mover-row">
                        <span 
                            class="mover-payout" 
                            class:positive={uiState.displayMode === 'payout' && mover.current_payout > 0} 
                            class:negative={uiState.displayMode === 'payout' && mover.current_payout < 0}
                            class:is-price={uiState.displayMode === 'price'}
                        >
                            {#if uiState.displayMode === 'payout'}
                                {mover.current_payout > 0 ? '+' : ''}{mover.current_payout}
                            {:else}
                                {mover.price}
                            {/if}
                        </span>

                        <img src={mover.image} alt={mover.champion_name} class="mover-avatar" />
                        <span class="mover-name">{mover.champion_alias}</span>
                        
                        <div class="mover-stats">
                            <span class="mover-delta loser">
                                <svg width="12" height="12" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                                    <path d="M12 20 L2 4 H22 Z" fill="#f44336"/>
                                </svg>
                                {Math.abs(mover.payout_delta)}
                            </span>
                        </div>
                    </a>
                {/each}
            </div>
        </div>
    </div>
</div>

<style>
/* ✨ ADDED: Styling for the new filter buttons */
    .filter-controls {
        display: flex;
        justify-content: center;
        gap: 12px;
    }

    .filter-controls button {
        background: rgba(15, 10, 5, 0.6);
        border: 1px solid #3e2723;
        color: #8d7b68;
        padding: 6px 18px;
        border-radius: 20px;
        cursor: pointer;
        font-family: ui-monospace, SFMono-Regular, monospace;
        font-size: 0.85rem;
        font-weight: 600;
        transition: all 0.2s ease;
    }

    .filter-controls button:hover {
        background: rgba(255,255,255,0.05);
        color: #f1e0c6;
    }

    .filter-controls button.active {
        background: rgba(212, 175, 55, 0.15);
        border-color: rgba(212, 175, 55, 0.5);
        color: #d4af37;
    }
    
    .momentum-panel {
        display: flex;
        justify-content: space-between;
        gap: 25px;
        margin-top: 40px;
        text-align: left;
    }

    .momentum-column {
        flex: 1;
        background: rgba(15, 10, 5, 0.6);
        border: 2px solid #3e2723;
        border-radius: 8px;
        padding: 20px;
        box-shadow: 0 10px 30px rgba(0,0,0,0.5);
        backdrop-filter: blur(8px);
    }

    .momentum-column h2 {
        font-size: 1.1rem;
        text-transform: uppercase;
        letter-spacing: 1.5px;
        margin-top: 0;
        margin-bottom: 20px;
        color: #e5c07b;
        font-family: Georgia, serif;
        text-align: center;
        border-bottom: 1px solid #3e2723;
        padding-bottom: 10px;
    }

    .mover-list {
        display: flex;
        flex-direction: column;
        gap: 10px;
    }

    .mover-row {
        display: flex;
        align-items: center;
        background: rgba(255,255,255,0.02);
        padding: 8px 12px;
        border-radius: 6px;
        border: 1px solid rgba(255,255,255,0.03);
        text-decoration: none;
        color: inherit;
        transition: all 0.2s ease;
    }

    .mover-row:hover { 
        background: rgba(255,255,255,0.06); 
        transform: translateX(4px);
        border-color: rgba(212, 175, 55, 0.3);
    }

    .mover-avatar {
        width: 32px;
        height: 32px;
        border-radius: 50%;
        border: 2px solid #5d4037;
        margin-right: 12px;
    }

    .mover-name {
        font-size: 1rem;
        flex-grow: 1;
        color: #f1e0c6;
        font-weight: 500;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
    }

    .mover-stats {
        display: flex;
        align-items: center;
        gap: 12px;
        margin-left: 10px;
    }

    .mover-payout {
        font-family: ui-monospace, SFMono-Regular, monospace;
        font-size: 0.85rem;
        font-weight: 600;
        background: rgba(10, 10, 15, 0.8);
        padding: 2px 8px;
        border-radius: 12px;
        border: 1px solid rgba(255,255,255,0.05);
        color: #8d7b68;
        margin-right: 12px; 
    }

    .mover-payout.positive { color: #4caf50; border-color: rgba(76, 175, 80, 0.2); }
    .mover-payout.negative { color: #f44336; border-color: rgba(244, 67, 54, 0.2); }
    .mover-payout.is-price { color: #ffd700; border-color: rgba(212, 175, 55, 0.2); }

    .mover-delta {
        /* ✨ UPDATED: Flexbox ensures the SVG and text align perfectly */
        display: flex;
        align-items: center;
        gap: 6px;
        font-size: 1rem;
        font-weight: bold;
        font-family: ui-monospace, SFMono-Regular, monospace;
        min-width: 40px; 
        text-align: right;
    }

    .gainer { color: #f1e0c6; }
    .loser { color: #f1e0c6; }

    @media (max-width: 768px) {
        .momentum-panel { flex-direction: column; }
    }
</style>