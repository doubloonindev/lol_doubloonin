<script lang="ts">
    // ✨ IMPORT THE GLOBAL STATE
    import { uiState } from '$lib/state/ui.svelte';

    type Props = {
        id: string;
        apiName: string;
        displayName: string;
        alias: string;
        image: string;
        payout: number;
        price: number; // ✨ NEW: Add price to expected props
        score?: number;
        
        isActive?: boolean;
        distance?: number;
    };

    let {
        displayName,
        alias,
        image,
        payout,
        price, // ✨ NEW: Destructure price
        score = 0,
        isActive = false,
        distance = 0
    }: Props = $props();
</script>

<a 
    href="/lol/champion/{encodeURIComponent(alias)}" 
    class="champion-card" 
    class:active={isActive}
    style="--distance: {distance};"
>
    <div class="image-container">
        <img src={image} alt={displayName} class="champion-avatar" draggable="false" />
        
        <div 
            class="payout-badge" 
            class:positive={uiState.displayMode === 'payout' && payout > 0} 
            class:negative={uiState.displayMode === 'payout' && payout < 0}
            class:is-price={uiState.displayMode === 'price'}
        >
            {#if uiState.displayMode === 'payout'}
                {payout > 0 ? "+" : ""}{payout}
            {:else}
                {price}
            {/if}
        </div>
    </div>

    <div class="card-details">
        <h3 class="champion-name">{displayName}</h3>
        
        <div class="score-row">
            <span class="score-label">Market Score:</span>
            <span class="score-value">{score}</span>
        </div>
    </div>
</a>

<style>
    .champion-card {
        display: flex;
        align-items: center;
        background: rgba(30, 27, 24, 0.8);
        border: 2px solid #3e2723;
        border-radius: 12px;
        padding: 12px;
        text-decoration: none;
        color: inherit;
        transition: all 0.2s ease-in-out;
        box-shadow: 0 4px 15px rgba(0, 0, 0, 0.4);
        backdrop-filter: blur(4px);
    }

    .champion-card:hover, .champion-card.active {
        border-color: #d4af37;
        background: rgba(45, 35, 25, 0.9);
        transform: translateY(-3px);
        box-shadow: 0 8px 25px rgba(212, 175, 55, 0.15);
    }

    .image-container {
        position: relative;
        flex-shrink: 0;
        margin-right: 16px;
    }

    .champion-avatar {
        width: 60px;
        height: 60px;
        border-radius: 10px;
        border: 2px solid #5d4037;
        box-shadow: 0 4px 10px rgba(0,0,0,0.5);
        object-fit: cover;
        transition: border-color 0.2s ease;
    }

    .champion-card:hover .champion-avatar {
        border-color: #d4af37;
    }

    .payout-badge {
        position: absolute;
        bottom: -6px;
        right: -6px;
        font-size: 0.85rem;
        font-weight: 700;
        font-family: ui-monospace, SFMono-Regular, monospace;
        background: rgba(10, 10, 15, 0.9);
        padding: 2px 6px;
        border-radius: 8px;
        border: 1px solid rgba(255,255,255,0.1);
        text-shadow: 1px 1px 2px rgba(0,0,0,0.8);
        z-index: 2;
    }

    .payout-badge.positive { color: #4caf50; border-color: rgba(76, 175, 80, 0.2); }
    .payout-badge.negative { color: #f44336; border-color: rgba(244, 67, 54, 0.2); }
    /* ✨ NEW: Gold styling for the price mode */
    .payout-badge.is-price { color: #ffd700; border-color: rgba(212, 175, 55, 0.2); }

    .card-details {
        display: flex;
        flex-direction: column;
        justify-content: center;
        flex-grow: 1;
        overflow: hidden;
    }

    .champion-name {
        margin: 0 0 6px 0;
        font-size: 1.2rem;
        color: #f1e0c6;
        font-family: Georgia, serif;
        letter-spacing: 0.5px;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
    }

    .score-row {
        display: flex;
        align-items: center;
        gap: 6px;
        font-size: 0.9rem;
    }

    .score-label {
        color: #8d7b68;
    }

    .score-value {
        color: #e5c07b;
        font-weight: 600;
        font-family: ui-monospace, SFMono-Regular, monospace;
    }
</style>