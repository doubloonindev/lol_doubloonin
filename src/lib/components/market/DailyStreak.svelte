<script lang="ts">
    import { enhance } from "$app/forms";
    import Parchment from "$lib/components/pirate/Parchment.svelte";
    import Doubloon from "$lib/components/pirate/Doubloon.svelte";

    let {
        engagement = { current_streak: 0, last_action_date: null },
        hasTradedToday = false,
        balance = $bindable(),
        netWorth = $bindable(),
        action = "?/claimStreak",
        variant = 1
    }: {
        engagement?: { current_streak: number; last_action_date: string | null };
        hasTradedToday?: boolean;
        balance?: number;
        netWorth?: number;
        action?: string;
        variant?: 1 | 2 | 3;
    } = $props();

    let isClaimingStreak = $state(false);
    let streakMessage = $state("");

    // Local optimistic values so we don't mutate the incoming engagement prop directly
    let optimisticStreak = $state<number | null>(null);
    let optimisticLastActionDate = $state<string | null>(null);

    // Live clock for UTC midnight countdown & automatic day-rollover
    let nowMs = $state(Date.now());
    let syncedUtcDay = $state(new Date().toISOString().split("T")[0]);

    $effect(() => {
        void engagement;
        void hasTradedToday;
        optimisticStreak = null;
        optimisticLastActionDate = null;
        syncedUtcDay = new Date().toISOString().split("T")[0];
    });

    $effect(() => {
        const timer = setInterval(() => {
            nowMs = Date.now();
        }, 1000);
        return () => clearInterval(timer);
    });

    let activeStreak = $derived(optimisticStreak ?? engagement.current_streak);
    let activeLastActionDate = $derived(optimisticLastActionDate ?? engagement.last_action_date);

    let currentUtcDay = $derived(new Date(nowMs).toISOString().split("T")[0]);

    // If UTC midnight passes while the page is open, yesterday's trade no longer counts for today
    let effectiveHasTradedToday = $derived(hasTradedToday && currentUtcDay === syncedUtcDay);

    let streakStatus = $derived.by(() => {
        if (!activeLastActionDate) return "BROKEN";

        const today = new Date(nowMs);
        const yesterday = new Date(today);
        yesterday.setUTCDate(yesterday.getUTCDate() - 1);

        const todayStr = today.toISOString().split("T")[0];
        const yesterdayStr = yesterday.toISOString().split("T")[0];
        const lastActionStr = new Date(activeLastActionDate).toISOString().split("T")[0];

        if (lastActionStr === todayStr) return "CLAIMED";
        if (lastActionStr === yesterdayStr) return "READY";
        return "BROKEN";
    });

    let displayStreak = $derived(streakStatus === "BROKEN" ? 0 : activeStreak);

    let resetCountdown = $derived.by(() => {
        const now = new Date(nowMs);
        const nextUtcMidnightMs = Date.UTC(
            now.getUTCFullYear(),
            now.getUTCMonth(),
            now.getUTCDate() + 1,
            0,
            0,
            0
        );
        const diffSec = Math.max(0, Math.floor((nextUtcMidnightMs - nowMs) / 1000));
        const hours = Math.floor(diffSec / 3600);
        const minutes = Math.floor((diffSec % 3600) / 60);
        const seconds = diffSec % 60;

        const pad = (n: number) => String(n).padStart(2, "0");
        return `${pad(hours)}h ${pad(minutes)}m ${pad(seconds)}s`;
    });
</script>

