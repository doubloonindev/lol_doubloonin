<script lang="ts">
    let {
        id,
        picture,
        name,
        price,
        payout,
        isPro = false,
        isActive = false,
    }: {
        id: string;
        picture: string;
        name: string;
        price: number;
        payout: number;
        isPro?: boolean;
        isActive?: boolean;
    } = $props();
</script>

<a
    href="/champion/{id}"
    data-id={id}
    class="champ-card"
    class:pro-card={isPro}
    class:active={isActive}
>
    <img src={picture} alt={name} class="champ-avatar" />

    <div class="champ-info">
        <span class="champ-name">{name}</span>
        <span class="champ-price">{price.toFixed(2)} DBL</span>
    </div>

    <div
        class="champ-trend"
        class:positive={payout > 0}
        class:negative={payout < 0}
    >
        {payout > 0 ? "+" : ""}{payout}%
    </div>
</a>

<style>
    .champ-card {
        position: relative;
        display: flex;
        align-items: center;
        padding: 12px 15px;
        background-color: #1f2937;
        border-radius: 8px;
        text-decoration: none;
        color: inherit;
        transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
        border: 2px solid transparent;
        transform-origin: center;
    }

    /* ✨ NEW: Reverse the flex direction for Pro cards to put the image on the right */
    .champ-card.pro-card {
        flex-direction: row-reverse;
    }

    .champ-card:hover {
        background-color: #374151;
    }

    .champ-card.active {
        transform: scale(1.15);
        background-color: #1e3a8a;
        border-color: #3b82f6;
        box-shadow: 0 0 20px rgba(59, 130, 246, 0.4);
        z-index: 10;
    }

    .pro-card.active {
        background-color: #4c1d95;
        border-color: #8b5cf6;
        box-shadow: 0 0 20px rgba(139, 92, 246, 0.4);
    }

    .champ-avatar {
        width: 48px;
        height: 48px;
        border-radius: 50%;
        margin-right: 15px;
        border: 2px solid #374151;
    }

    /* ✨ NEW: Adjust avatar margins based on layout direction */
    .champ-card.pro-card .champ-avatar {
        margin-right: 0;
        margin-left: 15px;
    }

    .champ-info {
        flex: 1;
        display: flex;
        flex-direction: column;
    }

    /* ✨ NEW: Right-align the text for Pro cards */
    .champ-card.pro-card .champ-info {
        text-align: right;
    }

    .champ-name {
        font-weight: bold;
        font-size: 1.1rem;
        color: #ffffff;
    }

    .champ-price {
        font-size: 0.9rem;
        color: #9ca3af;
    }

    .champ-trend {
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

    .champ-card:not(.pro-card) .champ-trend {
        right: 0;
        transform: translate(0, -50%);
    }

    .champ-card:not(.pro-card).active .champ-trend {
        opacity: 1;
        transform: translate(calc(100% + 20px), -50%);
    }

    .champ-card.pro-card .champ-trend {
        left: 0;
        transform: translate(0, -50%);
    }

    .champ-card.pro-card.active .champ-trend {
        opacity: 1;
        transform: translate(calc(-100% - 20px), -50%);
    }

    .champ-trend.positive {
        color: #10b981;
    }
    .champ-trend.negative {
        color: #ef4444;
    }
</style>
