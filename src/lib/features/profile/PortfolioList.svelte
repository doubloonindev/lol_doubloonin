<script lang="ts">
    import Parchment from "$lib/components/pirate/Parchment.svelte";
    import LedgerRow from "$lib/components/pirate/LedgerRow.svelte";
    import Doubloon from "$lib/components/pirate/Doubloon.svelte";
    import AssetIcon from "$lib/components/market/AssetIcon.svelte";
    import { getAssetHref } from "$lib/utils/assets";

    let {
        portfolio,
        title = "Your Positions",
        pageSize = 10
    }: {
        portfolio: any[];
        title?: string;
        pageSize?: number;
    } = $props();

    let sortKey = $state("totalValue");
    let sortDirection = $state(-1);
    let loadedBatches = $state(1);
    let sentinelEl = $state<HTMLDivElement | null>(null);

    function handleSort(key: string) {
        if (sortKey === key) {
            sortDirection *= -1;
        } else {
            sortKey = key;
            sortDirection = -1;
        }
        loadedBatches = 1;
    }

    let sortedPortfolio = $derived(
        [...portfolio].sort((a, b) => {
            const valA = a[sortKey];
            const valB = b[sortKey];

            if (typeof valA === "string" && typeof valB === "string") {
                return valA.localeCompare(valB) * sortDirection;
            }

            if (valA < valB) return -1 * sortDirection;
            if (valA > valB) return 1 * sortDirection;
            return 0;
        })
    );

    let visibleCount = $derived(loadedBatches * pageSize);
    let visiblePortfolio = $derived(sortedPortfolio.slice(0, visibleCount));
    let hasMore = $derived(visibleCount < sortedPortfolio.length);

    $effect(() => {
        if (!sentinelEl || !hasMore) return;

        const observer = new IntersectionObserver(
            (entries) => {
                if (entries[0]?.isIntersecting) {
                    loadedBatches += 1;
                }
            },
            { rootMargin: "200px" }
        );

        observer.observe(sentinelEl);
        return () => observer.disconnect();
    });

    function formatInt(val: number): string {
        const num = Number(val ?? 0);
        const rounded = Math.round(num);
        return (rounded === 0 ? 0 : rounded).toLocaleString("en-US");
    }

    function formatSignedInt(val: number): string {
        const num = Number(val ?? 0);
        const rounded = Math.round(num);
        const normalized = rounded === 0 ? 0 : rounded;
        const sign = normalized > 0 ? "+" : normalized < 0 ? "-" : "";
        return `${sign}${Math.abs(normalized).toLocaleString("en-US")}`;
    }
</script>

