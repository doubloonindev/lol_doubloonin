<script lang="ts">
    import { untrack, type Snippet } from 'svelte';
    import type { MarketAsset, UserFinance, DataPoint } from '$lib/types/market';

    import AssetHeader from '$lib/features/market/AssetHeader.svelte';
    import TradeTerminal from '$lib/features/market/TradeTerminal.svelte';
    import OneChart from '$lib/features/market/OneChart.svelte';
    import GuestUpgradeModal from '$lib/features/auth/GuestUpgradeModal.svelte';

    interface Props {
        asset: MarketAsset;
        userFinance: UserFinance;
        priceHistory: DataPoint[];
        payoutHistory: DataPoint[];
        priceKey?: string;
        payoutKey?: string;
        form?: { success?: boolean; isGuest?: boolean; [key: string]: any } | null;

        // Navigation & visual customization
        eyebrow?: string;
        backHref?: string;
        backLabel?: string;
        chartTitle?: string;
        priceColor?: string;
        payoutColor?: string;

       avatar: Snippet;
        headerExtra?: Snippet;
        aboveChart?: Snippet;
        terminalExtra?: Snippet;
        belowTerminal?: Snippet;
    }

    let {
        asset,
        userFinance,
        priceHistory,
        payoutHistory,
        priceKey = 'price',
        payoutKey = 'payout',
        form = null,
        eyebrow,
        backHref = '/',
        backLabel = '← Back to Market',
        chartTitle = 'Market History',
        priceColor,
        payoutColor = '#9ca3af',
        avatar,
        headerExtra,
        aboveChart,
        terminalExtra,
        belowTerminal
    }: Props = $props();

    // Accent falls back to asset theme color, then default Doubloon gold
    let accent = $derived(priceColor ?? asset.accentColor ?? '#d4af37');
    let resolvedEyebrow = $derived(
        eyebrow ?? (asset.game === 'lol' ? 'League of Legends' : 'EVE Online')
    );

    let currentPrice = $state(untrack(() => asset.price));
    let userBalance = $state(untrack(() => userFinance.balance));
    let sharesOwned = $state(untrack(() => userFinance.sharesOwned));
    let avgBuyPrice = $state(untrack(() => userFinance.avgBuyPrice ?? null));
    let isLoggedIn = $derived(userFinance.isLoggedIn);
    let showGuestModal = $state(false);

    $effect(() => {
        currentPrice = asset.price;
        userBalance = userFinance.balance;
        sharesOwned = userFinance.sharesOwned;
        avgBuyPrice = userFinance.avgBuyPrice ?? null;
    });

    $effect(() => {
        if (form?.success && form?.isGuest) {
            showGuestModal = true;
        }
    });
</script>

<GuestUpgradeModal bind:isOpen={showGuestModal} />

<div class="hero-background" style="background-image: url('{asset.splashUrl}');">
    <div class="overlay"></div>
</div>

<div class="asset-details-container" style="--accent: {accent};">
    <AssetHeader
        title={asset.name}
        eyebrow={resolvedEyebrow}
        {backHref}
        {backLabel}
        {avatar}
        extra={headerExtra}
    />

    <!-- Optional stats bar above the chart -->
    {#if aboveChart}
        {@render aboveChart()}
    {/if}

    <div class="charts-container">
        <div class="chart-block">
            <OneChart
                //title={chartTitle}
                priceData={priceHistory}
                payoutData={payoutHistory}
                {priceKey}
                {payoutKey}
                priceColor={accent}
                {payoutColor}
                {currentPrice}
            />
        </div>
    </div>

    <TradeTerminal
        assetId={asset.id}
        game={asset.game}
        bind:price={currentPrice}
        bind:userBalance
        bind:sharesOwned
        bind:avgBuyPrice
        metrics={asset.metrics}
        extraStatus={terminalExtra}
        {isLoggedIn}
        {form}
    />

    <!-- Game-specific footer panels (TopContributors for LoL, Warzone/Escrow breakdown for EVE) -->
    {#if belowTerminal}
        {@render belowTerminal()}
    {/if}
</div>

<style>
    :global(body) {
        background-color: #030712;
        margin: 0;
        color: #e5e7eb;
        font-family: system-ui, -apple-system, sans-serif;
    }

    .hero-background {
        position: fixed;
        top: 0;
        left: 0;
        width: 100vw;
        height: 100vh;
        background-size: cover;
        background-position: center top;
        z-index: -1;
    }

    .overlay {
        position: absolute;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background: linear-gradient(
            to bottom,
            rgba(3, 7, 18, 0.4) 0%,
            rgba(3, 7, 18, 0.95) 60%,
            rgba(3, 7, 18, 1) 100%
        );
    }

    .asset-details-container {
        max-width: 1000px;
        margin: 0 auto;
        padding: 60px 20px;
    }

    .charts-container {
        display: flex;
        flex-direction: column;
        margin: 40px 0;
    }

    .chart-block {
        display: flex;
        flex-direction: column;
        width: 100%;
    }
</style>