<script lang="ts">
    import { enhance } from "$app/forms";
    import ChestContribution from "$lib/components/market/ChestContribution.svelte";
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
        hasUnclaimedTradeSinceClaim = false,
        chestContributors = [],
        ownedCategories = []
    }: {
        netWorth: number;
        balance: number;
        dailyYield: number;
        pendingPayout: number;
        engagement?: { current_streak: number; last_action_date: string | null };
        hasTradedToday?: boolean;
        hasUnclaimedTradeSinceClaim?: boolean;
        chestContributors?: ChestContributor[];
        ownedCategories?: string[];
    } = $props();

    // --- Yield Ledger State ---
    let yieldPerMs = $derived(dailyYield / 86400000);
    let visualPendingPayout = $state(0);
    let isProcessing = $state(false);
    let claimMessage = $state("");
    let elapsedSinceSyncMs = $state(0);
    let claimedAtMs = $state<number | null>(null);

    let tickerStartPayout = $state(0);
    let tickerStartTime = $state(Date.now());

    $effect(() => {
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

    // Reconcile Pending Ledger with live contributor sum for small (< 0.05) residual gaps
    let liveTotalFromContributors = $derived.by(() => {
        if (chestContributors.length === 0) return null;

        let sum = 0;
        for (const item of chestContributors) {
            const liveDelta =
                item.sourceType === "daily_yield" && item.dailyRate
                    ? (item.dailyRate / 86400000) * elapsedSinceSyncMs
                    : 0;
            sum += Number(item.chestAmount ?? 0) + liveDelta;
        }
        return sum;
    });

    let displayedPendingPayout = $derived(
        liveTotalFromContributors !== null &&
            Math.abs(liveTotalFromContributors - visualPendingPayout) < 0.05
            ? liveTotalFromContributors
            : visualPendingPayout
    );

    let contributorCount = $derived.by(() => {
        if (claimedAtMs !== null && Math.abs(displayedPendingPayout) < 0.01) {
            return 0;
        }
        return chestContributors.filter((item) => {
            if (item.id === "settled-positions" && (claimedAtMs !== null || !hasUnclaimedTradeSinceClaim)) {
                return false;
            }
            return Math.abs(Number(item.chestAmount ?? 0)) > 0.0001 || (item.dailyRate ?? 0) !== 0;
        }).length;
    });

    // --- Formatted Coin Readouts ---
    let formattedNetWorth = $derived(netWorth.toLocaleString("en-US"));
    let formattedBalance = $derived(balance.toLocaleString("en-US"));
    let formattedPending = $derived(
        `${displayedPendingPayout > 0 ? "+" : ""}${displayedPendingPayout.toFixed(3)}`
    );

    // --- Trading Streak State ---
    let isClaimingStreak = $state(false);
    let streakMessage = $state("");

    let streakStatus = $derived.by(() => {
        if (!engagement.last_action_date) return "BROKEN";

        const today = new Date();
        const yesterday = new Date(today);
        yesterday.setUTCDate(yesterday.getUTCDate() - 1);

        const todayStr = today.toISOString().split("T")[0];
        const yesterdayStr = yesterday.toISOString().split("T")[0];
        const lastActionStr = new Date(engagement.last_action_date).toISOString().split("T")[0];

        if (lastActionStr === todayStr) return "CLAIMED";
        if (lastActionStr === yesterdayStr) return "READY";
        return "BROKEN";
    });

    let displayStreak = $derived(streakStatus === "BROKEN" ? 0 : engagement.current_streak);
</script>

<div class="financial-overview">
    <!-- Card 1: Total Net Worth -->
    <Parchment padding="md" variant={1} class="ledger-card">
        <div class="card-inner">
            <h3 class="card-heading">Total Net Worth</h3>
            <div class="coin-center">
                <Doubloon value={formattedNetWorth} label="DBL" size="md" surface="parchment" />
            </div>
            <p class="subtext">Liquid + Asset Value</p>
        </div>
    </Parchment>

    <!-- Card 2: Liquid Balance -->
    <Parchment padding="md" variant={2} class="ledger-card">
        <div class="card-inner">
            <h3 class="card-heading">Liquid Balance</h3>
            <div class="coin-center">
                <Doubloon value={formattedBalance} label="DBL" size="md" surface="parchment" />
            </div>
            <p class="subtext">Available to Trade</p>
        </div>
    </Parchment>

    <!-- Card 3: Pending Ledger -->
    <Parchment padding="md" variant={3} class="ledger-card">
        <div class="card-inner">
            <h3 class="card-heading">Pending Ledger</h3>

            <div class="coin-center" class:negative-coin={displayedPendingPayout < 0}>
                <Doubloon
                    value={formattedPending}
                    label="DBL Unclaimed Yield"
                    size="md"
                    surface="parchment"
                />
            </div>

            <form
                method="POST"
                action="?/redeem"
                class="card-form"
                use:enhance={() => {
                    isProcessing = true;
                    claimMessage = "⏳ Sweeping yield into liquid balance...";

                    return async ({ result, update }) => {
                        isProcessing = false;

                        if (result.type === "success") {
                            const data = result.data as {
                                claimedAmount?: number;
                                newPending?: number;
                                newBalance?: number;
                            } | undefined;

                            const claimed = Number(data?.claimedAmount ?? 0);
                            const newPending =
                                data?.newPending !== undefined
                                    ? Number(data.newPending)
                                    : Math.max(0, visualPendingPayout - claimed);

                            tickerStartPayout = newPending;
                            tickerStartTime = Date.now();
                            elapsedSinceSyncMs = 0;
                            visualPendingPayout = newPending;
                            claimedAtMs = Date.now();

                            if (data?.newBalance !== undefined) {
                                balance = Number(data.newBalance);
                            }

                            claimMessage = `✅ Transferred ${claimed} DBL to Liquid Balance!`;
                        } else if (result.type === "failure") {
                            const data = result.data as { error?: string } | undefined;
                            claimMessage = `❌ Claim Failed: ${data?.error || "Unknown Error"}`;
                        } else {
                            claimMessage = "❌ Network error occurred.";
                        }

                        await update({ reset: false });
                    };
                }}
            >
                <button
                    class="redeem-btn"
                    class:btn-negative={displayedPendingPayout < 0}
                    disabled={displayedPendingPayout < 1 || isProcessing}
                >
                    {#if isProcessing}
                        Settling...
                    {:else if displayedPendingPayout < 0}
                        Negative Yield
                    {:else if displayedPendingPayout < 1}
                        Min. 1 DBL Required
                    {:else}
                        Claim Funds
                    {/if}
                </button>
            </form>

            {#if claimMessage}
                <p
                    class="claim-feedback"
                    class:error={claimMessage.includes("❌")}
                    class:processing={isProcessing}
                >
                    {claimMessage}
                </p>
            {/if}
        </div>
    </Parchment>

    <!-- Card 4: Daily Streak -->
    <Parchment padding="md" variant={1} class="ledger-card">
        <div class="card-inner">
            <h3 class="card-heading">🔥 Trading Streak</h3>

            <div class="coin-center">
                <Doubloon
                    value={displayStreak}
                    label={displayStreak === 1 ? "Day" : "Days"}
                    size="md"
                    surface="parchment"
                />
            </div>

            <p class="subtext streak-msg">
                {#if streakStatus === "CLAIMED"}
                    You've secured your streak for today!
                {:else if streakStatus === "READY"}
                    {#if hasTradedToday}
                        Your streak is alive. Claim your bonus!
                    {:else}
                        Execute 1 trade today to continue your streak.
                    {/if}
                {:else}
                    {#if hasTradedToday}
                        Start a brand new streak today!
                    {:else}
                        Execute 1 trade today to start a new streak.
                    {/if}
                {/if}
            </p>

            <form
                method="POST"
                action="?/claimStreak"
                class="card-form"
                use:enhance={() => {
                    isClaimingStreak = true;
                    streakMessage = "⏳ Claiming bonus...";

                    return async ({ result, update }) => {
                        isClaimingStreak = false;

                        if (result.type === "success") {
                            const data = result.data as {
                                bonusAmount?: number;
                                newBalance?: number;
                                newStreak?: number;
                            } | undefined;

                            if (data?.newBalance !== undefined) {
                                balance = Number(data.newBalance);
                            }

                            if (data?.newStreak !== undefined) {
                                engagement.current_streak = Number(data.newStreak);
                                engagement.last_action_date = new Date().toISOString();
                            }

                            streakMessage = `✅ Claimed ${data?.bonusAmount} DBL Bonus!`;
                        } else if (result.type === "failure") {
                            const data = result.data as { error?: string } | undefined;
                            streakMessage = `❌ Failed: ${data?.error || "Unknown Error"}`;
                        }

                        await update({ reset: false });
                    };
                }}
            >
                <button
                    class="redeem-btn"
                    class:btn-locked={!hasTradedToday || streakStatus === "CLAIMED"}
                    disabled={!hasTradedToday || streakStatus === "CLAIMED" || isClaimingStreak}
                >
                    {#if isClaimingStreak}
                        Settling...
                    {:else if streakStatus === "CLAIMED"}
                        Secured Today
                    {:else if !hasTradedToday}
                        Trade to Unlock
                    {:else}
                        Claim Bonus
                    {/if}
                </button>
            </form>

            {#if streakMessage}
                <p
                    class="claim-feedback"
                    class:error={streakMessage.includes("❌")}
                    class:processing={isClaimingStreak}
                >
                    {streakMessage}
                </p>
            {/if}
        </div>
    </Parchment>

    <!-- Card 5: Chest Contribution Breakdown (same column width as the other cards) -->
    {#if contributorCount > 0}
        <ChestContribution
            contributors={chestContributors}
            totalPending={displayedPendingPayout}
            elapsedMs={elapsedSinceSyncMs}
            isClaimedZero={claimedAtMs !== null}
            {hasUnclaimedTradeSinceClaim}
            ownedCategories={ownedCategories}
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

    .negative-coin :global(.emblem) {
        color: #7a120d;
    }

    .subtext {
        margin: 0.25rem 0 0;
        text-align: center;
        font-family: 'IM Fell English', Georgia, serif;
        font-style: italic;
        font-size: 1rem;
        color: #543218;
    }

    .streak-msg {
        min-height: 2.4em;
    }

    .card-form {
        margin-top: auto;
        padding-top: 0.65rem;
    }

    .redeem-btn {
        width: 100%;
        padding: 0.78rem 1rem;
        background: linear-gradient(180deg, #2d6f4e 0%, #1d4e35 100%);
        color: #f6ead2;
        font-family: 'Cinzel', 'IM Fell English', Georgia, serif;
        font-size: 0.96rem;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.06em;
        border: 2px solid #2b180a;
        border-radius: 6px;
        cursor: pointer;
        box-shadow:
            inset 0 1px 0 rgba(255, 240, 200, 0.25),
            0 3px 0 #143624,
            0 6px 12px rgba(36, 18, 5, 0.3);
        transition: transform 0.12s ease, filter 0.2s ease, opacity 0.2s ease;
    }

    .redeem-btn:not(:disabled):hover {
        filter: brightness(1.08);
        transform: translateY(-1px);
    }

    .redeem-btn:not(:disabled):active {
        transform: translateY(1px) scale(0.98);
    }

    .redeem-btn:disabled {
        background: rgba(74, 42, 16, 0.18);
        color: #5e3e22;
        border-color: rgba(74, 42, 16, 0.35);
        box-shadow: none;
        cursor: not-allowed;
    }

    .redeem-btn.btn-locked:disabled {
        background: rgba(74, 42, 16, 0.12);
        color: #6b4c30;
        border: 1.5px dashed rgba(74, 42, 16, 0.4);
    }

    .redeem-btn.btn-negative:disabled {
        background: rgba(139, 29, 24, 0.14);
        color: #7a120d;
        border: 1.5px solid rgba(139, 29, 24, 0.45);
    }

    .claim-feedback {
        margin: 0.5rem 0 0;
        padding: 0.65rem 0.85rem;
        background: rgba(29, 78, 53, 0.14);
        border: 1.5px solid rgba(29, 78, 53, 0.5);
        border-radius: 6px;
        color: #163d29;
        text-align: center;
        font-family: 'IM Fell English', Georgia, serif;
        font-size: 0.95rem;
    }

    .claim-feedback.error {
        background: rgba(139, 29, 24, 0.14);
        border-color: rgba(139, 29, 24, 0.5);
        color: #6d1713;
    }

    .claim-feedback.processing {
        background: rgba(168, 112, 20, 0.16);
        border-color: rgba(130, 82, 12, 0.55);
        color: #4a2a08;
        animation: pulse 1.5s infinite ease-in-out;
    }

    @keyframes pulse {
        0% { opacity: 0.65; }
        50% { opacity: 1; }
        100% { opacity: 0.65; }
    }
</style>