<section class="portfolio-section" aria-label={title}>
    <Parchment padding="md" variant={2} class="holdings-parchment">
        {#if portfolio.length === 0}
            <div class="empty-state">
                <h2>{title}</h2>
                <p>Your cargo hold is empty.</p>
                <a href="/" class="market-link">Browse the Market</a>
            </div>
        {:else}
            <div class="section-header">
                <h2>{title}</h2>
                <span class="position-count">
                    {portfolio.length} {portfolio.length === 1 ? "position" : "positions"}
                </span>
            </div>

            <div class="holdings-grid">
                <div class="grid-header">
                    <button
                        type="button"
                        class="col-asset sortable"
                        class:active-sort={sortKey === "alias"}
                        onclick={() => handleSort("alias")}
                    >
                        <span>Asset</span>
                        <span class="sort-arrow">{sortKey === "alias" ? (sortDirection === 1 ? "↑" : "↓") : ""}</span>
                    </button>
                    <button
                        type="button"
                        class="col-shares sortable"
                        class:active-sort={sortKey === "shares"}
                        onclick={() => handleSort("shares")}
                    >
                        <span>Shares</span>
                        <span class="sort-arrow">{sortKey === "shares" ? (sortDirection === 1 ? "↑" : "↓") : ""}</span>
                    </button>
                    <button
                        type="button"
                        class="col-price sortable"
                        class:active-sort={sortKey === "currentPrice"}
                        onclick={() => handleSort("currentPrice")}
                    >
                        <span>Avg / Now</span>
                        <span class="sort-arrow">{sortKey === "currentPrice" ? (sortDirection === 1 ? "↑" : "↓") : ""}</span>
                    </button>
                    <button
                        type="button"
                        class="col-value sortable"
                        class:active-sort={sortKey === "totalValue"}
                        onclick={() => handleSort("totalValue")}
                    >
                        <span>Value</span>
                        <span class="sort-arrow">{sortKey === "totalValue" ? (sortDirection === 1 ? "↑" : "↓") : ""}</span>
                    </button>
                    <button
                        type="button"
                        class="col-payout sortable"
                        class:active-sort={sortKey === "payout"}
                        onclick={() => handleSort("payout")}
                    >
                        <span>Rate</span>
                        <span class="sort-arrow">{sortKey === "payout" ? (sortDirection === 1 ? "↑" : "↓") : ""}</span>
                    </button>
                    <button
                        type="button"
                        class="col-yield sortable align-right"
                        class:active-sort={sortKey === "dailyContribution"}
                        onclick={() => handleSort("dailyContribution")}
                    >
                        <span>Daily Yield</span>
                        <span class="sort-arrow">{sortKey === "dailyContribution" ? (sortDirection === 1 ? "↑" : "↓") : ""}</span>
                    </button>
                </div>

                {#each visiblePortfolio as item (item.id ?? item.alias)}
                    <LedgerRow href={getAssetHref(item) ?? "/"} class="holding-row">
                        <div class="col-asset">
                            <AssetIcon
                                name={item.name}
                                alias={item.alias}
                                category={item.category}
                                size={44}
                            />
                            <span class="asset-name">{item.alias}</span>
                        </div>

                        <div class="col-shares">
                            {formatInt(item.shares)}
                        </div>

                        <div class="col-price">
                            <span class="avg">{formatInt(item.avgBuyPrice)}</span>
                            <span class="arrow">→</span>
                            <span class="current">{formatInt(item.currentPrice)}</span>
                        </div>

                        <div class="col-value">
                            <Doubloon
                                value={formatInt(item.totalValue)}
                                size="sm"
                                surface="parchment"
                                ariaLabel={`${item.alias} total value: ${formatInt(item.totalValue)} DBL`}
                            />
                        </div>

                        <div
                            class="col-payout"
                            class:positive-text={item.payout > 0}
                            class:negative-text={item.payout < 0}
                        >
                            {formatSignedInt(item.payout)} / day
                        </div>

                        <div
                            class="col-yield"
                            class:negative-text={item.dailyContribution < 0}
                        >
                            <Doubloon
                                value={formatSignedInt(item.dailyContribution)}
                                size="sm"
                                surface="parchment"
                                ariaLabel={`${item.alias} daily yield: ${formatSignedInt(item.dailyContribution)} DBL`}
                            />
                        </div>
                    </LedgerRow>
                {/each}

                {#if hasMore}
                    <div class="load-more-sentinel" bind:this={sentinelEl}>
                        <button
                            type="button"
                            class="load-more-btn"
                            onclick={() => (loadedBatches += 1)}
                        >
                            Show more ({sortedPortfolio.length - visiblePortfolio.length} remaining)
                        </button>
                    </div>
                {/if}
            </div>
        {/if}
    </Parchment>
</section>

<style>
    .portfolio-section {
        width: 100%;
        --font-cinzel: "Cinzel", Georgia, serif;
        --text-size: 0.96rem;
        --header-ink: #241307;
        --header-active: #7a120d;
        --row-ink: #f8ead2;
        --row-muted: #e6d3b0;
        --row-gold: #f5cf76;
    }

    .section-header {
        display: flex;
        justify-content: space-between;
        align-items: baseline;
        gap: 12px;
        border-bottom: 2px solid rgba(36, 19, 7, 0.45);
        padding-bottom: 0.75rem;
        margin-bottom: 1.15rem;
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

    .position-count {
        font-family: var(--font-cinzel);
        font-size: var(--text-size);
        font-weight: 700;
        color: var(--header-ink);
    }

    .empty-state {
        text-align: center;
        padding: 3rem 1.5rem;
        color: var(--header-ink);
    }

    .empty-state h2 {
        margin: 0 0 0.5rem;
        font-family: var(--font-cinzel);
        font-weight: 700;
    }

    .empty-state p {
        margin: 0 0 1.25rem;
        font-family: var(--font-cinzel);
        font-size: var(--text-size);
        font-weight: 700;
    }

    .market-link {
        display: inline-block;
        padding: 0.7rem 1.4rem;
        background: #2b180a;
        color: #f8ead2;
        text-decoration: none;
        font-family: var(--font-cinzel);
        font-size: var(--text-size);
        font-weight: 700;
        border-radius: 8px;
        border: 1px solid rgba(212, 175, 55, 0.55);
    }

    .holdings-grid {
        display: flex;
        flex-direction: column;
        gap: 0.65rem;
    }

    .grid-header,
    .holdings-grid :global(.holding-row) {
        display: grid;
        grid-template-columns:
            minmax(175px, 2fr)
            0.85fr
            minmax(155px, 1.35fr)
            minmax(130px, 1.2fr)
            minmax(130px, 1.2fr)
            minmax(135px, 1.2fr);
        align-items: center;
        gap: 0.75rem;
    }

    .grid-header {
        padding: 0 1.05rem 0.65rem;
        border-bottom: 1px solid rgba(36, 19, 7, 0.35);
    }

    .sortable {
        display: inline-flex;
        align-items: center;
        gap: 0.3rem;
        background: none;
        border: none;
        padding: 0;
        cursor: pointer;
        text-align: left;
        font-family: var(--font-cinzel);
        font-size: var(--text-size);
        font-weight: 700;
        line-height: 1.2;
        text-transform: uppercase;
        letter-spacing: 0.05em;
        color: var(--header-ink) !important;
        -webkit-text-fill-color: var(--header-ink);
        opacity: 1;
        white-space: nowrap;
    }

    .sortable.align-right {
        justify-content: flex-end;
        text-align: right;
    }

    .sortable:hover,
    .sortable.active-sort {
        color: var(--header-active) !important;
        -webkit-text-fill-color: var(--header-active);
    }

    .sort-arrow {
        display: inline-block;
        min-width: 0.75rem;
    }

    .col-asset {
        display: flex;
        align-items: center;
        gap: 0.75rem;
        min-width: 0;
    }

    .asset-name,
    .col-shares,
    .col-price,
    .col-payout {
        font-family: var(--font-cinzel);
        font-size: var(--text-size);
        font-weight: 700;
        line-height: 1.2;
        font-variant-numeric: tabular-nums;
        white-space: nowrap;
    }

    .asset-name {
        color: var(--row-ink);
        overflow: hidden;
        text-overflow: ellipsis;
    }

    .col-shares {
        color: var(--row-ink);
    }

    .col-price {
        display: flex;
        align-items: center;
        gap: 0.35rem;
        color: var(--row-muted);
    }

    .col-price .current {
        color: var(--row-gold);
    }

    .col-value,
    .col-yield {
        display: flex;
        align-items: center;
        font-family: var(--font-cinzel);
        font-size: var(--text-size);
        font-weight: 700;
    }

    .col-value {
        justify-content: flex-start;
    }

    .col-yield {
        justify-content: flex-end;
    }

    .col-payout {
        color: var(--row-ink);
    }

    .positive-text {
        color: #6ee7b7;
    }

    .negative-text {
        color: #fca5a5;
    }

    .col-yield.negative-text :global(.emblem) {
        color: #7a120d;
    }

    .load-more-sentinel {
        display: flex;
        justify-content: center;
        padding-top: 0.75rem;
    }

    .load-more-btn {
        background: rgba(43, 24, 10, 0.9);
        color: #f8ead2;
        border: 1.5px solid rgba(212, 175, 55, 0.45);
        border-radius: 8px;
        padding: 0.55rem 1.25rem;
        font-family: var(--font-cinzel);
        font-size: 0.85rem;
        font-weight: 700;
        letter-spacing: 0.05em;
        cursor: pointer;
        transition: border-color 0.15s ease, transform 0.15s ease;
    }

    .load-more-btn:hover {
        border-color: rgba(245, 208, 97, 0.85);
        transform: translateY(-1px);
    }

    @media (max-width: 900px) {
        .grid-header {
            display: none;
        }

        .holdings-grid :global(.holding-row) {
            grid-template-columns: 1fr auto;
            gap: 0.65rem;
            padding: 1rem;
        }

        .col-yield {
            justify-content: flex-start;
        }
    }
</style>