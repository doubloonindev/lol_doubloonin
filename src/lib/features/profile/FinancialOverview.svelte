<script lang="ts">
    import { enhance } from "$app/forms";
    import type { ChestContributor } from "$lib/types/market";

    let {
        netWorth = $bindable(),
        balance = $bindable(),
        dailyYield,
        pendingPayout = $bindable(),
        engagement = { current_streak: 0, last_action_date: null },
        hasTradedToday = false,
        chestContributors = []
    }: {
        netWorth: number;
        balance: number;
        dailyYield: number;
        pendingPayout: number;
        engagement?: { current_streak: number; last_action_date: string | null };
        hasTradedToday?: boolean;
        chestContributors?: ChestContributor[];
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

    // --- Chest Breakdown Calculation ---
    let manualBreakdownToggle = $state<boolean | null>(null);

    let computedBreakdown = $derived.by(() => {
        if (claimedAtMs !== null && Math.abs(visualPendingPayout) < 0.01) {
            return [];
        }

        if (chestContributors.length === 0) {
            return [];
        }

        const absTotalChest = Math.abs(visualPendingPayout);

        const liveItems = chestContributors
            .map((item) => {
                const liveDelta =
                    item.sourceType === 'daily_yield' && item.dailyRate
                        ? (item.dailyRate / 86400000) * elapsedSinceSyncMs
                        : 0;
                const liveAmount = Number(item.chestAmount ?? 0) + liveDelta;
                const isNegative = liveAmount < -0.0001 || (Math.abs(liveAmount) <= 0.0001 && (item.dailyRate ?? 0) < 0);
                const percent = absTotalChest > 0.0001 ? (liveAmount / absTotalChest) * 100 : 0;

                return {
                    ...item,
                    liveAmount,
                    isNegative,
                    percent
                };
            })
            .filter((item) => Math.abs(item.liveAmount) > 0.0001 || (item.dailyRate ?? 0) !== 0);

        return liveItems.sort((a, b) => b.liveAmount - a.liveAmount);
    });

    let hasEscrowWin = $derived(
        computedBreakdown.some((item) => item.sourceType === 'escrow_payout' && item.liveAmount > 0)
    );

    let isBreakdownOpen = $derived(manualBreakdownToggle ?? hasEscrowWin);

    function formatDbl(val: number, decimals = 2): string {
        return val.toLocaleString('en-US', {
            minimumFractionDigits: decimals,
            maximumFractionDigits: decimals
        });
    }

    function formatSignedDbl(val: number, decimals = 2): string {
        const normalized = Math.abs(val) < 0.0005 ? 0 : val;
        const sign = normalized > 0 ? '+' : normalized < 0 ? '-' : '+';
        return `${sign}${formatDbl(Math.abs(normalized), decimals)}`;
    }

    // --- Trading Streak State ---
    let isClaimingStreak = $state(false);
    let streakMessage = $state("");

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
        <div class="card-header-row">
            <h3>Pending Ledger</h3>
            {#if computedBreakdown.length > 0}
                <button
                    type="button"
                    class="breakdown-toggle"
                    onclick={() => (manualBreakdownToggle = !isBreakdownOpen)}
                >
                    {isBreakdownOpen ? 'Hide Sources ▲' : `Chest Sources (${computedBreakdown.length}) ▼`}
                </button>
            {/if}
        </div>

        <span class="big-number" class:negative-text={visualPendingPayout < 0}>
            {visualPendingPayout > 0 ? "+" : ""}{visualPendingPayout.toFixed(3)} <span>DBL</span>
        </span>
        <p class="subtext">Unclaimed Yield</p>

        {#if isBreakdownOpen && computedBreakdown.length > 0}
            <div class="chest-breakdown">
                <div class="breakdown-title">Chest Contribution Breakdown</div>
                <div class="breakdown-list">
                    {#each computedBreakdown as item (item.id)}
                        <div
                            class="breakdown-row"
                            class:escrow-row={item.sourceType === 'escrow_payout'}
                            class:negative-row={item.isNegative && item.sourceType !== 'escrow_payout'}
                        >
                            <div class="row-top">
                                <div class="row-name-group">
                                    <span class="source-icon">
                                        {#if item.sourceType === 'escrow_payout'}
                                            🏴‍☠️
                                        {:else if item.category?.includes('lol')}
                                            ⚔️
                                        {:else}
                                            🚀
                                        {/if}
                                    </span>
                                    <span
                                        class="source-name"
                                        style={item.accentColor ? `color: ${item.accentColor}` : ''}
                                    >
                                        {item.name}
                                    </span>
                                    {#if item.sourceType === 'escrow_payout'}
                                        <span class="source-pill escrow">INSURGENCY</span>
                                    {/if}
                                </div>

                                <div class="row-figures">
                                    <span class="source-amount" class:negative={item.isNegative}>
                                        {formatSignedDbl(item.liveAmount)} DBL
                                    </span>
                                    {#if Math.abs(visualPendingPayout) > 0.01}
                                        <span class="source-pct" class:negative={item.isNegative}>
                                            ({item.percent > 0 ? '+' : ''}{item.percent.toFixed(1)}%)
                                        </span>
                                    {/if}
                                </div>
                            </div>

                            <div class="row-meta">
                                <span>{item.subtitle ?? ''}</span>
                                {#if item.sourceType === 'daily_yield' && item.dailyRate !== undefined}
                                    <span class="daily-rate" class:negative={item.dailyRate < 0}>
                                        {formatSignedDbl(item.dailyRate)} DBL/day
                                    </span>
                                {/if}
                            </div>

                            <div class="pct-bar-track">
                                <div
                                    class="pct-bar-fill"
                                    class:escrow={item.sourceType === 'escrow_payout'}
                                    class:negative={item.isNegative}
                                    style="width: {Math.min(100, Math.max(2, Math.abs(item.percent)))}%"
                                ></div>
                            </div>
                        </div>
                    {/each}
                </div>
            </div>
        {/if}

        <form
            method="POST"
            action="?/redeem"
            style="margin-top: auto; padding-top: 15px;"
            use:enhance={() => {
                isProcessing = true;
                claimMessage = "⏳ Sweeping yield into liquid balance...";

                return async ({ result, update }) => {
                    isProcessing = false;

                    if (result.type === 'success') {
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
                        const data = result.data as { bonusAmount?: number; newBalance?: number; newStreak?: number } | undefined;

                        if (data?.newBalance !== undefined) {
                            balance = Number(data.newBalance);
                        }

                        if (data?.newStreak !== undefined) {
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

    .card-header-row {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 10px;
        margin-bottom: 15px;
    }

    .overview-card h3 {
        margin: 0 0 15px 0;
        color: #9ca3af;
        text-transform: uppercase;
        letter-spacing: 2px;
        font-size: 0.9rem;
    }

    .card-header-row h3 {
        margin: 0;
    }

    .breakdown-toggle {
        background: rgba(212, 175, 55, 0.15);
        color: #fbbf24;
        border: 1px solid rgba(212, 175, 55, 0.35);
        border-radius: 999px;
        padding: 4px 10px;
        font-size: 0.72rem;
        font-weight: 600;
        cursor: pointer;
        white-space: nowrap;
        transition: background 0.2s;
    }

    .breakdown-toggle:hover {
        background: rgba(212, 175, 55, 0.28);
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

    .chest-breakdown {
        margin-top: 4px;
        margin-bottom: 8px;
        background: rgba(17, 24, 39, 0.65);
        border: 1px solid rgba(255, 255, 255, 0.08);
        border-radius: 12px;
        padding: 12px;
    }

    .breakdown-title {
        font-size: 0.72rem;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 1px;
        color: #9ca3af;
        margin-bottom: 10px;
    }

    .breakdown-list {
        display: flex;
        flex-direction: column;
        gap: 10px;
        max-height: 240px;
        overflow-y: auto;
        padding-right: 2px;
    }

    .breakdown-row {
        background: rgba(31, 41, 55, 0.65);
        border: 1px solid rgba(255, 255, 255, 0.05);
        border-radius: 8px;
        padding: 8px 10px;
        display: flex;
        flex-direction: column;
        gap: 5px;
    }

    .breakdown-row.escrow-row {
        background: rgba(16, 185, 129, 0.12);
        border-color: rgba(16, 185, 129, 0.35);
    }

    .breakdown-row.negative-row {
        background: rgba(239, 68, 68, 0.1);
        border-color: rgba(239, 68, 68, 0.32);
    }

    .row-top {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 8px;
        font-size: 0.84rem;
    }

    .row-name-group {
        display: flex;
        align-items: center;
        gap: 6px;
        min-width: 0;
    }

    .source-name {
        font-weight: 600;
        color: #f3f4f6;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
    }

    .source-pill.escrow {
        font-size: 0.62rem;
        font-weight: 700;
        letter-spacing: 0.5px;
        padding: 1px 6px;
        border-radius: 999px;
        background: rgba(16, 185, 129, 0.22);
        color: #34d399;
        border: 1px solid rgba(16, 185, 129, 0.45);
        flex-shrink: 0;
    }

    .row-figures {
        display: flex;
        align-items: baseline;
        gap: 4px;
        white-space: nowrap;
        font-variant-numeric: tabular-nums;
    }

    .source-amount {
        font-weight: 700;
        color: #10b981;
    }

    .source-amount.negative {
        color: #f87171;
    }

    .source-pct {
        font-size: 0.76rem;
        color: #d4af37;
        font-weight: 600;
    }

    .source-pct.negative {
        color: #f87171;
    }

    .row-meta {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 8px;
        font-size: 0.74rem;
        color: #9ca3af;
    }

    .daily-rate {
        color: #93c5fd;
        font-variant-numeric: tabular-nums;
        white-space: nowrap;
    }

    .daily-rate.negative {
        color: #f87171;
    }

    .pct-bar-track {
        height: 4px;
        width: 100%;
        background: rgba(255, 255, 255, 0.08);
        border-radius: 999px;
        overflow: hidden;
    }

    .pct-bar-fill {
        height: 100%;
        background: #d4af37;
        border-radius: 999px;
        transition: width 0.25s ease;
    }

    .pct-bar-fill.escrow {
        background: #10b981;
    }

    .pct-bar-fill.negative {
        background: #ef4444;
    }

    .streak-msg {
        min-height: 2em;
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