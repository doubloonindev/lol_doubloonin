<script lang="ts">
    import ChampionCard from "$lib/features/lol/home/ChampionCard.svelte";
    import MarketArch from "$lib/features/lol/home/MarketArch.svelte";
    import SearchBar from "$lib/features/lol/home/SearchBar.svelte";
    import MarketMovers from "$lib/features/lol/home/MarketMovers.svelte";
    // import LiveMatchFeed from "$lib/features/lol/home/LiveMatchFeed.svelte";
    import type { PageData } from "./$types";
    import GlobalTopContributors from "$lib/features/lol/home/GlobalTopContributors.svelte";

    let { data }: { data: PageData } = $props();

    let searchQuery = $state("");

    let positiveChamps = $derived(
        data.marketChamps.filter((c) => (c.payout ?? 0) >= 0)
    );

    let negativeChamps = $derived(
        data.marketChamps.filter((c) => (c.payout ?? 0) < 0)
    );

    let searchResults = $derived(
        data.marketChamps.filter((c) =>
            searchQuery && (
                c.displayName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
                c.apiName?.toLowerCase().includes(searchQuery.toLowerCase())
            )
        )
    );
</script>

<div class="market-dashboard">
    <div class="dashboard-core">
        <h1>League of Legends</h1>

        <SearchBar bind:searchQuery={searchQuery} />

        {#if !searchQuery}
            <MarketMovers
                movers1D={data.movers1D}
                movers7D={data.movers7D}
                movers30D={data.movers30D}
            />

            <section class="wheels-stage" aria-label="Champion Payout Wheels">
                <MarketArch
                    champions={positiveChamps}
                    side="left"
                    pivotTop="42%"
                    inset="clamp(220px, 24vw, 380px)"
                />
                <MarketArch
                    champions={negativeChamps}
                    side="right"
                    pivotTop="58%"
                    inset="clamp(220px, 24vw, 380px)"
                />
            </section>
        {:else}
            <div class="search-results">
                {#each searchResults as champ (champ.id)}
                    <ChampionCard
                        {...champ}
                        isActive={false}
                        distance={0}
                    />
                {/each}

                {#if searchResults.length === 0}
                    <div class="empty-state">No crew members found.</div>
                {/if}
            </div>
        {/if}

        <GlobalTopContributors
            players={data.globalTopPlayers}
            teams={data.globalTopTeams}
        />
    </div>
</div>

<style>
    :global(body) {
        background-color: #050b14;
        background-image: radial-gradient(circle at 50% 0%, #101c2e 0%, #050b14 70%);
        margin: 0;
        min-height: 100vh;
    }

    .market-dashboard {
        position: relative;
        width: 100%;
        box-sizing: border-box;
        font-family: system-ui, -apple-system, sans-serif;
        color: #e5e7eb;
        padding: 40px 20px;
        display: flex;
        justify-content: center;
        align-items: flex-start;
        min-height: calc(100vh - 80px);
    }

    .dashboard-core {
        width: 100%;
        max-width: 1200px;
        text-align: center;
        margin-top: 2vh;
    }

    .dashboard-core h1 {
        font-size: 3rem;
        margin-top: 0;
        margin-bottom: 20px;
        color: #f1e0c6;
        font-family: Georgia, serif;
        letter-spacing: 2px;
        text-shadow: 2px 2px 4px rgba(0, 0, 0, 0.8);
    }

    .wheels-stage {
        position: relative;
        width: 100vw;
        margin-left: calc(50% - 50vw);
        height: 115vh;
        min-height: 820px;
        margin-top: 2rem;
        margin-bottom: 2rem;
    }

    .search-results {
        margin-top: 40px;
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(250px, 1fr));
        gap: 20px;
        text-align: left;
    }

    .empty-state {
        grid-column: 1 / -1;
        text-align: center;
        padding: 40px;
        color: #8d7b68;
        font-style: italic;
        font-size: 1.1rem;
    }

    @media (max-width: 1280px) {
        .wheels-stage {
            display: none;
        }
    }
</style>