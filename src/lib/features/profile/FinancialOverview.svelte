<script lang="ts">
    import { enhance } from "$app/forms";

    let {
        netWorth = $bindable(),
        balance = $bindable(),
        dailyYield,
        pendingPayout = $bindable(),
        // ✨ ADDED: Fallback defaults to prevent undefined crashes
        engagement = { current_streak: 0, last_action_date: null },
        hasTradedToday = false
    }: {
        netWorth: number;
        balance: number;
        dailyYield: number;
        pendingPayout: number;
        engagement?: { current_streak: number; last_action_date: string | null };
        hasTradedToday?: boolean;
    } = $props();

    // --- Yield Ledger State ---
    let yieldPerMs = $derived(dailyYield / 86400000);
    let visualPendingPayout = $state(0);
    let isProcessing = $state(false);
    let claimMessage = $state("");

    let tickerStartPayout = $state(0);
    let tickerStartTime = $state(Date.now());

    $effect(() => {
        tickerStartPayout = pendingPayout;
        tickerStartTime = Date.now();
        visualPendingPayout = pendingPayout;
    });

    $effect(() => {
        if (dailyYield === 0) return;
        const ticker = setInterval(() => {
            const elapsedMs = Date.now() - tickerStartTime;
            visualPendingPayout = tickerStartPayout + (elapsedMs * yieldPerMs);
        }, 50);
        return () => clearInterval(ticker);
    });

    // --- Trading Streak State ---
    let isClaimingStreak = $state(false);
    let streakMessage = $state("");

    // ✨ FIX 1: Use $derived.by() for blocks of logic
    let streakStatus = $derived.by(() => {
        if (!engagement.last_action_date) return 'BROKEN';
        
        const today = new Date();
        const yesterday = new Date(today);
        yesterday.setUTCDate(yesterday.getUTCDate() - 1);
        
        const todayStr = today.toISOString().split('T')[0];
        const yesterdayStr = yesterday.toISOString().split('T')[0];
        const lastActionStr = new Date(engagement.last_action_date).toISOString().split('T')[0];
        
        if (lastActionStr === todayStr) return 'CLAIMED';
        if (lastActionStr === yesterdayStr) return 'READY';
        return 'BROKEN';
    });

    // Notice we removed the parenthesis () from streakStatus
    let displayStreak = $derived(streakStatus === 'BROKEN' ? 0 : engagement.current_streak);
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
            {visualPendingPayout > 0 ? "+" : ""}{visualPendingPayout.toFixed(3)} <span>DBL</span>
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
                        const data = result.data as { 
                            claimedAmount?: number; 
                            newPending?: number; 
                            newBalance?: number 
                        } | undefined;

                        const claimed = Number(data?.claimedAmount ?? 0);
                        const newPending = data?.newPending !== undefined 
                            ? Number(data.newPending) 
                            : Math.max(0, visualPendingPayout - claimed);
                        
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

    <!-- Card 4: Daily Streak -->
    <div class="overview-card">
        <h3>🔥 Trading Streak</h3>
        <span class="big-number">{displayStreak} <span>Days</span></span>
        
        <p class="subtext streak-msg">
            {#if streakStatus === 'CLAIMED'}
                You've secured your streak for today!
            {:else if streakStatus === 'READY'}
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
            style="margin-top: auto;"
            use:enhance={() => {
                isClaimingStreak = true;
                streakMessage = "⏳ Claiming bonus...";

                return async ({ result, update }) => {
                    isClaimingStreak = false;
                    
                    if (result.type === 'success') {
                        // ✨ FIX 2: Catch the newStreak variable from the backend
                        const data = result.data as { bonusAmount?: number; newBalance?: number; newStreak?: number } | undefined;
                        
                        if (data?.newBalance !== undefined) {
                            balance = Number(data.newBalance);
                        }
                        
                        if (data?.newStreak !== undefined) {
                            // Instantly update the UI without waiting for the page reload
                            engagement.current_streak = Number(data.newStreak);
                            engagement.last_action_date = new Date().toISOString(); 
                        }
                        
                        streakMessage = `✅ Claimed ${data?.bonusAmount} DBL Bonus!`;
                    } else if (result.type === 'failure') {
                        const data = result.data as { error?: string } | undefined;
                        streakMessage = `❌ Failed: ${data?.error || 'Unknown Error'}`;
                    }
                    
                    await update({ reset: false });
                };
            }}
        >
            <button 
                class="redeem-btn" 
                class:btn-locked={!hasTradedToday || streakStatus === 'CLAIMED'}
                disabled={!hasTradedToday || streakStatus === 'CLAIMED' || isClaimingStreak}
            >
                {#if isClaimingStreak}
                    PROCESSING...
                {:else if streakStatus === 'CLAIMED'}
                    SECURED TODAY
                {:else if !hasTradedToday}
                    TRADE TO UNLOCK
                {:else}
                    CLAIM BONUS
                {/if}
            </button>
        </form>

        {#if streakMessage}
            <p class="claim-feedback" class:error={streakMessage.includes("❌")} class:processing={isClaimingStreak}>
                {streakMessage}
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
        margin: 15px 0 15px 0;
        color: #6b7280;
        font-size: 0.9rem;
    }

    .streak-msg {
        min-height: 2em; /* Prevents layout shifting based on text length */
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

    .redeem-btn.btn-locked:disabled {
        background: rgba(55, 65, 81, 0.5);
        color: #6b7280;
        border: 1px solid #374151;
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