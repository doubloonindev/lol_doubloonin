<script lang="ts">
    import { getEveFactionSlug } from "$lib/types/eve";

    let { transactions = [] }: { transactions: any[] } = $props();

    // ✨ NEW: State to track which tab is currently selected
    let activeTab = $state('ALL');

    // ✨ NEW: Instantly filter the list whenever the tab changes
    let filteredTransactions = $derived(
        activeTab === 'ALL' 
            ? transactions 
            : activeTab === 'PAYOUT_CLAIM'
                ? transactions.filter(tx => tx.transaction_type === 'PAYOUT_CLAIM' || tx.transaction_type === 'STREAK_BONUS')
                : transactions.filter(tx => tx.transaction_type === activeTab)
    );

    // Helper to format timestamps into readable strings
    const formatDate = (dateString: string) => {
        const d = new Date(dateString);
        return d.toLocaleDateString("en-US", { month: "short", day: "numeric" }) + 
               " at " + 
               d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
    };

    function getTransactionHref(tx: any): string | null {
    if (tx.transaction_type !== "BUY" && tx.transaction_type !== "SELL") {
        return null;
    }

    const ns = String(tx.game_namespace ?? "").toLowerCase();
    const name = String(tx.asset_name ?? "").trim();
    if (!name) return null;

    if (ns.includes("eve") || ns.includes("faction")) {
        const slug = getEveFactionSlug(name);
        return slug ? `/eve/${encodeURIComponent(slug)}` : "/eve";
    }

    // Default to LoL champion alias route
    const alias = name.replace(/\s+/g, "");
    return `/lol/${encodeURIComponent(alias)}`;
}
</script>

