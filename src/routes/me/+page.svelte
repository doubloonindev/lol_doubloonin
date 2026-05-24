<script lang="ts">
    import { enhance } from "$app/forms"; // ✨ Import enhance
    import type { PageData, ActionData } from "./$types";

    let { data, form }: { data: PageData; form: ActionData } = $props();
    let profile = $derived(data.profile);

    let yieldPerMs = $derived(profile.dailyYield / 86400000);

    // ✨ Initialize with the REAL pending amount from the server
    let visualPendingPayout = $state(profile.pendingPayout);

    // ✨ Keep the ticker perfectly in sync if SvelteKit refreshes the page data behind the scenes
    $effect(() => {
        visualPendingPayout = profile.pendingPayout;
    });

    $effect(() => {
        if (profile.dailyYield <= 0) return;

        const ticker = setInterval(() => {
            visualPendingPayout += yieldPerMs * 50;
        }, 50);

        return () => clearInterval(ticker);
    });
</script>

<div class="profile-container">
    <div class="header">
        <h1>Captain's Ledger</h1>
        <p class="email-tag">{profile.email}</p>
        <a href="/" class="back-button">← Back to Market</a>
    </div>

    <div class="financial-overview">
        <div class="overview-card highlight">
            <h3>Total Net Worth</h3>
            <span class="big-number">{profile.netWorth} <span>DBL</span></span>
            <p class="subtext">Liquid + Asset Value</p>
        </div>

        <div class="overview-card">
            <h3>Liquid Balance</h3>
            <span class="big-number">{profile.balance} <span>DBL</span></span>
            <p class="subtext">Available to Trade</p>
        </div>

        <div class="overview-card highlight">
            <h3>Pending Payout</h3>
            <span class="big-number" style="font-family: monospace;">
                {visualPendingPayout.toFixed(4)} <span>DBL</span>
            </span>

            <form
                method="POST"
                action="?/redeem"
                style="margin-top: 15px;"
                use:enhance={() => {
                    return async ({ update }) => {
                        await update(); // This tells SvelteKit to seamlessly refresh the page data!
                    };
                }}
            >
                <button class="redeem-btn" disabled={visualPendingPayout < 1}>
                    Claim Funds
                </button>
            </form>
        </div>
    </div>

    <div class="portfolio-section">
        <h2>Your Positions</h2>

        {#if profile.portfolio.length === 0}
            <div class="empty-state">
                <p>Your cargo hold is empty.</p>
                <a href="/" class="market-link">Browse the Market</a>
            </div>
        {:else}
            <div class="holdings-grid">
                <div class="grid-header">
                    <div class="col-champ">Asset</div>
                    <div class="col-shares">Shares</div>
                    <div class="col-price">Avg Buy / Current</div>
                    <div class="col-value">Total Value</div>
                    <div class="col-yield">Daily Yield</div>
                </div>

                {#each profile.portfolio as item}
                    <a
                        href="/champion/{encodeURIComponent(item.name)}"
                        class="holding-row"
                    >
                        <div class="col-champ">
                            <img src={item.image} alt={item.name} />
                            <strong>{item.name}</strong>
                        </div>
                        <div class="col-shares">
                            {item.shares}
                        </div>
                        <div class="col-price">
                            <span class="avg">{item.avgBuyPrice}</span> →
                            <span class="current">{item.currentPrice}</span>
                        </div>
                        <div class="col-value">
                            {item.totalValue} DBL
                        </div>
                        <div
                            class="col-yield"
                            class:positive-text={item.dailyContribution > 0}
                            class:negative-text={item.dailyContribution < 0}
                        >
                            {item.dailyContribution > 0
                                ? "+"
                                : ""}{item.dailyContribution} DBL
                        </div>
                    </a>
                {/each}
            </div>
        {/if}
    </div>
</div>

<style>
    :global(body) {
        background-color: #030712;
        margin: 0;
        color: #e5e7eb;
        font-family:
            system-ui,
            -apple-system,
            sans-serif;
    }

    .profile-container {
        max-width: 1200px;
        margin: 0 auto;
        padding: 60px 20px;
    }

    .header {
        margin-bottom: 40px;
        position: relative;
    }

    h1 {
        font-size: 3rem;
        margin: 0;
        color: white;
    }

    .email-tag {
        color: #9ca3af;
        margin-top: 5px;
        font-size: 1.1rem;
    }

    .back-button {
        position: absolute;
        top: 0;
        right: 0;
        color: #d4af37;
        text-decoration: none;
        font-weight: bold;
        letter-spacing: 1px;
        text-transform: uppercase;
        border: 1px solid rgba(212, 175, 55, 0.3);
        padding: 10px 20px;
        border-radius: 8px;
        background: rgba(3, 7, 18, 0.6);
        transition: all 0.2s ease;
    }

    .back-button:hover {
        background: rgba(212, 175, 55, 0.2);
        color: #fce68a;
    }

    /* Financial Overview Cards */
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
    .overview-card.positive .big-number {
        color: #10b981;
    }
    .overview-card.negative .big-number {
        color: #ef4444;
    }

    .subtext {
        margin: 15px 0 0 0;
        color: #6b7280;
        font-size: 0.9rem;
    }

    /* Portfolio Section */
    .portfolio-section h2 {
        border-bottom: 2px solid #374151;
        padding-bottom: 15px;
        margin-bottom: 20px;
        color: white;
    }

    .empty-state {
        text-align: center;
        padding: 60px;
        background: #111827;
        border-radius: 16px;
        border: 1px dashed #374151;
    }

    .market-link {
        display: inline-block;
        margin-top: 15px;
        padding: 12px 24px;
        background: #d4af37;
        color: #030712;
        text-decoration: none;
        font-weight: bold;
        border-radius: 8px;
    }

    /* Holdings Grid */
    .holdings-grid {
        display: flex;
        flex-direction: column;
        gap: 10px;
    }

    .grid-header {
        display: flex;
        padding: 0 20px 10px 20px;
        color: #9ca3af;
        font-size: 0.85rem;
        text-transform: uppercase;
        letter-spacing: 1px;
        border-bottom: 1px solid #374151;
    }

    .holding-row {
        display: flex;
        align-items: center;
        padding: 15px 20px;
        background: #1f2937;
        border-radius: 12px;
        text-decoration: none;
        color: white;
        transition:
            transform 0.2s,
            background 0.2s;
        border: 1px solid transparent;
    }

    .holding-row:hover {
        background: #374151;
        transform: scale(1.01);
        border-color: #4b5563;
    }

    /* Column Sizing */
    .col-champ {
        flex: 2;
        display: flex;
        align-items: center;
        gap: 15px;
        font-size: 1.1rem;
    }
    .col-shares {
        flex: 1;
        font-weight: bold;
        font-size: 1.2rem;
    }
    .col-price {
        flex: 1.5;
        color: #9ca3af;
    }
    .col-value {
        flex: 1;
        font-weight: bold;
    }
    .col-yield {
        flex: 1;
        text-align: right;
        font-weight: bold;
    }

    .col-champ img {
        width: 40px;
        height: 40px;
        border-radius: 50%;
        border: 2px solid #4b5563;
    }

    .col-price .avg {
        color: #d1d5db;
    }
    .col-price .current {
        color: #d4af37;
        font-weight: bold;
    }

    .positive-text {
        color: #10b981;
    }
    .negative-text {
        color: #ef4444;
    }

    @media (max-width: 768px) {
        .grid-header {
            display: none;
        }
        .holding-row {
            flex-direction: column;
            align-items: flex-start;
            gap: 10px;
            padding: 20px;
        }
        .col-champ,
        .col-shares,
        .col-price,
        .col-value,
        .col-yield {
            width: 100%;
            text-align: left;
        }
        .col-yield {
            text-align: left;
        }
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
</style>
