<script lang="ts">
    import { getEveFactionSlug } from "$lib/types/eve";
    import type { ChestContributor } from "$lib/types/market";
    import Doubloon from "../pirate/Doubloon.svelte";
    import Parchment from "../pirate/Parchment.svelte";

    let {
        contributors = [],
        totalPending = 0,
        elapsedMs = 0,
        isClaimedZero = false,
        hasUnclaimedTradeSinceClaim = false,
        title = "Chest Contribution Breakdown",
        maxHeight = "340px",
        /** Pass owned categories e.g. ['lol_champion'] or ['eve_faction'] to gate escrow/settled rows */
        ownedCategories = [],
        /** Show insurgency/escrow rows even if no EVE faction is in ownedCategories */
        includeUnownedEscrow = false,
        /** Hide synthetic "Settled Positions" rows */
        hideSettled = true,
        /** Single-column card layout for placing inside FinancialOverview's grid */
        compact = false
    }: {
        contributors?: ChestContributor[];
        totalPending?: number;
        elapsedMs?: number;
        isClaimedZero?: boolean;
        hasUnclaimedTradeSinceClaim?: boolean;
        title?: string;
        maxHeight?: string;
        ownedCategories?: string[];
        includeUnownedEscrow?: boolean;
        hideSettled?: boolean;
        compact?: boolean;
    } = $props();

    type LiveContributor = ChestContributor & {
        liveAmount: number;
        isNegative: boolean;
        percent: number;
    };

    let hasOwnedEveFaction = $derived(
        ownedCategories.some((c) => c.includes("eve") || c.includes("faction"))
    );

    let items = $derived.by<LiveContributor[]>(() => {
        if (isClaimedZero && Math.abs(totalPending) < 0.01) {
            return [];
        }
        if (contributors.length === 0) {
            return [];
        }

        const mapped = contributors
            .filter((item) => {
                const sourceType = item.sourceType as string;
                if (item.id === "settled-positions") {
                    if (isClaimedZero || !hasUnclaimedTradeSinceClaim) {
                        return false;
                    }
                }
                if (sourceType === "escrow_payout") {
                    return includeUnownedEscrow || hasOwnedEveFaction;
                }
                if (hideSettled && sourceType === "settled") {
                    return false;
                }
                return true;
            })
            .map((item) => {
                const liveDelta =
                    item.sourceType === "daily_yield" && item.dailyRate
                        ? (item.dailyRate / 86400000) * elapsedMs
                        : 0;
                const liveAmount = Number(item.chestAmount ?? 0) + liveDelta;
                const isNegative =
                    liveAmount < -0.0001 ||
                    (Math.abs(liveAmount) <= 0.0001 && (item.dailyRate ?? 0) < 0);

                return {
                    ...item,
                    liveAmount,
                    isNegative,
                    percent: 0
                };
            })
            .filter(
                (item) => Math.abs(item.liveAmount) > 0.0001 || (item.dailyRate ?? 0) !== 0
            );

        const totalMagnitude = mapped.reduce((sum, item) => sum + Math.abs(item.liveAmount), 0);

        return mapped
            .map((item) => ({
                ...item,
                percent: totalMagnitude > 0.0001 ? (Math.abs(item.liveAmount) / totalMagnitude) * 100 : 0
            }))
            .sort((a, b) => b.liveAmount - a.liveAmount);
    });

    function getAssetHref(item: LiveContributor): string | null {
        if (item.id === "settled-positions") {
            return null;
        }

        if (item.id.startsWith("escrow-")) {
            return "/eve";
        }

        if (item.id.startsWith("holding-")) {
            if (item.category?.includes("lol")) {
                const alias = item.name.trim().replace(/\s+/g, "");
                return `/lol/${encodeURIComponent(alias)}`;
            }

            if (item.category === "eve_faction") {
                const slug = getEveFactionSlug(item.name);
                return slug ? `/eve/${encodeURIComponent(slug)}` : "/eve";
            }
        }

        return null;
    }

    function formatDbl(val: number, decimals = 2): string {
        return val.toLocaleString("en-US", {
            minimumFractionDigits: decimals,
            maximumFractionDigits: decimals
        });
    }

    function formatSignedDbl(val: number, decimals = 2): string {
        const normalized = Math.abs(val) < 0.0005 ? 0 : val;
        const sign = normalized > 0 ? "+" : normalized < 0 ? "-" : "+";
        return `${sign}${formatDbl(Math.abs(normalized), decimals)}`;
    }
