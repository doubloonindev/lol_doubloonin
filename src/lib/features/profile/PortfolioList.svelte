<script lang="ts">
    let { portfolio }: { portfolio: any[] } = $props();

    // Track the active sort column and direction (-1 for descending, 1 for ascending)
    // We default to 'totalValue' descending so the biggest bags are at the top
    let sortKey = $state('totalValue');
    let sortDirection = $state(-1);

    function handleSort(key: string) {
        if (sortKey === key) {
            // If clicking the same column, toggle the direction
            sortDirection *= -1;
        } else {
            // If clicking a new column, set it as the key and default to descending
            sortKey = key;
            sortDirection = -1;
        }
    }

    // Automatically re-sort whenever portfolio, sortKey, or sortDirection changes
    let sortedPortfolio = $derived([...portfolio].sort((a, b) => {
        let valA = a[sortKey];
        let valB = b[sortKey];

        // Handle alphabetical sorting for the Asset name
        if (typeof valA === 'string' && typeof valB === 'string') {
            return valA.localeCompare(valB) * sortDirection;
        }

        // Handle numeric sorting for everything else
        if (valA < valB) return -1 * sortDirection;
        if (valA > valB) return 1 * sortDirection;
        return 0;
    }));
</script>

<div class="portfolio-section">
    <h2>Your Positions</h2>

    {#if portfolio.length === 0}
        <div class="empty-state">
            <p>Your cargo hold is empty.</p>
            <a href="/" class="market-link">Browse the Market</a>
        </div>
    {:else}
        <div class="holdings-grid">
            <div class="grid-header">
                <button class="col-asset sortable" onclick={() => handleSort('alias')}>
                    Asset {sortKey === 'alias' ? (sortDirection === 1 ? '↑' : '↓') : ''}
                </button>
                <button class="col-shares sortable" onclick={() => handleSort('shares')}>
                    Shares {sortKey === 'shares' ? (sortDirection === 1 ? '↑' : '↓') : ''}
                </button>
                <!-- Sorting by currentPrice as a logical proxy for the price column -->
                <button class="col-price sortable" onclick={() => handleSort('currentPrice')}>
                    Avg Buy / Current {sortKey === 'currentPrice' ? (sortDirection === 1 ? '↑' : '↓') : ''}
                </button>
                <button class="col-value sortable" onclick={() => handleSort('totalValue')}>
                    Total Value {sortKey === 'totalValue' ? (sortDirection === 1 ? '↑' : '↓') : ''}
                </button>
                <button class="col-payout sortable" onclick={() => handleSort('payout')}>
                    Payout Rate {sortKey === 'payout' ? (sortDirection === 1 ? '↑' : '↓') : ''}
                </button>
                <button class="col-yield sortable align-right" onclick={() => handleSort('dailyContribution')}>
                    Daily Yield {sortKey === 'dailyContribution' ? (sortDirection === 1 ? '↑' : '↓') : ''}
                </button>
            </div>

            <!-- ✨ Update the loop to use the sorted array -->
            {#each sortedPortfolio as item}
                <a href="/champion/{encodeURIComponent(item.alias)}" class="holding-row">
                    <div class="col-asset">
                        <img src={item.image} alt={item.name} />
                        <strong>{item.alias}</strong> 
                    </div>
                    <div class="col-shares">
                        {item.shares}
                    </div>
                    <div class="col-price">
                        <span class="avg">{item.avgBuyPrice}</span> →
                        <span class="current">{item.currentPrice}</span>
                    </div>
                    <div class="col-value">
                        {item.totalValue} DBL
                    </div>
                    <div 
                        class="col-payout"
                        class:positive-text={item.payout > 0}
                        class:negative-text={item.payout < 0}
                    >
                        {item.payout > 0 ? "+" : ""}{item.payout} / day
                    </div>
                    <div
                        class="col-yield"
                        class:positive-text={item.dailyContribution > 0}
                        class:negative-text={item.dailyContribution < 0}
                    >
                        {item.dailyContribution > 0 ? "+" : ""}{item.dailyContribution} DBL
                    </div>
                </a>
            {/each}
        </div>
    {/if}
</div>

<style>
    .portfolio-section h2 {
        border-bottom: 2px solid #374151;
        padding-bottom: 15px;
        margin-bottom: 20px;
        color: white;
    }

    .empty-state {
        text-align: center;
        padding: 60px;
        background: #111827;
        border-radius: 16px;
        border: 1px dashed #374151;
    }

    .empty-state p {
        color: #9ca3af;
        font-size: 1.1rem;
        margin-bottom: 15px;
    }

    .market-link {
        display: inline-block;
        padding: 12px 24px;
        background: #d4af37;
        color: #030712;
        text-decoration: none;
        font-weight: bold;
        border-radius: 8px;
        transition: transform 0.1s, background 0.2s;
    }

    .market-link:hover {
        background: #fce68a;
        transform: translateY(-2px);
    }

    .holdings-grid {
        display: flex;
        flex-direction: column;
        gap: 10px;
    }

    .grid-header {
        display: flex;
        padding: 0 20px 10px 20px;
        color: #9ca3af;
        font-size: 0.85rem;
        text-transform: uppercase;
        letter-spacing: 1px;
        border-bottom: 1px solid #374151;
    }

    /* ✨ Added styles for the sortable header buttons */
    .sortable {
        background: none;
        border: none;
        color: inherit;
        font: inherit;
        text-align: left;
        cursor: pointer;
        padding: 0;
        transition: color 0.2s;
    }
    
    .sortable:hover {
        color: #f3f4f6;
    }

    .sortable.align-right {
        text-align: right;
    }

    .holding-row {
        display: flex;
        align-items: center;
        padding: 15px 20px;
        background: #1f2937;
        border-radius: 12px;
        text-decoration: none;
        color: white;
        transition:
            transform 0.2s,
            background 0.2s;
        border: 1px solid transparent;
    }

    .holding-row:hover {
        background: #374151;
        transform: scale(1.01);
        border-color: #4b5563;
    }

    /* Flex adjustments to fit 6 columns gracefully */
    .col-asset {
        flex: 2;
        display: flex;
        align-items: center;
        gap: 15px;
        font-size: 1.1rem;
    }
    
    .col-shares {
        flex: 1;
        font-weight: bold;
        font-size: 1.2rem;
    }
    
    .col-price {
        flex: 1.5;
        color: #9ca3af;
    }
    
    .col-value {
        flex: 1;
        font-weight: bold;
    }
    
    .col-payout {
        flex: 1;
        font-family: monospace;
        font-size: 1.05rem;
    }

    .col-yield {
        flex: 1;
        text-align: right;
        font-weight: bold;
    }

    .col-asset img {
        width: 40px;
        height: 40px;
        border-radius: 50%;
        border: 2px solid #4b5563;
        object-fit: cover;
    }

    .col-price .avg {
        color: #d1d5db;
    }
    
    .col-price .current {
        color: #d4af37;
        font-weight: bold;
    }

    .positive-text {
        color: #10b981;
    }
    
    .negative-text {
        color: #ef4444;
    }

    @media (max-width: 768px) {
        .grid-header {
            display: none;
        }
        .holding-row {
            flex-direction: column;
            align-items: flex-start;
            gap: 10px;
            padding: 20px;
        }
        .col-asset,
        .col-shares,
        .col-price,
        .col-value,
        .col-payout,
        .col-yield {
            width: 100%;
            text-align: left;
        }
        .col-yield {
            text-align: left;
        }
    }
</style>