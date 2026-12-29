<script lang="ts">
    import Parchment from "$lib/components/pirate/Parchment.svelte";
    import Doubloon from "$lib/components/pirate/Doubloon.svelte";
    import AssetIcon from "$lib/components/market/AssetIcon.svelte";
    import { getAssetHref } from "$lib/utils/assets";

    const PAGE_SIZE = 10;

    let { transactions = [] }: { transactions: any[] } = $props();

    let activeTab = $state("ALL");
    let visibleCount = $state(PAGE_SIZE);
    let sentinel = $state<HTMLDivElement | null>(null);

    let filteredTransactions = $derived(
        activeTab === "ALL"
            ? transactions
            : activeTab === "PAYOUT_CLAIM"
                ? transactions.filter(
                      (tx) =>
                          tx.transaction_type === "PAYOUT_CLAIM" ||
                          tx.transaction_type === "STREAK_BONUS"
                  )
                : transactions.filter((tx) => tx.transaction_type === activeTab)
    );

    let visibleTransactions = $derived(filteredTransactions.slice(0, visibleCount));
    let hasMore = $derived(visibleCount < filteredTransactions.length);

    // Reset visible batch when switching tabs or receiving a new transactions list
    $effect(() => {
        void activeTab;
        void transactions;
        visibleCount = PAGE_SIZE;
    });

    // Auto-load next batch as the user scrolls near the bottom
    $effect(() => {
        if (!sentinel || !hasMore) return;

        const observer = new IntersectionObserver(
            (entries) => {
                if (entries[0]?.isIntersecting) {
                    loadMore();
                }
            },
            { rootMargin: "200px 0px" }
        );

        observer.observe(sentinel);
        return () => observer.disconnect();
    });

    function loadMore() {
        visibleCount = Math.min(visibleCount + PAGE_SIZE, filteredTransactions.length);
    }

    const formatDate = (dateString: string) => {
        const d = new Date(dateString);
        return (
            d.toLocaleDateString("en-US", { month: "short", day: "numeric" }) +
            " at " +
            d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })
        );
    };

    function isTrade(tx: any): boolean {
        return tx.transaction_type === "BUY" || tx.transaction_type === "SELL";
    }

    function getTransactionHref(tx: any): string | null {
        if (!isTrade(tx)) return null;

        return getAssetHref({
            name: tx.asset_name,
            namespace: tx.game_namespace
        });
    }

    function formatImpact(tx: any): string {
        const val = Math.round(Math.abs(Number(tx.total_value ?? 0)));
        const sign = tx.transaction_type === "BUY" ? "-" : "+";
        return `${sign}${val.toLocaleString("en-US")}`;
    }

    function formatNumber(val: number): string {
        return Number(val ?? 0).toLocaleString("en-US", {
            maximumFractionDigits: 2
        });
    }
</script>