<div class="transactions-section">
    <div class="section-header">
        <h3>Transaction History</h3>
        
        <div class="tab-controls">
            <button 
                class="tab-btn" 
                class:active={activeTab === 'ALL'} 
                onclick={() => activeTab = 'ALL'}
            >
                All
            </button>
            <button 
                class="tab-btn" 
                class:active={activeTab === 'BUY'} 
                onclick={() => activeTab = 'BUY'}
            >
                Buys
            </button>
            <button 
                class="tab-btn" 
                class:active={activeTab === 'SELL'} 
                onclick={() => activeTab = 'SELL'}
            >
                Sells
            </button>
            <button 
                class="tab-btn" 
                class:active={activeTab === 'PAYOUT_CLAIM'} 
                onclick={() => activeTab = 'PAYOUT_CLAIM'}
            >
                Claims
            </button>
        </div>
    </div>

    {#if filteredTransactions.length === 0}
        <div class="empty-state">
            {#if activeTab === 'ALL'}
                <p>No transactions found. Head to the market to make your first trade!</p>
            {:else}
                <p>No {activeTab.toLowerCase()} records found.</p>
            {/if}
        </div>
    {:else}
        <div class="transaction-list">
            {#each filteredTransactions as tx}
            {@const href = getTransactionHref(tx)}
                <div class="transaction-card">
                    <div class="tx-info">
                        {#if href}
                <a {href} class="tx-title tx-link">
                    {tx.transaction_type === 'BUY' ? 'Bought' : 'Sold'} {tx.shares}x {tx.asset_name}
                </a>
            {:else}
                <span class="tx-title">
                    {#if tx.transaction_type === 'PAYOUT_CLAIM'}
                        Vault Claim
                    {:else if tx.transaction_type === 'STREAK_BONUS'}
                        {tx.asset_name}
                    {:else}
                        Unknown Transaction
                    {/if}
                </span>
            {/if}
                        
                        <div class="tx-meta">
                            <span class="tx-date">{formatDate(tx.created_at)}</span>
                            {#if tx.shares && tx.price_per_share}
                                <span class="tx-divider">•</span>
                                <span class="tx-price">{tx.price_per_share} DBL / share</span>
                            {/if}
                        </div>
                    </div>

                    <div class="tx-impact">
                        <span 
                            class="impact-value" 
                            class:positive={tx.transaction_type !== 'BUY'}
                            class:negative={tx.transaction_type === 'BUY'}
                        >
                            {tx.transaction_type === 'BUY' ? "-" : "+"}{tx.total_value} DBL
                        </span>
                        
                        {#if tx.tax_amount > 0}
                            <span class="tx-tax">(Includes {tx.tax_amount} DBL Tax)</span>
                        {/if}
                    </div>
                </div>
            {/each}
        </div>
    {/if}
</div>

<style>
    .transactions-section {
        margin-top: 50px;
        margin-bottom: 50px;
    }

    /* ✨ NEW: Group the Title and Tabs together */
    .section-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        border-bottom: 1px solid rgba(255, 255, 255, 0.1);
        padding-bottom: 15px;
        margin-bottom: 20px;
        flex-wrap: wrap; /* Allows tabs to drop down on very small screens */
        gap: 15px;
    }

    h3 {
        color: #9ca3af;
        text-transform: uppercase;
        font-size: 0.9rem;
        letter-spacing: 2px;
        margin: 0; /* Removed bottom margin since the container handles it now */
    }

    /* ✨ NEW: Tab Styling */
    .tab-controls {
        display: flex;
        gap: 8px;
        background: rgba(31, 41, 55, 0.5);
        padding: 4px;
        border-radius: 8px;
    }

    .tab-btn {
        background: transparent;
        border: none;
        color: #9ca3af;
        padding: 6px 16px;
        border-radius: 6px;
        font-size: 0.85rem;
        font-weight: bold;
        text-transform: uppercase;
        cursor: pointer;
        transition: all 0.2s ease;
    }

    .tab-btn:hover {
        color: white;
        background: rgba(255, 255, 255, 0.05);
    }

    .tab-btn.active {
        background: #374151;
        color: #d4af37; /* Gold accent for the active tab */
        box-shadow: 0 2px 4px rgba(0,0,0,0.2);
    }

    .empty-state {
        background: #1f2937;
        padding: 40px;
        border-radius: 12px;
        text-align: center;
        color: #9ca3af;
        border: 1px dashed #374151;
    }

    .transaction-list {
        display: flex;
        flex-direction: column;
        gap: 12px;
    }

    .transaction-card {
        background: #1f2937;
        border: 1px solid #374151;
        border-radius: 12px;
        padding: 16px 20px;
        display: flex;
        justify-content: space-between;
        align-items: center;
        transition: background-color 0.2s ease;
    }

    .transaction-card:hover {
        background: #374151;
    }

    .tx-info {
        display: flex;
        flex-direction: column;
        gap: 6px;
    }

    .tx-title {
        font-weight: bold;
        font-size: 1.1rem;
        color: #f3f4f6;
    }

    .tx-meta {
        display: flex;
        align-items: center;
        gap: 8px;
        font-size: 0.85rem;
        color: #9ca3af;
    }

    .tx-divider {
        color: #4b5563;
    }

    .tx-impact {
        display: flex;
        flex-direction: column;
        align-items: flex-end;
        gap: 4px;
    }

    .impact-value {
        font-weight: bold;
        font-size: 1.2rem;
    }

    .positive {
        color: #10b981; /* Green */
    }

    .negative {
        color: #ef4444; /* Red */
    }

    .tx-tax {
        font-size: 0.75rem;
        color: #6b7280;
    }
    
    /* Ensure the tabs stack nicely if the user is on a very narrow mobile screen */
    @media (max-width: 600px) {
        .tab-controls {
            width: 100%;
            justify-content: space-between;
        }
        .tab-btn {
            flex: 1;
            padding: 8px 4px;
        }
    }

    .tx-link {
    text-decoration: none;
    transition: color 0.15s ease;
}

.tx-link:hover {
    color: #e5be63;
    text-decoration: underline;
    text-underline-offset: 3px;
}

.tx-link:focus-visible {
    outline: 2px solid #e5be63;
    outline-offset: 2px;
    border-radius: 4px;
}
</style>