</script>

{#if items.length > 0}
    <section class="chest-breakdown-wrap" class:compact aria-label={title}>
        <Parchment padding="md" variant={2} class="chest-parchment">
            <div class="breakdown-header">
                <h4 class="breakdown-title">{title}</h4>
                <span class="breakdown-count">
                    {items.length} {items.length === 1 ? "source" : "sources"}
                </span>
            </div>

            <div class="breakdown-grid" style:max-height={compact ? "none" : maxHeight}>
                {#snippet cardContent(item: LiveContributor)}
                    <div class="card-top">
                        <div class="name-block">
                            <span class="source-icon" aria-hidden="true">
                                {#if item.sourceType === "escrow_payout"}
                                    🏴‍☠️
                                {:else if item.id === "settled-positions"}
                                    📜
                                {:else if item.category?.includes("lol")}
                                    ⚔️
                                {:else}
                                    🚀
                                {/if}
                            </span>

                            <div class="name-stack">
                                <div class="name-line">
                                    <span class="source-name">
                                        {item.name}
                                    </span>
                                    {#if item.sourceType === "escrow_payout"}
                                        <span class="source-pill escrow">INSURGENCY</span>
                                    {/if}
                                </div>
                                {#if item.id === "settled-positions" && item.subtitle}
                                    <span class="row-subtitle">{item.subtitle}</span>
                                {/if}
                            </div>
                        </div>

                        <div class="coin-block" class:negative-coin={item.isNegative}>
                            <Doubloon
                                value={formatSignedDbl(item.liveAmount)}
                                size="sm"
                                surface="parchment"
                                ariaLabel={`${item.name}: ${formatSignedDbl(item.liveAmount)} DBL`}
                            />
                        </div>
                    </div>

                    <div class="card-bottom">
                        <div class="pct-bar-track">
                            <div
                                class="pct-bar-fill"
                                class:escrow={item.sourceType === "escrow_payout"}
                                class:negative={item.isNegative}
                                style="width: {Math.min(100, Math.max(2, Math.abs(item.percent)))}%"
                            ></div>
                        </div>

                        {#if Math.abs(totalPending) > 0.01}
                            <span class="source-pct" class:negative={item.isNegative}>
                                {item.percent.toFixed(1)}%
                            </span>
                        {/if}
                    </div>
                {/snippet}

                {#each items as item (item.id)}
                    {@const href = getAssetHref(item)}

                    {#if href}
                        <a
                            {href}
                            class="contributor-card card-link"
                            class:escrow-card={item.sourceType === "escrow_payout"}
                            class:negative-card={item.isNegative && item.sourceType !== "escrow_payout"}
                        >
                            {@render cardContent(item)}
                        </a>
                    {:else}
                        <article
                            class="contributor-card"
                            class:escrow-card={item.sourceType === "escrow_payout"}
                            class:negative-card={item.isNegative && item.sourceType !== "escrow_payout"}
                        >
                            {@render cardContent(item)}
                        </article>
                    {/if}
                {/each}
            </div>
        </Parchment>
    </section>
{/if}

<style>
    .chest-breakdown-wrap {
        width: 100%;
    }

    .chest-breakdown-wrap.compact,
    .chest-breakdown-wrap.compact :global(.chest-parchment) {
        display: flex;
        flex-direction: column;
        flex: 1;
        height: 100%;
    }

    .chest-breakdown-wrap.compact :global(.parchment-content) {
        display: flex;
        flex-direction: column;
        flex: 1;
    }

    .breakdown-header {
        display: flex;
        justify-content: space-between;
        align-items: baseline;
        gap: 12px;
        padding-bottom: 0.75rem;
        margin-bottom: 1.15rem;
        border-bottom: 2px solid rgba(74, 42, 16, 0.5);
    }

    .breakdown-title {
        margin: 0;
        font-family: 'Cinzel', 'IM Fell English', Georgia, serif;
        font-size: 1.05rem;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.1em;
        color: #2b180a;
    }

    .breakdown-count {
        font-family: 'IM Fell English', Georgia, serif;
        font-style: italic;
        font-size: 0.98rem;
        color: #4a2c14;
        font-variant-numeric: tabular-nums;
    }

    .breakdown-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
        gap: 1rem;
        overflow-y: auto;
        padding: 4px 6px 8px 2px;
    }

.chest-breakdown-wrap.compact .breakdown-grid {
    grid-template-columns: 1fr;
    align-content: start;
    overflow-y: visible;
    flex: 1;
}

.chest-breakdown-wrap.compact .contributor-card {
    align-self: start;
}

    .chest-breakdown-wrap.compact .row-subtitle {
        white-space: normal;
        line-height: 1.25;
    }

    /* Dark walnut/ironwood cards for high contrast on parchment */
    .contributor-card {
        background: rgba(29, 19, 12, 0.9);
        border: 1.5px solid rgba(212, 175, 55, 0.35);
        border-radius: 8px;
        padding: 0.9rem 1.05rem;
        display: flex;
        flex-direction: column;
        gap: 0.65rem;
        min-width: 0;
        box-shadow:
            inset 0 1px 0 rgba(248, 234, 206, 0.08),
            0 6px 14px rgba(24, 12, 4, 0.38);
    }

    .contributor-card.escrow-card {
        background: rgba(15, 36, 27, 0.92);
        border-color: rgba(52, 211, 153, 0.45);
    }

    .contributor-card.negative-card {
        background: rgba(46, 16, 15, 0.92);
        border-color: rgba(248, 113, 113, 0.45);
    }

    .card-top {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 0.75rem;
    }

    .name-block {
        display: flex;
        align-items: flex-start;
        gap: 0.6rem;
        min-width: 0;
        flex: 1;
    }

    .source-icon {
        font-size: 1.15rem;
        line-height: 1.2;
        flex-shrink: 0;
        margin-top: 0.1rem;
    }

    .name-stack {
        display: flex;
        flex-direction: column;
        gap: 0.25rem;
        min-width: 0;
    }

    .name-line {
        display: flex;
        align-items: center;
        gap: 0.45rem;
        flex-wrap: wrap;
    }

    .source-name {
        font-family: 'IM Fell English', Georgia, serif;
        font-weight: 700;
        font-size: 1.08rem;
        color: #f8ead2;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
    }

    .source-pill.escrow {
        font-family: 'Cinzel', 'IM Fell English', Georgia, serif;
        font-size: 0.64rem;
        font-weight: 700;
        letter-spacing: 0.07em;
        padding: 0.14rem 0.48rem;
        border-radius: 999px;
        background: rgba(16, 185, 129, 0.2);
        color: #6ee7b7;
        border: 1px solid rgba(52, 211, 153, 0.45);
        flex-shrink: 0;
    }

    .row-subtitle {
        font-family: 'IM Fell English', Georgia, serif;
        font-style: italic;
        font-size: 0.9rem;
        color: #d6be96;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
    }

    .coin-block {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 0.2rem;
        flex-shrink: 0;
    }

    .negative-coin :global(.emblem) {
        color: #7a120d;
    }

    .source-pct {
        font-family: 'Cinzel', 'IM Fell English', Georgia, serif;
        font-size: 0.8rem;
        font-weight: 700;
        color: #e5be63;
        font-variant-numeric: tabular-nums;
        white-space: nowrap;
        flex-shrink: 0;
    }

    .source-pct.negative {
        color: #fca5a5;
    }

    .card-bottom {
        display: flex;
        align-items: center;
        gap: 0.65rem;
    }

    .pct-bar-track {
        flex: 1;
        height: 6px;
        background: rgba(248, 234, 206, 0.14);
        border-radius: 999px;
        overflow: hidden;
    }

    .pct-bar-fill {
        height: 100%;
        background: #d99b26;
        border-radius: 999px;
        transition: width 0.25s ease;
    }

    .pct-bar-fill.escrow {
        background: #34d399;
    }

    .pct-bar-fill.negative {
        background: #f87171;
    }

    .card-link {
        text-decoration: none;
        color: inherit;
        cursor: pointer;
        transition: transform 0.14s ease, border-color 0.14s ease, box-shadow 0.14s ease;
    }

    .card-link:hover {
        transform: translateY(-2px);
        border-color: rgba(245, 208, 97, 0.72);
        box-shadow:
            inset 0 1px 0 rgba(248, 234, 206, 0.14),
            0 10px 18px rgba(18, 9, 3, 0.5);
    }

    .card-link:focus-visible {
        outline: 2px solid #e5be63;
        outline-offset: 2px;
    }
</style>