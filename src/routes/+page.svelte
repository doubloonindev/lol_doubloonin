<script lang="ts">
    import { onMount, tick } from "svelte";
    import ChampionCard from "$lib/features/champions/home/ChampionCard.svelte";
    import type { PageData } from "./$types";

    let { data }: { data: PageData } = $props();

    let searchQuery = $state("");

    let activeLadderId = $state("");
    let activeProId = $state("");
    let activeMobileId = $state(""); // ✨ NEW: Tracker for the mobile list

    let ladderDistances = $state<Record<string, number>>({});
    let proDistances = $state<Record<string, number>>({});
    let mobileDistances = $state<Record<string, number>>({}); // ✨ NEW

    let filteredLadder = $derived(
        data.ladderChamps.filter((c) =>
            c.name.toLowerCase().includes(searchQuery.toLowerCase()),
        ),
    );

    let filteredPro = $derived(
        data.proChamps.filter((c) =>
            c.name.toLowerCase().includes(searchQuery.toLowerCase()),
        ),
    );

    // ✨ NEW: Combine both arrays and sort by highest payout for the mobile view
    let combinedChamps = $derived(
        [...data.ladderChamps, ...data.proChamps]
            .sort((a, b) => b.payout - a.payout)
            .filter((c) =>
                c.name.toLowerCase().includes(searchQuery.toLowerCase()),
            ),
    );

    // ✨ NEW: The Search Watcher
    $effect(() => {
        // By referencing searchQuery here, this effect fires on every keystroke
        const q = searchQuery;

        // tick() waits for Svelte to finish rendering the filtered DOM
        tick().then(() => {
            // If they are actively typing, snap the window to the top
            if (q.length > 0) {
                window.scrollTo({ top: 0, behavior: "auto" });
            }
            // Force the math to recalculate so the top result fades in and highlights!
            handleScroll();
        });
    });

    function handleScroll() {
        const targetY = window.innerHeight / 2 + 80;

        const processColumn = (containerClass: string) => {
            const cards = document.querySelectorAll(
                `.${containerClass} [data-id]`,
            );
            let closestId = "";
            let minDistance = Infinity;
            const newDistances: Record<string, number> = {};

            cards.forEach((card) => {
                const rect = card.getBoundingClientRect();
                const cardCenter = rect.top + rect.height / 2;
                const dist = Math.abs(targetY - cardCenter);
                const id = card.getAttribute("data-id") || "";

                newDistances[id] = dist;

                if (dist < minDistance) {
                    minDistance = dist;
                    closestId = id;
                }
            });

            return {
                activeId: minDistance < 120 ? closestId : "",
                distances: newDistances,
            };
        };

        const ladderResult = processColumn("ladder-list");
        activeLadderId = ladderResult.activeId;
        ladderDistances = ladderResult.distances;

        const proResult = processColumn("pro-list");
        activeProId = proResult.activeId;
        proDistances = proResult.distances;

        // ✨ NEW: Process the mobile single column
        const mobileResult = processColumn("mobile-list");
        activeMobileId = mobileResult.activeId;
        mobileDistances = mobileResult.distances;
    }

    onMount(() => {
        handleScroll();
    });
</script>

<svelte:window onscroll={handleScroll} />

<div class="column-label ladder-label desktop-only">
    <span class="label-accent">⬡</span>
    Top Ladder
</div>

<div class="column-label pro-label desktop-only">
    Top Pro
    <span class="label-accent">⬡</span>
</div>

<div class="market-dashboard">
    <div class="fixed-center-hub">
        <h1>Champion Market</h1>
        <input
            type="text"
            placeholder="Search champions..."
            bind:value={searchQuery}
            class="search-bar"
        />
    </div>

    <div class="split-view desktop-only">
        <div class="side-list ladder-list">
            <div class="champ-list">
                {#each filteredLadder as champ (champ.id)}
                    <ChampionCard
                        id={champ.id}
                        name={champ.name}
                        picture={champ.image}
                        score={champ.score}
                        payout={champ.payout}
                        isActive={activeLadderId === champ.id}
                        distance={ladderDistances[champ.id] ?? 500}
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
                        score={champ.score}
                        payout={champ.payout}
                        isPro={true}
                        isActive={activeProId === champ.id}
                        distance={proDistances[champ.id] ?? 500}
                    />
                {/each}
            </div>
        </div>
    </div>

    <div class="mobile-view mobile-only">
        <div class="mobile-list">
            <div class="champ-list">
                {#each combinedChamps as champ (champ.id)}
                    <ChampionCard
                        id={champ.id}
                        name={champ.name}
                        picture={champ.image}
                        score={champ.score}
                        payout={champ.payout}
                        isActive={activeMobileId === champ.id}
                        distance={mobileDistances[champ.id] ?? 500}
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

    .column-label {
        position: fixed;
        top: 20px;
        z-index: 60;
        font-size: 1.2rem;
        font-weight: bold;
        text-transform: uppercase;
        letter-spacing: 2px;
        color: #d4af37;
        background: rgba(3, 7, 18, 0.7);
        backdrop-filter: blur(8px);
        padding: 10px 20px;
        border-radius: 8px;
        border: 1px solid rgba(212, 175, 55, 0.3);
        display: flex;
        align-items: center;
        gap: 10px;
        pointer-events: none;
    }

    .label-accent {
        color: rgba(212, 175, 55, 0.5);
        font-size: 0.9rem;
    }

    .ladder-label {
        left: 5%;
    }
    .pro-label {
        right: 5%;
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
        padding: 40px;
        border-radius: 20px;
        pointer-events: auto;
    }

    .fixed-center-hub h1 {
        font-size: 2.5rem;
        margin-top: 0;
        margin-bottom: 25px;
        color: #ffffff;
    }

    .search-bar {
        width: 100%;
        padding: 15px 20px;
        font-size: 1.1rem;
        border-radius: 30px;
        border: 2px solid #3b82f6;
        background-color: #1f2937;
        color: white;
        outline: none;
    }

    .search-bar:focus {
        border-color: #60a5fa;
        box-shadow: 0 0 20px rgba(59, 130, 246, 0.3);
    }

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

    /* ✨ NEW: Mobile view styling */
    .mobile-view {
        display: none; /* Hidden by default on large screens */
        padding: 0 5%;
        pointer-events: auto;
    }

    .mobile-list {
        width: 100%;
        max-width: 400px;
        margin: 0 auto;
    }

    /* ✨ NEW: Responsive breakpoints */
    @media (max-width: 768px) {
        .desktop-only {
            display: none !important;
        }
        .mobile-only {
            display: block !important;
        }
        .fixed-center-hub {
            /* Adjust the header up slightly for mobile */
            top: 15%;
        }
    }
</style>
