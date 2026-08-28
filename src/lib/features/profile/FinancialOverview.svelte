<script lang="ts">
    import { enhance } from "$app/forms";

    let {
        netWorth = $bindable(),
        balance = $bindable(),
        dailyYield,
        pendingPayout = $bindable()
    }: {
        netWorth: number;
        balance: number;
        dailyYield: number;
        pendingPayout: number;
    } = $props();

    let yieldPerMs = $derived(dailyYield / 86400000);
    let visualPendingPayout = $state(0);
    let isProcessing = $state(false);
    let claimMessage = $state("");

    // Baseline tracking for ticker animation
    let tickerStartPayout = $state(0);
    let tickerStartTime = $state(Date.now());

    // Sync baseline whenever pendingPayout prop updates from the server
    $effect(() => {
        tickerStartPayout = pendingPayout;
        tickerStartTime = Date.now();
        visualPendingPayout = pendingPayout;
    });

    // Run the continuous millisecond ticker
    $effect(() => {
        if (dailyYield === 0) return;

        const ticker = setInterval(() => {
            const elapsedMs = Date.now() - tickerStartTime;
            visualPendingPayout = tickerStartPayout + (elapsedMs * yieldPerMs);
        }, 50);

        return () => clearInterval(ticker);
    });
</script>

<div class="financial-overview">
    <!-- Card 1: Total Net Worth -->
    <div class="overview-card highlight">
        <h3>Total Net Worth</h3>
        <span class="big-number">{netWorth.toLocaleString()} <span>DBL</span></span>
        <p class="subtext">Liquid + Asset Value</p>
    </div>

    <!-- Card 2: Liquid Balance -->
    <div class="overview-card">
        <h3>Liquid Balance</h3>
        <span class="big-number">{balance.toLocaleString()} <span>DBL</span></span>
        <p class="subtext">Available to Trade</p>
    </div>

    <!-- Card 3: Pending Ledger -->
    <div class="overview-card highlight">
        <h3>Pending Ledger</h3>
        <span class="big-number" class:negative-text={visualPendingPayout < 0}>
            {visualPendingPayout > 0 ? "+" : ""}{visualPendingPayout.toFixed(4)} <span>DBL</span>
        </span>
        <p class="subtext">Unclaimed Yield</p>

        <form
            method="POST"
            action="?/redeem"
            style="margin-top: 15px;"
            use:enhance={() => {
                isProcessing = true;
                claimMessage = "⏳ Sweeping yield into liquid balance...";

                return async ({ result, update }) => {
                    isProcessing = false;
                    
                    if (result.type === 'success') {
                        // 1. Explicitly type the expected server response
                        const data = result.data as { 
                            claimedAmount?: number; 
                            newPending?: number; 
                            newBalance?: number 
                        } | undefined;

                        const claimed = Number(data?.claimedAmount ?? 0);
                        const newPending = data?.newPending !== undefined 
                            ? Number(data.newPending) 
                            : Math.max(0, visualPendingPayout - claimed);
                        
                        // 2. Synchronous UI Reset
                        tickerStartPayout = newPending;
                        tickerStartTime = Date.now();
                        visualPendingPayout = newPending;

                        if (data?.newBalance !== undefined) {
                            balance = Number(data.newBalance);
                        }

                        claimMessage = `✅ Transferred ${claimed} DBL to Liquid Balance!`;
                    } else if (result.type === 'failure') {
                        const data = result.data as { error?: string } | undefined;
                        claimMessage = `❌ Claim Failed: ${data?.error || 'Unknown Error'}`;
                    } else {
                        claimMessage = `❌ Network error occurred.`;
                    }
                    
                    await update({ reset: false });
                };
            }}
        >
            <button 
                class="redeem-btn" 
                class:btn-negative={visualPendingPayout < 0}
                disabled={visualPendingPayout < 1 || isProcessing}
            >
                {#if isProcessing}
                    PROCESSING...
                {:else if visualPendingPayout < 0}
                    NEGATIVE YIELD
                {:else if visualPendingPayout < 1}
                    MINIMUM 1 DBL REQUIRED
                {:else}
                    CLAIM FUNDS
                {/if}
            </button>
        </form>

        {#if claimMessage}
            <p class="claim-feedback" class:error={claimMessage.includes("❌")} class:processing={isProcessing}>
                {claimMessage}
            </p>
        {/if}
    </div>
</div>

<style>
    .financial-overview {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
        gap: 20px;
        margin-bottom: 50px;
    }

    .overview-card {
        background: #1f2937;
        padding: 30px;
        border-radius: 16px;
        border: 1px solid #374151;
        display: flex;
        flex-direction: column;
    }

    .overview-card.highlight {
        background: rgba(212, 175, 55, 0.1);
        border-color: rgba(212, 175, 55, 0.4);
        transition: all 0.3s ease;
    }

    .overview-card h3 {
        margin: 0 0 15px 0;
        color: #9ca3af;
        text-transform: uppercase;
        letter-spacing: 2px;
        font-size: 0.9rem;
    }

    .big-number {
        font-size: 3rem;
        font-weight: bold;
        color: white;
        line-height: 1;
        transition: color 0.3s ease;
    }

    .big-number span {
        font-size: 1.2rem;
        color: #6b7280;
        font-weight: normal;
    }

    .overview-card.highlight .big-number {
        color: #d4af37;
    }

    .subtext {
        margin: 15px 0 0 0;
        color: #6b7280;
        font-size: 0.9rem;
    }

    .redeem-btn {
        width: 100%;
        padding: 12px;
        background: #10b981;
        color: #064e3b;
        font-weight: bold;
        text-transform: uppercase;
        border: none;
        border-radius: 8px;
        cursor: pointer;
        transition: opacity 0.2s, transform 0.1s;
    }

    .redeem-btn:disabled {
        background: #374151;
        color: #9ca3af;
        cursor: not-allowed;
    }

    .redeem-btn:not(:disabled):active {
        transform: scale(0.98);
    }

    .negative-text {
        color: #ef4444 !important;
    }

    .claim-feedback {
        margin-top: 15px;
        padding: 12px;
        background: rgba(16, 185, 129, 0.1);
        border: 1px solid rgba(16, 185, 129, 0.3);
        border-radius: 8px;
        color: #34d399;
        text-align: center;
        font-size: 0.9rem;
        transition: all 0.3s ease;
    }
    
    .claim-feedback.error {
        background: rgba(239, 68, 68, 0.1);
        border-color: rgba(239, 68, 68, 0.3);
        color: #f87171;
    }

    .claim-feedback.processing {
        background: rgba(212, 175, 55, 0.1);
        border-color: rgba(212, 175, 55, 0.3);
        color: #d4af37;
        animation: pulse 1.5s infinite ease-in-out;
    }

    .redeem-btn.btn-negative:disabled {
        background: rgba(239, 68, 68, 0.1);
        color: #ef4444;
        border: 1px solid rgba(239, 68, 68, 0.3);
    }

    @keyframes pulse {
        0% { opacity: 0.6; box-shadow: 0 0 0 rgba(212, 175, 55, 0); }
        50% { opacity: 1; box-shadow: 0 0 10px rgba(212, 175, 55, 0.2); }
        100% { opacity: 0.6; box-shadow: 0 0 0 rgba(212, 175, 55, 0); }
    }
</style>