<section class="transactions-section" aria-label="Transaction History">
    <Parchment padding="md" variant={3} class="transactions-parchment">
        <div class="section-header">
            <h2>Transaction History</h2>

            <div class="tab-controls" role="tablist" aria-label="Filter transactions">
                <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === "ALL"}
                    class="tab-btn"
                    class:active={activeTab === "ALL"}
                    onclick={() => (activeTab = "ALL")}
                >
                    All
                </button>
                <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === "BUY"}
                    class="tab-btn"
                    class:active={activeTab === "BUY"}
                    onclick={() => (activeTab = "BUY")}
                >
                    Buys
                </button>
                <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === "SELL"}
                    class="tab-btn"
                    class:active={activeTab === "SELL"}
                    onclick={() => (activeTab = "SELL")}
                >
                    Sells
                </button>
                <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === "PAYOUT_CLAIM"}
                    class="tab-btn"
                    class:active={activeTab === "PAYOUT_CLAIM"}
                    onclick={() => (activeTab = "PAYOUT_CLAIM")}
                >
                    Claims
                </button>
            </div>
        </div>

        {#if filteredTransactions.length === 0}
            <div class="empty-state">
                {#if activeTab === "ALL"}
                    <p>No transactions found. Head to the market to make your first trade!</p>
                {:else}
                    <p>No {activeTab.toLowerCase().replace("_", " ")} records found.</p>
                {/if}
            </div>
        {:else}
            <div class="transaction-list">
                {#each visibleTransactions as tx, i (tx.id ?? `${tx.created_at}-${i}`)}
                    {@const href = getTransactionHref(tx)}
                    {@const trade = isTrade(tx)}
                    {@const isBuy = tx.transaction_type === "BUY"}
                    {@const coinVariant = ((i % 4) + 1) as 1 | 2 | 3 | 4}

                    <div class="transaction-card" class:buy-card={isBuy}>
                        <div class="tx-left">
                            {#if trade}
                                <AssetIcon
                                    name={tx.asset_name}
                                    namespace={tx.game_namespace}
                                    size={40}
                                />
                            {:else}
                                <span class="system-badge" aria-hidden="true">
                                    {tx.transaction_type === "STREAK_BONUS" ? "🔥" : "🪙"}
                                </span>
                            {/if}

                            <div class="tx-info">
                                {#if href}
                                    <a {href} class="tx-title tx-link">
                                        {isBuy ? "Bought" : "Sold"} {formatNumber(tx.shares)}x {tx.asset_name}
                                    </a>
                                {:else}
                                    <span class="tx-title">
                                        {#if tx.transaction_type === "PAYOUT_CLAIM"}
                                            Vault Claim
                                        {:else if tx.transaction_type === "STREAK_BONUS"}
                                            {tx.asset_name || "Daily Streak Bonus"}
                                        {:else}
                                            Unknown Transaction
                                        {/if}
                                    </span>
                                {/if}

                                <div class="tx-meta">
                                    <span class="tx-date">{formatDate(tx.created_at)}</span>
                                    {#if trade && tx.shares && tx.price_per_share}
                                        <span class="tx-divider">•</span>
                                        <span class="tx-price">
                                            {formatNumber(tx.price_per_share)} DBL / share
                                        </span>
                                    {/if}
                                </div>
                            </div>
                        </div>

                        <div class="tx-impact" class:negative-coin={isBuy}>
                            <Doubloon
                                value={formatImpact(tx)}
                                size="sm"
                                surface="parchment"
                                variant={coinVariant}
                                ariaLabel={`${formatImpact(tx)} DBL`}
                            />

                            {#if tx.tax_amount > 0}
                                <span class="tx-tax">
                                    Includes {formatNumber(tx.tax_amount)} DBL tax
                                </span>
                            {/if}
                        </div>
                    </div>
                {/each}
            </div>

            {#if hasMore}
                <div class="load-more-sentinel" bind:this={sentinel}>
                    <button type="button" class="load-more-btn" onclick={loadMore}>
                        Load More ({visibleTransactions.length} of {filteredTransactions.length})
                    </button>
                </div>
            {:else if filteredTransactions.length > PAGE_SIZE}
                <p class="list-footer">
                    Showing all {filteredTransactions.length} records
                </p>
            {/if}
        {/if}
    </Parchment>
</section>

<style>
    .transactions-section {
        width: 100%;
        margin-top: 2.5rem;
        margin-bottom: 3rem;
        --font-cinzel: "Cinzel", Georgia, serif;
        --font-body: "IM Fell English", Georgia, serif;
        --header-ink: #241307;
        --row-ink: #f8ead2;
        --row-muted: #d6be96;
        --row-gold: #f5cf76;
    }

    .section-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        border-bottom: 2px solid rgba(36, 19, 7, 0.45);
        padding-bottom: 0.75rem;
        margin-bottom: 1.15rem;
        flex-wrap: wrap;
        gap: 0.85rem;
    }

    .section-header h2 {
        margin: 0;
        font-family: var(--font-cinzel);
        font-size: 1.35rem;
        font-weight: 700;
        letter-spacing: 0.08em;
        text-transform: uppercase;
        color: var(--header-ink);
    }

    .tab-controls {
        display: flex;
        gap: 0.35rem;
        background: rgba(36, 19, 7, 0.14);
        border: 1.5px solid rgba(36, 19, 7, 0.35);
        padding: 4px;
        border-radius: 8px;
    }

    .tab-btn {
        background: transparent;
        border: 1px solid transparent;
        color: #3a2210;
        padding: 0.4rem 0.9rem;
        border-radius: 6px;
        font-family: var(--font-cinzel);
        font-size: 0.8rem;
        font-weight: 700;
        letter-spacing: 0.06em;
        text-transform: uppercase;
        cursor: pointer;
        transition: background-color 0.15s ease, color 0.15s ease, border-color 0.15s ease;
    }

    .tab-btn:hover {
        background: rgba(36, 19, 7, 0.12);
        color: #1c0e04;
    }

    .tab-btn.active {
        background: rgba(29, 19, 12, 0.94);
        color: var(--row-gold);
        border-color: rgba(212, 175, 55, 0.55);
        box-shadow: 0 2px 6px rgba(24, 12, 4, 0.35);
    }

    .empty-state {
        padding: 2.5rem 1.5rem;
        text-align: center;
        color: #3a2210;
        font-family: var(--font-body);
        font-style: italic;
        font-size: 1.05rem;
        border: 1.5px dashed rgba(36, 19, 7, 0.35);
        border-radius: 10px;
        background: rgba(36, 19, 7, 0.06);
    }

    .empty-state p {
        margin: 0;
    }

    .transaction-list {
        display: flex;
        flex-direction: column;
        gap: 0.65rem;
    }

    .transaction-card {
        background: rgba(29, 19, 12, 0.95);
        border: 1.5px solid rgba(212, 175, 55, 0.4);
        border-radius: 10px;
        padding: 0.8rem 1rem;
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 1rem;
        box-shadow:
            inset 0 1px 0 rgba(248, 234, 206, 0.08),
            0 6px 14px rgba(24, 12, 4, 0.35);
        transition: transform 0.15s ease, border-color 0.15s ease, background-color 0.15s ease;
    }

    .transaction-card:hover {
        background: rgba(42, 28, 17, 0.99);
        border-color: rgba(245, 208, 97, 0.78);
        transform: translateY(-1px);
    }

    .tx-left {
        display: flex;
        align-items: center;
        gap: 0.8rem;
        min-width: 0;
    }

    .system-badge {
        width: 40px;
        height: 40px;
        border-radius: 50%;
        border: 2px solid rgba(212, 175, 55, 0.55);
        background: rgba(16, 11, 7, 0.9);
        display: inline-flex;
        align-items: center;
        justify-content: center;
        font-size: 1.15rem;
        flex-shrink: 0;
        box-shadow: 0 2px 6px rgba(0, 0, 0, 0.5);
    }

    .tx-info {
        display: flex;
        flex-direction: column;
        gap: 0.25rem;
        min-width: 0;
    }

    .tx-title {
        font-family: var(--font-cinzel);
        font-weight: 700;
        font-size: 0.98rem;
        letter-spacing: 0.03em;
        color: var(--row-ink);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
    }

    .tx-link {
        text-decoration: none;
        transition: color 0.15s ease;
    }

    .tx-link:hover {
        color: var(--row-gold);
        text-decoration: underline;
        text-underline-offset: 3px;
    }

    .tx-link:focus-visible {
        outline: 2px solid var(--row-gold);
        outline-offset: 2px;
        border-radius: 4px;
    }

    .tx-meta {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 0.45rem;
        font-family: var(--font-body);
        font-style: italic;
        font-size: 0.92rem;
        color: var(--row-muted);
    }

    .tx-divider {
        opacity: 0.55;
    }

    .tx-impact {
        display: flex;
        flex-direction: column;
        align-items: flex-end;
        gap: 0.25rem;
        flex-shrink: 0;
    }

    .negative-coin :global(.emblem) {
        color: #7a120d;
    }

    .tx-tax {
        font-family: var(--font-body);
        font-style: italic;
        font-size: 0.8rem;
        color: #bfa57a;
    }

    .load-more-sentinel {
        display: flex;
        justify-content: center;
        padding-top: 1rem;
    }

    .load-more-btn {
        padding: 0.45rem 1.1rem;
        font-family: var(--font-cinzel);
        font-size: 0.82rem;
        font-weight: 700;
        letter-spacing: 0.06em;
        text-transform: uppercase;
        color: #3a2210;
        background: rgba(36, 19, 7, 0.12);
        border: 1.5px solid rgba(36, 19, 7, 0.4);
        border-radius: 6px;
        cursor: pointer;
        transition: background-color 0.15s ease, color 0.15s ease;
    }

    .load-more-btn:hover {
        background: rgba(36, 19, 7, 0.22);
        color: #1c0e04;
    }

    .list-footer {
        margin: 0.9rem 0 0;
        text-align: center;
        font-family: var(--font-body);
        font-style: italic;
        font-size: 0.9rem;
        color: #543218;
    }

    @media (max-width: 640px) {
        .tab-controls {
            width: 100%;
            justify-content: space-between;
        }

        .tab-btn {
            flex: 1;
            padding: 0.45rem 0.25rem;
        }

        .transaction-card {
            padding: 0.75rem 0.85rem;
        }
    }
</style>