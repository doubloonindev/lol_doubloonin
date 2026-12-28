<script lang="ts">
    import type { ChestContributor } from "$lib/types/market";
    import Doubloon from "../pirate/Doubloon.svelte";
    import Parchment from "../pirate/Parchment.svelte";
    import { getAssetHref as resolveAssetHref } from "$lib/utils/assets";
    import { formatDoubloons } from "$lib/utils/format";

    let {
        contributors = [],
        totalPending = 0,
        elapsedMs = 0,
        title = "Chest Breakdown",
        maxHeight = "185px",
        /** Kept optional for backwards compatibility with any other pages passing it */
        ownedCategories = [],
        /** Single-column card layout for placing inside FinancialOverview's grid */
        compact = false
    }: {
        contributors?: ChestContributor[];
        totalPending?: number;
        elapsedMs?: number;
        title?: string;
        maxHeight?: string;
        ownedCategories?: string[];
        compact?: boolean;
    } = $props();

    type LiveContributor = ChestContributor & {
        liveAmount: number;
        isNegative: boolean;
        isSettled: boolean;
        percent: number;
    };

    let items = $derived.by<LiveContributor[]>(() => {
        if (contributors.length === 0) {
            return [];
        }

        const mapped = contributors
            .map((item) => {
                const liveDelta =
                    item.sourceType === "daily_yield" && item.dailyRate
                        ? (item.dailyRate / 86400000) * elapsedMs
                        : 0;
                const liveAmount = Number(item.chestAmount ?? 0) + liveDelta;
                const isNegative =
                    liveAmount < -0.0001 ||
                    (Math.abs(liveAmount) <= 0.0001 && (item.dailyRate ?? 0) < 0);
                const isSettled = item.id.startsWith("settled-");

                return {
                    ...item,
                    liveAmount,
                    isNegative,
                    isSettled,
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
                percent:
                    totalMagnitude > 0.0001
                        ? (Math.abs(item.liveAmount) / totalMagnitude) * 100
                        : 0
            }))
            .sort((a, b) => b.liveAmount - a.liveAmount);
    });

    function getAssetHref(item: LiveContributor): string | null {
        if (item.id.startsWith("escrow-")) {
            return "/eve";
        }

        if (item.id.startsWith("holding-") || item.id.startsWith("settled-")) {
            return resolveAssetHref({
                name: item.name,
                category: item.category
            });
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
        const normalized = Math.abs(val) < 0.005 ? 0 : val;
        const sign = normalized > 0 ? "+" : normalized < 0 ? "-" : "+";
        return `${sign}${formatDbl(Math.abs(normalized), decimals)}`;
    }
</script>

{#snippet cardContent(item: LiveContributor)}
    <div class="card-top">
        <div class="name-block">
            <span class="source-icon" aria-hidden="true">
                {#if item.sourceType === "escrow_payout"}
                    🏴‍☠️
                {:else if item.isSettled}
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
                    {:else if item.isSettled}
                        <span class="source-pill settled">SOLD</span>
                    {/if}
                </div>
                {#if (item.isSettled || item.sourceType === "escrow_payout") && item.subtitle}
                    <span class="row-subtitle">{item.subtitle}</span>
                {/if}
            </div>
        </div>

        <div class="coin-block" class:negative-coin={item.isNegative}>
    <Doubloon
        value={formatDoubloons(item.liveAmount)}
        size="sm"
        surface="parchment"
        ariaLabel={`${item.name}: ${formatDoubloons(item.liveAmount)} DBL`}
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

{#if items.length > 0}
    <section class="chest-breakdown-wrap" class:compact aria-label={title}>
        <Parchment padding="md" variant={2} class="chest-parchment">
            <h4 class="breakdown-title">{title}</h4>

            <div class="breakdown-grid" style:max-height={maxHeight}>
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
        min-height: 0;
    }

    .breakdown-title {
        margin: 0 0 0.65rem;
        font-family:  Georgia, serif;
        font-size: 0.95rem;
        font-weight: 700;
        letter-spacing: 0.1em;
        color: #3a2210;
        flex-shrink: 0;
    }

    .breakdown-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
        gap: 0.55rem;
        overflow-y: auto;
        overscroll-behavior: contain;
        min-height: 0;
        padding: 2px 6px 4px 2px;
        scrollbar-width: thin;
        scrollbar-color: rgba(74, 42, 16, 0.55) rgba(74, 42, 16, 0.12);
    }

    .breakdown-grid::-webkit-scrollbar {
        width: 6px;
    }

    .breakdown-grid::-webkit-scrollbar-track {
        background: rgba(74, 42, 16, 0.12);
        border-radius: 999px;
    }

    .breakdown-grid::-webkit-scrollbar-thumb {
        background: rgba(74, 42, 16, 0.55);
        border-radius: 999px;
        border: 1px solid rgba(248, 234, 206, 0.25);
    }

    .breakdown-grid::-webkit-scrollbar-thumb:hover {
        background: rgba(74, 42, 16, 0.78);
    }

    .chest-breakdown-wrap.compact .breakdown-grid {
        grid-template-columns: 1fr;
        align-content: start;
        overflow-y: auto;
        flex: 1;
    }

    .chest-breakdown-wrap.compact .contributor-card {
        align-self: start;
    }

    .chest-breakdown-wrap.compact .row-subtitle {
        white-space: normal;
        line-height: 1.2;
    }

    /* Dark walnut/ironwood cards for high contrast on parchment */
    .contributor-card {
        background: rgba(29, 19, 12, 0.9);
        border: 1.5px solid rgba(212, 175, 55, 0.35);
        border-radius: 7px;
        padding: 0.55rem 0.75rem;
        display: flex;
        flex-direction: column;
        gap: 0.4rem;
        min-width: 0;
        box-shadow:
            inset 0 1px 0 rgba(248, 234, 206, 0.08),
            0 4px 10px rgba(24, 12, 4, 0.34);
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
        gap: 0.6rem;
    }

    .name-block {
        display: flex;
        align-items: center;
        gap: 0.5rem;
        min-width: 0;
        flex: 1;
    }

    .source-icon {
        font-size: 1rem;
        line-height: 1;
        flex-shrink: 0;
    }

    .name-stack {
        display: flex;
        flex-direction: column;
        gap: 0.15rem;
        min-width: 0;
    }

    .name-line {
        display: flex;
        align-items: center;
        gap: 0.4rem;
        flex-wrap: wrap;
    }

    .source-name {
        font-family: 'IM Fell English', Georgia, serif;
        font-weight: 700;
        font-size: 0.98rem;
        color: #f8ead2;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
    }

    .source-pill {
        font-family: Georgia, serif;
        font-size: 0.6rem;
        font-weight: 700;
        letter-spacing: 0.06em;
        padding: 0.1rem 0.42rem;
        border-radius: 999px;
        flex-shrink: 0;
    }

    .source-pill.escrow {
        background: rgba(16, 185, 129, 0.2);
        color: #6ee7b7;
        border: 1px solid rgba(52, 211, 153, 0.45);
    }

    .source-pill.settled {
        background: rgba(212, 175, 55, 0.18);
        color: #f2cf7d;
        border: 1px solid rgba(212, 175, 55, 0.45);
    }

    .row-subtitle {
        font-family: 'IM Fell English', Georgia, serif;
        font-style: italic;
        font-size: 0.84rem;
        color: #d6be96;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
    }

    .coin-block {
        display: flex;
        flex-direction: column;
        align-items: center;
        flex-shrink: 0;
    }

    .negative-coin :global(.emblem) {
        color: #7a120d;
    }

    .source-pct {
        font-family: Georgia, serif;
        font-size: 0.74rem;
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
        gap: 0.55rem;
    }

    .pct-bar-track {
        flex: 1;
        height: 5px;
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
        transform: translateY(-1px);
        border-color: rgba(245, 208, 97, 0.72);
        box-shadow:
            inset 0 1px 0 rgba(248, 234, 206, 0.14),
            0 6px 14px rgba(18, 9, 3, 0.45);
    }

    .card-link:focus-visible {
        outline: 2px solid #e5be63;
        outline-offset: 2px;
    }
</style>