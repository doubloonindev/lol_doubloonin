<script lang="ts">
    import type { PageData, ActionData } from "./$types";

    import ChampionHeader from "$lib/features/champions/details/ChampionHeader.svelte";
    import TradeTerminal from "$lib/features/champions/details/TradeTerminal.svelte";
    import ChampionStats from "$lib/features/champions/details/ChampionStats.svelte";
    import TopContributors from "$lib/features/champions/details/TopContributors.svelte";
    import GuestUpgradeModal from "$lib/features/auth/GuestUpgradeModal.svelte";
    import OneChart from "$lib/features/champions/details/OneChart.svelte";

    let { data, form }: { data: PageData; form: ActionData } = $props();

    let champ = $state(data.champion);
    let userBalance = $state(data.userFinance.balance);
    let sharesOwned = $state(data.userFinance.sharesOwned);
    let isLoggedIn = $derived(data.userFinance.isLoggedIn);
    let showGuestModal = $state(false);

    $effect(() => {
        if (form?.success && form?.isGuest) {
            showGuestModal = true;
        }
    });
</script>

<GuestUpgradeModal bind:isOpen={showGuestModal} />

<div class="hero-background" style="background-image: url('{champ.splash}');">
    <div class="overlay"></div>
</div>

<div class="champion-details-container">
    <a href="/" class="back-button">← Back to Market</a>

    <ChampionHeader {champ} />
    <!-- <ChampionStats {champ} /> -->

    <div class="charts-container">
        <div class="chart-block">
            <OneChart 
                title="Market History"
                priceData={data.priceHistory} 
                payoutData={data.payoutHistory}
                priceColor="#d4af37"
                payoutColor="#9ca3af"
            />
        </div>
    </div>

        <TradeTerminal
        championId={champ.id}
        bind:price={champ.price}
        bind:userBalance
        bind:sharesOwned
        {isLoggedIn}
        {form}
    />

    <TopContributors players={champ.topPlayers} teams={champ.topTeams} />

</div>

<style>
    /* We keep the global page structure CSS here */
    :global(body) {
        background-color: #030712;
        margin: 0;
        color: #e5e7eb;
        font-family:
            system-ui,
            -apple-system,
            sans-serif;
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

    .champion-details-container {
        max-width: 1000px;
        margin: 0 auto;
        padding: 60px 20px;
    }

    .back-button {
        display: inline-block;
        margin-bottom: 40px;
        color: #d4af37;
        text-decoration: none;
        font-weight: bold;
        letter-spacing: 1px;
        text-transform: uppercase;
        border: 1px solid rgba(212, 175, 55, 0.3);
        padding: 10px 20px;
        border-radius: 8px;
        background: rgba(3, 7, 18, 0.6);
        backdrop-filter: blur(4px);
        transition: all 0.2s ease;
    }

    .back-button:hover {
        background: rgba(212, 175, 55, 0.2);
        color: #fce68a;
    }

    /* ✨ Chart Layout CSS */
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