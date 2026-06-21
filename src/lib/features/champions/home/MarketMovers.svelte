<script lang="ts">
    type Mover = {
        champion_id: number;
        champion_name: string;
        current_payout: number;
        historical_payout: number;
        payout_delta: number;
        image: string;
    };

    let {
        topGainers = [],
        biggestLosers = []
    }: {
        topGainers: Mover[];
        biggestLosers: Mover[];
    } = $props();
</script>

<div class="momentum-panel">
    <div class="momentum-column">
        <h2>📈 Rising Tide</h2>
        <div class="mover-list">
            {#each topGainers as mover}
                <a href="/champion/{encodeURIComponent(mover.champion_name)}" class="mover-row">
                    <img src={mover.image} alt={mover.champion_name} class="mover-avatar" />
                    <span class="mover-name">{mover.champion_name}</span>
                    <span class="mover-delta gainer">+{mover.payout_delta}</span>
                </a>
            {/each}
        </div>
    </div>

    <div class="momentum-column">
        <h2>📉 Sinking Ships</h2>
        <div class="mover-list">
            {#each biggestLosers as mover}
                <a href="/champion/{encodeURIComponent(mover.champion_name)}" class="mover-row">
                    <img src={mover.image} alt={mover.champion_name} class="mover-avatar" />
                    <span class="mover-name">{mover.champion_name}</span>
                    <span class="mover-delta loser">{mover.payout_delta}</span>
                </a>
            {/each}
        </div>
    </div>
</div>

<style>
    .momentum-panel {
        display: flex;
        justify-content: space-between;
        gap: 25px;
        margin-top: 40px;
        text-align: left;
    }

    .momentum-column {
        flex: 1;
        background: rgba(15, 10, 5, 0.6);
        border: 2px solid #3e2723;
        border-radius: 8px;
        padding: 20px;
        box-shadow: 0 10px 30px rgba(0,0,0,0.5);
        backdrop-filter: blur(8px);
    }

    .momentum-column h2 {
        font-size: 1.1rem;
        text-transform: uppercase;
        letter-spacing: 1.5px;
        margin-top: 0;
        margin-bottom: 20px;
        color: #e5c07b;
        font-family: Georgia, serif;
        text-align: center;
        border-bottom: 1px solid #3e2723;
        padding-bottom: 10px;
    }

    .mover-list {
        display: flex;
        flex-direction: column;
        gap: 10px;
    }

    .mover-row {
        display: flex;
        align-items: center;
        background: rgba(255,255,255,0.02);
        padding: 8px 12px;
        border-radius: 6px;
        border: 1px solid rgba(255,255,255,0.03);
        /* ✨ UPDATED: Added link styling overrides and smoothed the transition */
        text-decoration: none;
        color: inherit;
        transition: all 0.2s ease;
    }

    .mover-row:hover { 
        background: rgba(255,255,255,0.06); 
        /* ✨ NEW: A subtle interaction effect! */
        transform: translateX(4px);
        border-color: rgba(212, 175, 55, 0.3);
    }

    .mover-avatar {
        width: 32px;
        height: 32px;
        border-radius: 50%;
        border: 2px solid #5d4037;
        margin-right: 12px;
    }

    .mover-name {
        font-size: 1rem;
        flex-grow: 1;
        color: #f1e0c6;
        font-weight: 500;
    }

    .mover-delta {
        font-size: 1.1rem;
        font-weight: bold;
        font-family: ui-monospace, SFMono-Regular, monospace;
    }

    .gainer { color: #4caf50; }
    .loser { color: #f44336; }

    @media (max-width: 768px) {
        .momentum-panel { flex-direction: column; }
    }
</style>