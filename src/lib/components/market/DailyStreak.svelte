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

    $effect(() => {
        void engagement;
        optimisticStreak = null;
        optimisticLastActionDate = null;
    });

    let activeStreak = $derived(optimisticStreak ?? engagement.current_streak);
    let activeLastActionDate = $derived(optimisticLastActionDate ?? engagement.last_action_date);

    let streakStatus = $derived.by(() => {
        if (!activeLastActionDate) return "BROKEN";

        const today = new Date();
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
</script>

<Parchment padding="md" {variant} class="streak-card">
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

                        streakMessage = `✅ Claimed ${data?.bonusAmount} DBL Bonus!`;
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