<Parchment padding="md" {variant} class="streak-card">
    <div class="card-inner">
        <h3 class="card-heading">Streak</h3>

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
                {#if effectiveHasTradedToday}
                    Your streak is alive. Claim your bonus!
                {:else}
                    Execute 1 trade today to continue your streak.
                {/if}
            {:else}
                {#if effectiveHasTradedToday}
                    Start a brand new streak today!
                {:else}
                    Execute 1 trade today to start a new streak.
                {/if}
            {/if}
        </p>

        {#if streakStatus !== "CLAIMED"}
            <p class="subtext streak-msg">
                {#if streakStatus === "READY"}
                    {#if effectiveHasTradedToday}
                        Your streak is alive. Claim your bonus!
                    {:else}
                        Execute 1 trade today to continue your streak.
                    {/if}
                {:else}
                    {#if effectiveHasTradedToday}
                        Start a brand new streak today!
                    {:else}
                        Execute 1 trade today to start a new streak.
                    {/if}
                {/if}
            </p>
        {/if}

        <form
            method="POST"
            {action}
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

                        if (data?.newBalance !== undefined && balance !== undefined) {
                            const prevBalance = balance;
                            balance = Number(data.newBalance);
                            if (netWorth !== undefined) {
                                netWorth = netWorth + (balance - prevBalance);
                            }
                        }

                        if (data?.newStreak !== undefined) {
                            optimisticStreak = Number(data.newStreak);
                            optimisticLastActionDate = new Date().toISOString();
                        }

                        streakMessage = `✅ Claimed ${data?.bonusAmount} doubs bonus!`;
                    } else if (result.type === "failure") {
                        const data = result.data as { error?: string } | undefined;
                        streakMessage = `❌ Failed: ${data?.error || "Unknown Error"}`;
                    } else {
                        streakMessage = "❌ Network error occurred.";
                    }

                    await update({ reset: false });
                };
            }}
        >
            <button
                class="streak-btn"
                class:btn-locked={!effectiveHasTradedToday || streakStatus === "CLAIMED"}
                disabled={!effectiveHasTradedToday || streakStatus === "CLAIMED" || isClaimingStreak}
            >
                {#if isClaimingStreak}
                    Settling...
                {:else if streakStatus === "CLAIMED"}
                    <span class="btn-main">Secured Today</span>
                    <span class="btn-sub" aria-live="off">Next claim in {resetCountdown}</span>
                {:else if !effectiveHasTradedToday}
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

<style>
    :global(.streak-card) {
        display: flex;
        flex-direction: column;
    }

    :global(.streak-card .parchment-content) {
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

    .streak-msg {
        min-height: 2.4em;
    }

    .countdown-readout {
        margin: -0.25rem 0 0;
        text-align: center;
        font-family: 'IM Fell English', Georgia, serif;
        font-size: 0.95rem;
        color: #4a2a10;
    }

    .countdown-time {
        font-family: 'Cinzel', Georgia, serif;
        font-weight: 700;
        font-size: 0.9rem;
        letter-spacing: 0.04em;
        font-variant-numeric: tabular-nums;
        color: #2b180a;
    }

    .card-form {
        margin-top: auto;
        padding-top: 0.65rem;
    }

    .streak-btn {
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
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 0.2rem;
    }

    .streak-btn {
        /* keep your existing .streak-btn rules, and add: */
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 0.2rem;
    }

    .btn-main {
        line-height: 1.15;
    }

    .btn-sub {
        font-family: 'IM Fell English', Georgia, serif;
        font-style: italic;
        font-size: 0.85rem;
        font-weight: 400;
        letter-spacing: 0.02em;
        text-transform: none;
        font-variant-numeric: tabular-nums;
        opacity: 0.88;
    }

    .streak-btn:not(:disabled):hover {
        filter: brightness(1.08);
        transform: translateY(-1px);
    }

    .streak-btn:not(:disabled):active {
        transform: translateY(1px) scale(0.98);
    }

    .streak-btn:disabled {
        background: rgba(74, 42, 16, 0.18);
        color: #5e3e22;
        border-color: rgba(74, 42, 16, 0.35);
        box-shadow: none;
        cursor: not-allowed;
    }

    .streak-btn.btn-locked:disabled {
        background: rgba(74, 42, 16, 0.12);
        color: #6b4c30;
        border: 1.5px dashed rgba(74, 42, 16, 0.4);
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