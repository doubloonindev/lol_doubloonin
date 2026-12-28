<script lang="ts">
    import { enhance } from "$app/forms";
    import Parchment from "$lib/components/pirate/Parchment.svelte";
    import Doubloon from "$lib/components/pirate/Doubloon.svelte";
    import PirateButton from "../pirate/PirateButton.svelte";
    import { formatDoubloons, getLiveDecimals } from "$lib/utils/format";

    let {
        pendingAmount = 0,
        dailyYield = 0,
        balance = $bindable(),
        netWorth = $bindable(),
        action = "?/redeem",
        variant = 3,
        onClaimSuccess,
        onClaimComplete
    }: {
        pendingAmount: number;
        dailyYield?: number;
        balance?: number;
        netWorth?: number;
        action?: string;
        variant?: 1 | 2 | 3;
        onClaimSuccess?: (payload: {
            claimedAmount: number;
            newPending: number;
            newBalance?: number;
        }) => void;
        onClaimComplete?: () => void;
    } = $props();

    let isProcessing = $state(false);
    let claimFeedback = $state<{ type: "success" | "error"; text: string } | null>(null);

    $effect(() => {
        if (!claimFeedback || isProcessing) return;

        const duration = claimFeedback.type === "error" ? 5000 : 10000;
        const timer = setTimeout(() => {
            claimFeedback = null;
        }, duration);

        return () => clearTimeout(timer);
    });

    let decimals = $derived.by(() => {
        const perSec = Math.abs(dailyYield) / 86400;
        if (perSec === 0) return 2;
        if (perSec >= 1) return 0;     // >= 86,400/day -> whole numbers
        if (perSec >= 0.1) return 1;   // >=  8,640/day -> 0.1
        if (perSec >= 0.01) return 2;  // >=    864/day -> 0.01
        return 3;                      // <     864/day -> 0.001
    });

    let formattedPending = $derived(
    formatDoubloons(pendingAmount, getLiveDecimals(dailyYield))
);
</script>

<Parchment padding="md" {variant} class="payout-card">
    <div class="card-inner">
        <h3 class="card-heading">Payout Chest</h3>

        <div class="coin-center" class:negative-coin={pendingAmount < 0}>
            <Doubloon
                value={formattedPending}
                label="unclaimed doubs"
                size="md"
                surface="parchment"
            />
        </div>

        <form
            method="POST"
            {action}
            class="card-form"
            use:enhance={() => {
                isProcessing = true;
                claimFeedback = null;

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
                                : Math.max(0, pendingAmount - claimed);

                        if (data?.newBalance !== undefined && balance !== undefined) {
                            const prevBalance = balance;
                            balance = Number(data.newBalance);
                            if (netWorth !== undefined) {
                                netWorth = netWorth + (balance - prevBalance);
                            }
                        }

                        onClaimSuccess?.({
                            claimedAmount: claimed,
                            newPending,
                            newBalance:
                                data?.newBalance !== undefined
                                    ? Number(data.newBalance)
                                    : undefined
                        });

                        claimFeedback = {
                            type: "success",
                            text: `Stacked +${claimed.toLocaleString("en-US")} Doubs`
                        };
                    } else if (result.type === "failure") {
                        const data = result.data as { error?: string } | undefined;
                        claimFeedback = {
                            type: "error",
                            text: data?.error || "Claim Failed"
                        };
                    } else {
                        claimFeedback = {
                            type: "error",
                            text: "Network Error"
                        };
                    }

                    await update({ reset: false });
                    onClaimComplete?.();
                };
            }}
        >
            <PirateButton
    variant={isProcessing
        ? "processing"
        : claimFeedback
          ? claimFeedback.type
          : pendingAmount < 0
            ? "negative"
            : "primary"}
    disabled={pendingAmount < 1 || isProcessing}
>
    {#if isProcessing}
        Stacking...
    {:else if claimFeedback}
        {claimFeedback.text}
    {:else if pendingAmount < 0}
        Negative Yield
    {:else if pendingAmount < 1}
        Min. 1 DBL Required
    {:else}
        Claim Funds
    {/if}
</PirateButton>
        </form>
    </div>
</Parchment>

<style>
    :global(.payout-card) {
        display: flex;
        flex-direction: column;
    }

    :global(.payout-card .parchment-content) {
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
        font-family: 'EB Garamond', Georgia, serif;
        font-size: 1.05rem;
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

    .negative-coin :global(.emblem) {
        color: #7a120d;
    }

    .card-form {
        margin-top: auto;
        padding-top: 0.65rem;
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

    .redeem-btn.btn-processing:disabled {
        background: rgba(168, 112, 20, 0.22);
        color: #4a2a08;
        border-color: rgba(130, 82, 12, 0.55);
        animation: pulse 1.5s infinite ease-in-out;
    }

    .redeem-btn.btn-success,
    .redeem-btn.btn-success:disabled {
        background: rgba(29, 78, 53, 0.18);
        color: #163d29;
        border: 1.5px solid rgba(29, 78, 53, 0.55);
        box-shadow: none;
    }

    .redeem-btn.btn-error,
    .redeem-btn.btn-error:disabled,
    .redeem-btn.btn-negative:disabled {
        background: rgba(139, 29, 24, 0.14);
        color: #7a120d;
        border: 1.5px solid rgba(139, 29, 24, 0.45);
        box-shadow: none;
    }
</style>