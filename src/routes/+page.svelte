<script lang="ts">
    import { onMount } from "svelte";
    import ChampionCard from "$lib/features/champions/ChampionCard.svelte";
    import {
        mockLadderChamps,
        mockProChamps,
    } from "$lib/features/champions/mock-data";
    import SearchBar from "$lib/features/champions/SearchBar.svelte";

    let searchQuery = $state("");

    let activeLadderId = $state("");
    let activeProId = $state("");

    let filteredLadder = $derived(
        mockLadderChamps.filter((c) =>
            c.name.toLowerCase().includes(searchQuery.toLowerCase()),
        ),
    );

    let filteredPro = $derived(
        mockProChamps.filter((c) =>
            c.name.toLowerCase().includes(searchQuery.toLowerCase()),
        ),
    );

    function handleScroll() {
        const targetY = window.innerHeight / 2 + 80;

        const findClosest = (containerClass: string) => {
            const cards = document.querySelectorAll(
                `.${containerClass} [data-id]`,
            );
            let closestId = "";
            let minDistance = Infinity;

            cards.forEach((card) => {
                const rect = card.getBoundingClientRect();
                const cardCenter = rect.top + rect.height / 2;
                const distance = Math.abs(targetY - cardCenter);

                if (distance < minDistance) {
                    minDistance = distance;
                    closestId = card.getAttribute("data-id") || "";
                }
            });

            return minDistance < 120 ? closestId : "";
        };

        activeLadderId = findClosest("ladder-list");
        activeProId = findClosest("pro-list");
    }

    onMount(() => {
        handleScroll();
    });
</script>

<svelte:window onscroll={handleScroll} />

<div class="market-dashboard">
    <div class="fixed-center-hub">
        <h1>Champion Market</h1>

        <SearchBar bind:value={searchQuery} />
    </div>

    <div class="split-view">
        <div class="side-list ladder-list">
            <div class="champ-list">
                {#each filteredLadder as champ (champ.id)}
                    <ChampionCard
                        id={champ.id}
                        name={champ.name}
                        picture={champ.image}
                        price={champ.price}
                        payout={champ.trend}
                        isActive={activeLadderId === champ.id}
                    />
                {/each}
            </div>
        </div>

        <div class="side-list pro-list">
            <div class="champ-list">
                {#each filteredPro as champ (champ.id)}
                    <ChampionCard
                        id={champ.id}
                        name={champ.name}
                        picture={champ.image}
                        price={champ.price}
                        payout={champ.trend}
                        isPro={true}
                        isActive={activeProId === champ.id}
                    />
                {/each}
            </div>
        </div>
    </div>
</div>

<style>
    :global(body) {
        background-color: #030712;
        margin: 0;
    }

    .market-dashboard {
        max-width: 1800px;
        margin: 0 auto;
        font-family:
            system-ui,
            -apple-system,
            sans-serif;
        color: #e5e7eb;
        padding-top: 50vh;
        padding-bottom: 50vh;
    }

    .fixed-center-hub {
        position: fixed;
        top: 20%;
        left: 50%;
        transform: translate(-50%, -50%);
        width: 100%;
        max-width: 500px;
        z-index: 50;
        text-align: center;
        background-color: rgba(3, 7, 18, 0.85);
        backdrop-filter: blur(16px);
        padding: 40px;
        border-radius: 20px;
        border: 1px solid #1f2937;
        pointer-events: auto;
    }

    .fixed-center-hub h1 {
        font-size: 2.5rem;
        margin-top: 0;
        margin-bottom: 25px;
        color: #ffffff;
    }

    /* ✨ REMOVED: .search-bar and .search-bar:focus styles from here */

    .split-view {
        display: flex;
        justify-content: space-between;
        padding: 0 5%;
        pointer-events: none;
    }

    .side-list {
        width: 100%;
        max-width: 350px;
        pointer-events: auto;
    }

    .champ-list {
        display: flex;
        flex-direction: column;
        gap: 15px;
    }
</style>
