<script lang="ts">
    import ChestContribution from "$lib/components/market/ChestContribution.svelte";
    import DailyStreak from "$lib/components/market/DailyStreak.svelte";
    import PayoutChest from "$lib/components/market/PayoutChest.svelte";
    import Parchment from "$lib/components/pirate/Parchment.svelte";
    import Doubloon from "$lib/components/pirate/Doubloon.svelte";
    import type { ChestContributor } from "$lib/types/market";

    let {
        netWorth = $bindable(),
        balance = $bindable(),
        dailyYield,
        pendingPayout = $bindable(),
        engagement = { current_streak: 0, last_action_date: null },
        hasTradedToday = false,
        chestContributors = [],
        ownedCategories = []
    }: {
        netWorth: number;
        balance: number;
        dailyYield: number;
        pendingPayout: number;
        engagement?: { current_streak: number; last_action_date: string | null };
        hasTradedToday?: boolean;
        chestContributors?: ChestContributor[];
        ownedCategories?: string[];
    } = $props();

    // --- Yield Ledger State ---
    let yieldPerMs = $derived(dailyYield / 86400000);
    let visualPendingPayout = $state(0);
    let elapsedSinceSyncMs = $state(0);

    let tickerStartPayout = $state(0);
    let tickerStartTime = $state(Date.now());

    // Optimistic post-claim contributor snapshot until SvelteKit's update() returns fresh server rows
    let optimisticContributors = $state<ChestContributor[] | null>(null);
    let activeContributors = $derived(optimisticContributors ?? chestContributors);

    // Re-anchor ticker whenever fresh server data arrives
    $effect(() => {
        void chestContributors;
        tickerStartPayout = pendingPayout;
        tickerStartTime = Date.now();
        elapsedSinceSyncMs = 0;
        visualPendingPayout = pendingPayout;
    });

    $effect(() => {
        if (dailyYield === 0) return;
        const ticker = setInterval(() => {
            const elapsedMs = Date.now() - tickerStartTime;
            elapsedSinceSyncMs = elapsedMs;
            visualPendingPayout = tickerStartPayout + elapsedMs * yieldPerMs;
        }, 50);
        return () => clearInterval(ticker);
    });

    // Mirrors claim_yield() SQL rules so the UI resets immediately with zero drift before load() finishes
    function buildPostClaimContributors(
        current: ChestContributor[],
        newPending: number
    ): ChestContributor[] {
        const activeHoldings = current.filter((item) => item.id.startsWith("holding-"));

        if (newPending <= 0.000001) {
            return activeHoldings.map((item) => ({
                ...item,
                chestAmount: 0
            }));
        }

        if (activeHoldings.length > 0) {
            const positiveHoldings = activeHoldings.filter(
                (item) => Number(item.chestAmount ?? 0) > 0
            );
            const posSum = positiveHoldings.reduce(
                (sum, item) => sum + Number(item.chestAmount ?? 0),
                0
            );

            if (posSum > 0) {
                return activeHoldings.map((item) => {
                    const oldVal = Number(item.chestAmount ?? 0);
                    return {
                        ...item,
                        chestAmount: oldVal > 0 ? newPending * (oldVal / posSum) : 0
                    };
                });
            }

            return activeHoldings.map((item, idx) => ({
                ...item,
                chestAmount: idx === 0 ? newPending : 0
            }));
        }

        // User has no active holdings, only sub-1 DBL residual dust
        const first = current[0];
        return first ? [{ ...first, chestAmount: newPending }] : [];
    }

    function handleClaimSuccess({ newPending }: { newPending: number }) {
        optimisticContributors = buildPostClaimContributors(chestContributors, newPending);
        tickerStartPayout = newPending;
        tickerStartTime = Date.now();
        elapsedSinceSyncMs = 0;
        visualPendingPayout = newPending;
    }

    function handleClaimComplete() {
        optimisticContributors = null;
    }

    // Single source of truth: Payout Chest always equals the exact live sum of active contributors
    let liveTotalFromContributors = $derived.by(() => {
        if (activeContributors.length === 0) return null;

        let sum = 0;
        for (const item of activeContributors) {
            const liveDelta =
                item.sourceType === "daily_yield" && item.dailyRate
                    ? (item.dailyRate / 86400000) * elapsedSinceSyncMs
                    : 0;
            sum += Number(item.chestAmount ?? 0) + liveDelta;
        }
        return sum;
    });

    let displayedPendingPayout = $derived(
        liveTotalFromContributors !== null ? liveTotalFromContributors : visualPendingPayout
    );

    let contributorCount = $derived(
        activeContributors.filter(
            (item) => Math.abs(Number(item.chestAmount ?? 0)) > 0.0001 || (item.dailyRate ?? 0) !== 0
        ).length
    );

    // --- Formatted Coin Readouts ---
    let formattedNetWorth = $derived(Math.round(netWorth).toLocaleString("en-US"));
    let formattedBalance = $derived(Math.round(balance).toLocaleString("en-US"));
</script>

<div class="financial-overview">
    <!-- Card 1: Total Net Worth -->
    <Parchment padding="md" variant={1} class="ledger-card">
        <div class="card-inner">
            <h3 class="card-heading">Total Stack</h3>
            <div class="coin-center">
                <Doubloon value={formattedNetWorth} label="DBL" size="md" surface="parchment" />
            </div>
            <p class="subtext">Liquid + Asset Value</p>
        </div>
    </Parchment>

    <!-- Card 2: Liquid Balance -->
    <Parchment padding="md" variant={2} class="ledger-card">
        <div class="card-inner">
            <h3 class="card-heading">Liquid Stack</h3>
            <div class="coin-center">
                <Doubloon value={formattedBalance} label="DBL" size="md" surface="parchment" />
            </div>
            <p class="subtext">Available to Trade</p>
        </div>
    </Parchment>

    <!-- Card 3: Payout Chest -->
    <PayoutChest
        pendingAmount={displayedPendingPayout}
        {dailyYield}
        bind:balance
        bind:netWorth
        onClaimSuccess={handleClaimSuccess}
        onClaimComplete={handleClaimComplete}
    />

    <!-- Card 4: Daily Streak -->
    <DailyStreak
        {engagement}
        {hasTradedToday}
        bind:balance
        bind:netWorth
    />

    <!-- Card 5: Chest Contribution Breakdown -->
    {#if contributorCount > 0}
        <ChestContribution
    contributors={activeContributors}
    totalPending={displayedPendingPayout}
    elapsedMs={elapsedSinceSyncMs}
    {ownedCategories}
    maxHeight="185px"
    compact
/>
    {/if}
</div>

<style>
    .financial-overview {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(290px, 1fr));
        gap: 1.5rem;
        margin-bottom: 2.5rem;
        align-items: stretch;
    }

    :global(.ledger-card) {
        display: flex;
        flex-direction: column;
    }

    :global(.ledger-card .parchment-content) {
        display: flex;
        flex-direction: column;
        flex: 1;
    }

    .card-inner {
        display: flex;
        flex-direction: column;
        flex: 1;
        gap: 0.75rem;
    }

    .card-heading {
        margin: 0;
        font-family: 'Cinzel', 'IM Fell English', Georgia, serif;
        font-size: 0.95rem;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.1em;
        color: #3a2210;
    }

    .coin-center {
        display: flex;
        justify-content: center;
        align-items: center;
        padding: 0.65rem 0 0.25rem;
    }

    .subtext {
        margin: 0.25rem 0 0;
        text-align: center;
        font-family: 'IM Fell English', Georgia, serif;
        font-style: italic;
        font-size: 1rem;
        color: #543218;
    }
</style>