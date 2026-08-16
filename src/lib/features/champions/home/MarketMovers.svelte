<script lang="ts">
    import { uiState } from '$lib/state/ui.svelte';

    type Mover = {
        champion_id: number;
        champion_name: string;
        champion_alias: string; // ✨ Add the new type property
        current_payout: number;
        historical_payout: number;
        payout_delta: number;
        image: string;
        price: number; 
    };

    let {
        topGainers = [],
        biggestLosers = []
    }: {
        topGainers: Mover[];
        biggestLosers: Mover[];
    } = $props();
</script>

<div class="momentum-panel">
    <div class="momentum-column">
        <h2>📈 Rising Tide</h2>
        <div class="mover-list">
            {#each topGainers as mover}
                <!-- Keep champion_name in the URL route -->
                <a href="/champion/{encodeURIComponent(mover.champion_alias)}" class="mover-row">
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
                    
                    <!-- Keep champion_name for the alt tag -->
                    <img src={mover.image} alt={mover.champion_name} class="mover-avatar" />
                    
                    <!-- ✨ Display the alias to the user -->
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
                <!-- Keep champion_name in the URL route -->
                <a href="/champion/{encodeURIComponent(mover.champion_alias)}" class="mover-row">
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

                    <!-- Keep champion_name for the alt tag -->
                    <img src={mover.image} alt={mover.champion_name} class="mover-avatar" />
                    
                    <!-- ✨ Display the alias to the user -->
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

<style>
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