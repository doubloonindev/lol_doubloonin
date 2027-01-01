<!-- src/routes/pirate/[username]/+page.svelte -->
<script lang="ts">
    import type { PageData } from "./$types";
    import Parchment from "$lib/components/pirate/Parchment.svelte";
    import Doubloon from "$lib/components/pirate/Doubloon.svelte";
    import PortfolioList from "$lib/features/profile/PortfolioList.svelte";
    import { formatDoubloons } from "$lib/utils/format";

    let { data }: { data: PageData } = $props();
    let trader = $derived(data.trader);

    let dailyYieldFormatted = $derived(
        `${trader.dailyYield >= 0 ? "+" : ""}${formatDoubloons(trader.dailyYield)}`
    );
</script>

<svelte:head>
    <title>{trader.displayName} • Doubloon</title>
</svelte:head>

<div class="profile-container">
    <!-- Public Captain Header -->
    <Parchment padding="sm" variant={1} class="section-parchment">
        <header class="captain-header">
            <div class="captain-identity">
                {#if trader.avatarUrl}
                    <img
                        src={trader.avatarUrl}
                        alt={trader.displayName}
                        class="captain-avatar"
                    />
                {:else}
                    <div class="captain-avatar fallback" aria-hidden="true">
                        {trader.displayName.slice(0, 1).toUpperCase()}
                    </div>
                {/if}

                <div class="captain-meta">
                    <span class="eyebrow">Public Captain Ledger</span>
                    <h1>{trader.displayName}</h1>
                    {#if trader.currentStreak > 0}
                        <span class="streak-pill">
                            🔥 {trader.currentStreak}-day trading streak
                        </span>
                    {/if}
                </div>
            </div>

            {#if trader.isSelf}
                <a href="/me" class="self-link">Manage My Ship →</a>
            {/if}
        </header>
    </Parchment>

    <!-- Read-Only Headline Stats -->
    <Parchment padding="md" variant={2} class="section-parchment">
        <div class="stats-grid">
            <div class="stat-item">
                <Doubloon
                    value={formatDoubloons(trader.netWorth)}
                    label="Net Worth"
                    size="lg"
                    variant={1}
                    surface="parchment"
                />
            </div>

            <div class="stat-item">
                <Doubloon
                    value={formatDoubloons(trader.portfolioValue)}
                    label="Holdings Value"
                    size="md"
                    variant={2}
                    surface="parchment"
                />
            </div>

            <div class="stat-item">
                <Doubloon
                    value={formatDoubloons(trader.balance)}
                    label="Liquid Doubloons"
                    size="md"
                    variant={3}
                    surface="parchment"
                />
            </div>

            <div class="stat-item" class:negative-yield={trader.dailyYield < 0}>
                <Doubloon
                    value={dailyYieldFormatted}
                    label="Daily Yield"
                    size="md"
                    variant={4}
                    surface="parchment"
                />
            </div>
        </div>
    </Parchment>

    <!-- Public Holdings (reuses /me's PortfolioList with shares & avg buy price) -->
    <section class="ledger-section">
        {#if trader.portfolio.length > 0}
            <PortfolioList portfolio={trader.portfolio} title="Cargo Hold" />
        {:else}
            <Parchment padding="md" variant={3}>
                <p class="empty-hold">This captain currently holds no active positions.</p>
            </Parchment>
        {/if}
    </section>
</div>

<style>
    :global(body) {
        background-color: #030712;
        margin: 0;
        color: #e5e7eb;
        font-family: 'IM Fell English', Georgia, serif;
    }

    .profile-container {
        max-width: 1200px;
        margin: 0 auto;
        padding: 40px 20px 80px 20px;
        display: flex;
        flex-direction: column;
        gap: 2rem;
    }

    .captain-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 1.25rem;
        flex-wrap: wrap;
        padding: 0.35rem 0.5rem;
    }

    .captain-identity {
        display: flex;
        align-items: center;
        gap: 1.15rem;
        min-width: 0;
    }

    .captain-avatar {
        width: 72px;
        height: 72px;
        border-radius: 50%;
        object-fit: cover;
        border: 3px solid #8e6b29;
        box-shadow:
            0 0 0 2px #2b180a,
            0 6px 14px rgba(24, 12, 4, 0.45);
        flex-shrink: 0;
    }

    .captain-avatar.fallback {
        display: grid;
        place-items: center;
        background: linear-gradient(135deg, #3b2312, #1d1007);
        color: #f5cf76;
        font-family: 'Pirata One', Georgia, serif;
        font-size: 2rem;
    }

    .captain-meta {
        display: flex;
        flex-direction: column;
        gap: 0.2rem;
        min-width: 0;
    }

    .eyebrow {
        font-family: 'EB Garamond', Georgia, serif;
        font-size: 0.8rem;
        font-weight: 700;
        letter-spacing: 0.1em;
        text-transform: uppercase;
        color: #7a5228;
    }

    .captain-meta h1 {
        margin: 0;
        font-family: 'Pirata One', Georgia, serif;
        font-size: clamp(1.85rem, 3.5vw, 2.5rem);
        font-weight: 400;
        line-height: 1.05;
        color: #2b180a;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .streak-pill {
        display: inline-flex;
        align-items: center;
        width: fit-content;
        margin-top: 0.15rem;
        padding: 0.15rem 0.6rem;
        border-radius: 999px;
        background: rgba(58, 34, 16, 0.12);
        border: 1px solid rgba(122, 82, 40, 0.35);
        font-family: 'EB Garamond', Georgia, serif;
        font-size: 0.9rem;
        font-weight: 700;
        color: #4a2a10;
    }

    .self-link {
        font-family: 'EB Garamond', Georgia, serif;
        font-size: 0.95rem;
        font-weight: 700;
        color: #f8ead2;
        background: rgba(29, 19, 12, 0.92);
        border: 1.5px solid rgba(212, 175, 55, 0.55);
        padding: 0.5rem 1rem;
        border-radius: 6px;
        text-decoration: none;
        transition: transform 0.15s ease, border-color 0.15s ease;
    }

    .self-link:hover {
        transform: translateY(-1px);
        border-color: rgba(245, 208, 97, 0.9);
    }

    .stats-grid {
        display: grid;
        grid-template-columns: repeat(4, minmax(0, 1fr));
        gap: 1.25rem;
        align-items: center;
        justify-items: center;
        padding: 0.5rem 0;
    }

    .stat-item {
        display: flex;
        justify-content: center;
    }

    .negative-yield :global(.emblem) {
        color: #7a120d;
    }

    .ledger-section {
        width: 100%;
    }

    .empty-hold {
        margin: 0.75rem 0;
        text-align: center;
        font-family: 'EB Garamond', Georgia, serif;
        font-style: italic;
        font-size: 1.05rem;
        color: #543218;
    }

    @media (max-width: 780px) {
        .stats-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
        }
    }
</style>