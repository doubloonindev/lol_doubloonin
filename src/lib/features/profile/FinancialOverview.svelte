<script lang="ts">
    import { enhance } from "$app/forms";

    let {
        netWorth,
        balance,
        dailyYield,
        pendingPayout,
        isCapped = false,
    }: {
        netWorth: number;
        balance: number;
        dailyYield: number;
        pendingPayout: number;
        isCapped?: boolean;
    } = $props();

    let yieldPerMs = $derived(dailyYield / 86400000);
    
    // ✨ THE FIX: Initialize at 0 to kill the Svelte compiler warning
    let visualPendingPayout = $state(0);

    $effect(() => {
        // Instantly sync the visual state
        visualPendingPayout = pendingPayout;

        // Abort the ticker if there is nothing to earn or the vault is full
        if (dailyYield === 0 || isCapped) return;

        // Lock in the starting line variables
        const startPayout = pendingPayout;
        const startTime = Date.now();

        const ticker = setInterval(() => {
            const elapsedMs = Date.now() - startTime;
            
            // Calculate strictly from the starting point
            visualPendingPayout = Math.max(-100, startPayout + (elapsedMs * yieldPerMs));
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

    <div class="overview-card highlight" class:vault-full={isCapped}>
        <h3>Pending Ledger</h3>
        <span
            class="big-number"
            style="font-family: monospace;"
            class:negative-text={visualPendingPayout < 0}
        >
            {visualPendingPayout > 0 ? "+" : ""}{visualPendingPayout.toFixed(4)}
            <span>DBL</span>
        </span>

        {#if isCapped}
            <div class="cap-warning">⚠️ Vault Full! Claim to resume earning.</div>
        {/if}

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
        transition: all 0.3s ease;
    }

    /* ✨ NEW: Vault Full Styles */
    .overview-card.vault-full {
        background: rgba(245, 158, 11, 0.1);
        border-color: #f59e0b;
        box-shadow: 0 0 15px rgba(245, 158, 11, 0.15);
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

    /* ✨ NEW: Vault Full Text Color */
    .overview-card.vault-full .big-number {
        color: #f59e0b;
        text-shadow: 0 0 10px rgba(245, 158, 11, 0.3);
    }

    .subtext {
        margin: 15px 0 0 0;
        color: #6b7280;
        font-size: 0.9rem;
    }

    /* ✨ NEW: Pulsing Warning Text */
    .cap-warning {
        color: #f59e0b;
        font-size: 0.85rem;
        text-transform: uppercase;
        margin-top: 10px;
        font-weight: bold;
        text-align: center;
        animation: pulse 2s infinite;
    }

    @keyframes pulse {
        0%, 100% { opacity: 1; }
        50% { opacity: 0.6; }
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