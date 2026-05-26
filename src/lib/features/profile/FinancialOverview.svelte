<script lang="ts">
    import { enhance } from "$app/forms";

    let {
        netWorth,
        balance,
        dailyYield,
        pendingPayout,
    }: {
        netWorth: number;
        balance: number;
        dailyYield: number;
        pendingPayout: number;
    } = $props();

    let yieldPerMs = $derived(dailyYield / 86400000);
    let visualPendingPayout = $state(pendingPayout);
    let lastSyncTime = $state(Date.now());

    $effect(() => {
        visualPendingPayout = pendingPayout;
        lastSyncTime = Date.now();
    });

    $effect(() => {
        // Run the ticker for both positive and negative yields, only stopping if it's exactly 0
        if (dailyYield === 0) return;

        const ticker = setInterval(() => {
            const elapsedMs = Date.now() - lastSyncTime;
            const currentMath = pendingPayout + elapsedMs * yieldPerMs;

            // ✨ Stop the ticker exactly at -100
            visualPendingPayout = Math.max(-100, currentMath);
        }, 50);

        return () => clearInterval(ticker);
    });
</script>

<div class="financial-overview">
    <div class="overview-card highlight">
        <h3>Total Net Worth</h3>
        <span class="big-number">{netWorth} <span>DBL</span></span>
        <p class="subtext">Liquid + Asset Value</p>
    </div>

    <div class="overview-card">
        <h3>Liquid Balance</h3>
        <span class="big-number">{balance} <span>DBL</span></span>
        <p class="subtext">Available to Trade</p>
    </div>

    <div class="overview-card highlight">
        <h3>Pending Ledger</h3>
        <span
            class="big-number"
            style="font-family: monospace;"
            class:negative-text={visualPendingPayout < 0}
        >
            {visualPendingPayout > 0 ? "+" : ""}{visualPendingPayout.toFixed(4)}
            <span>DBL</span>
        </span>

        <form
            method="POST"
            action="?/redeem"
            style="margin-top: 15px;"
            use:enhance={() => {
                return async ({ update }) => {
                    await update();
                };
            }}
        >
            <button class="redeem-btn" disabled={visualPendingPayout < 1}>
                Claim Funds
            </button>
        </form>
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
        transition:
            opacity 0.2s,
            transform 0.1s;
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
</style>
