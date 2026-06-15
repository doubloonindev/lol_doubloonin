<script lang="ts">
    let {
        id,
        image,         // ✨ UPDATED: Matches the server's 'image' key
        displayName,   // ✨ UPDATED: Matches the server's 'displayName' key
        alias,         // ✨ NEW: Specifically grabbed for the URL route!
        score,
        payout,
        isPro = false,
        isActive = false,
        distance = 500,
    }: {
        id: string;
        image: string;
        displayName: string;
        alias: string;
        score: number;
        payout: number;
        isPro?: boolean;
        isActive?: boolean;
        distance?: number;
    } = $props();

    let dynamicWidth = $derived(Math.max(75, 100 - distance / 16));
    let dynamicOpacity = $derived(Math.max(0, 1 - distance / 300));
</script>

<a
    href="/champion/{encodeURIComponent(alias)}"
    data-id={id}
    class="champ-card"
    class:pro-card={isPro}
    class:active={isActive}
    style="
        --card-width: {dynamicWidth}%; 
        --card-opacity: {dynamicOpacity};
        pointer-events: {dynamicOpacity < 0.2 ? 'none' : 'auto'};
    "
>
    <img src={image} alt={displayName} class="champ-avatar" />

    <div class="champ-info">
        <span class="champ-name">{displayName}</span>
        <span class="champ-score">{payout > 0 ? "+" : ""}{payout} doubs/day</span>
    </div>

    <div
        class="champ-payout"
        class:positive={payout > 0}
        class:negative={payout < 0}
    >
        </div>
</a>

<style>
    .champ-card {
        width: var(--card-width, 100%);
        /* ✨ NEW: Bind the opacity to the dynamic JS variable */
        opacity: var(--card-opacity, 1);

        position: relative;
        display: flex;
        align-items: center;
        padding: 12px 15px;
        background-color: #1f2937;
        border-radius: 8px;
        text-decoration: none;
        color: inherit;
        transition:
            transform 0.3s cubic-bezier(0.4, 0, 0.2, 1),
            background-color 0.3s ease,
            border-color 0.3s ease,
            box-shadow 0.3s ease;
        border: 2px solid transparent;
        transform-origin: center;
    }

    .champ-card.pro-card {
        flex-direction: row-reverse;
        margin-left: auto;
    }

    .champ-card:hover {
        background-color: #374151;
    }

    .champ-card.active {
        transform: scale(1.15);
        background-color: #422006;
        border-color: #d97706;
        box-shadow: 0 0 20px rgba(217, 119, 6, 0.4);
        z-index: 10;
        /* Force active cards to be fully opaque just in case */
        opacity: 1;
    }

    .pro-card.active {
        background-color: #451a03;
        border-color: #f59e0b;
        box-shadow: 0 0 20px rgba(245, 158, 11, 0.4);
    }

    .champ-avatar {
        width: 48px;
        height: 48px;
        border-radius: 50%;
        margin-right: 15px;
        border: 2px solid #374151;
    }

    .champ-card.pro-card .champ-avatar {
        margin-right: 0;
        margin-left: 15px;
    }

    .champ-info {
        flex: 1;
        display: flex;
        flex-direction: column;
    }

    .champ-card.pro-card .champ-info {
        text-align: right;
    }

    .champ-name {
        font-weight: bold;
        font-size: 1.1rem;
        color: #ffffff;
        white-space: nowrap;
    }

    .champ-score {
        font-size: 0.9rem;
        color: #d4af37;
        white-space: nowrap;
        text-transform: uppercase;
        letter-spacing: 1px;
    }

    .champ-payout {
        position: absolute;
        top: 50%;
        font-weight: bold;
        font-size: 1.4rem;
        opacity: 0;
        white-space: nowrap;
        pointer-events: none;
        transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
        text-shadow: 0 2px 10px rgba(0, 0, 0, 0.8);
    }

    .champ-card:not(.pro-card) .champ-payout {
        right: 0;
        transform: translate(0, -50%);
    }

    .champ-card:not(.pro-card).active .champ-payout {
        opacity: 1;
        transform: translate(calc(100% + 20px), -50%);
    }

    .champ-card.pro-card .champ-payout {
        left: 0;
        transform: translate(0, -50%);
    }

    .champ-card.pro-card.active .champ-payout {
        opacity: 1;
        transform: translate(calc(-100% - 20px), -50%);
    }

    .champ-payout.positive {
        color: #10b981;
    }
    .champ-payout.negative {
        color: #ef4444;
    }

    @media (max-width: 1100px) {
        .champ-card {
            width: 60% !important;
        }
    }
</style>
