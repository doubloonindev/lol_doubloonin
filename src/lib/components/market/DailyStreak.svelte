<script lang="ts">
    import { enhance } from "$app/forms";
    import Parchment from "$lib/components/pirate/Parchment.svelte";
    import Doubloon from "$lib/components/pirate/Doubloon.svelte";
    import PirateButton from "../pirate/PirateButton.svelte";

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
    let streakFeedbackType = $state<"success" | "error" | "warning" | null>(null);
    let needsTradeToday = $state(false);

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
        needsTradeToday = false;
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
    let effectiveHasTradedToday = $derived(
        hasTradedToday && currentUtcDay === syncedUtcDay && !needsTradeToday
    );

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
    let isClaimLocked = $derived(
        !effectiveHasTradedToday || needsTradeToday || streakStatus === "CLAIMED"
    );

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

        <form
            method="POST"
            {action}
            class="card-form"
            use:enhance={({ cancel }) => {
                if (isClaimLocked) {
                    cancel();
                    return;
                }

                isClaimingStreak = true;
                streakFeedbackType = null;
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

                        needsTradeToday = false;
                        streakFeedbackType = "success";
                        streakMessage = `✅ Claimed ${data?.bonusAmount} doubs bonus!`;
                    } else if (result.type === "failure") {
                        const data = result.data as { error?: string } | undefined;
                        const errText = data?.error || "Unknown Error";
                        const requiresTrade = /at least one trade today|trade today/i.test(errText);

                        if (requiresTrade) {
                            needsTradeToday = true;
                            streakFeedbackType = "warning";
                            streakMessage = "⚠️ Make at least one trade today to unlock your streak bonus.";
                        } else {
                            streakFeedbackType = "error";
                            streakMessage = `❌ Failed: ${errText}`;
                        }
                    } else {
                        streakFeedbackType = "error";
                        streakMessage = "❌ Network error occurred.";
                    }

                    await update({ reset: false });
                };
            }}
        >
            <PirateButton
                variant={isClaimingStreak
                    ? "processing"
                    : streakStatus === "CLAIMED"
                      ? "locked"
                      : !effectiveHasTradedToday || needsTradeToday
                        ? "warning"
                        : "primary"}
                disabled={isClaimLocked || isClaimingStreak}
                subtext={!isClaimingStreak && streakStatus === "CLAIMED"
                    ? `Next claim in ${resetCountdown}`
                    : !isClaimingStreak && (!effectiveHasTradedToday || needsTradeToday)
                      ? "Make 1 trade today to claim"
                      : undefined}
            >
                {#if isClaimingStreak}
                    Settling...
                {:else if streakStatus === "CLAIMED"}
                    Secured Today
                {:else if !effectiveHasTradedToday || needsTradeToday}
                    Make a Trade to Claim
                {:else}
                    Claim Bonus
                {/if}
            </PirateButton>
        </form>

        {#if streakMessage}
            <p
                class="claim-feedback"
                class:error={streakFeedbackType === "error"}
                class:warning={streakFeedbackType === "warning"}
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
        letter-spacing: 0.1em;
        color: #3a2210;
    }

    .coin-center {
        display: flex;
        justify-content: center;
        align-items: center;
        padding: 0.65rem 0 0.25rem;
    }

    .card-form {
        margin-top: auto;
        padding-top: 0.65rem;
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

    .claim-feedback.warning {
        background: rgba(180, 114, 16, 0.16);
        border-color: rgba(150, 92, 12, 0.55);
        color: #6b3d04;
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