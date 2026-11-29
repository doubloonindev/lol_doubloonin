<script lang="ts">
    interface Faction {
        id: number | string;
        name: string;
        icon?: string;
    }

    let {
        faction,
        payout = null,
        stolenAmount = 0
    }: {
        faction: Faction;
        payout?: number | null;
        stolenAmount?: number | null;
    } = $props();

    // Falls back to CCP's Image Server (NPC factions use the /corporations/ path)
    let logoUrl = $derived(
        faction.icon ?? `https://images.evetech.net/corporations/${faction.id}/logo?size=256`
    );

    let formattedPayout = $derived(
        payout === null || payout === undefined
            ? 'Pending'
            : `${payout > 0 ? '+' : ''}${Number(payout).toFixed(2)} DBL Payout`
    );

    let bleed = $derived(Number(stolenAmount ?? 0));
</script>

<div class="header">
    <img src={logoUrl} alt={faction.name} class="avatar" />
    <div>
        <h1>{faction.name}</h1>
        <div class="payout-row">
            <p
                class="payout-tag"
                class:positive={payout !== null && payout > 0}
                class:negative={payout !== null && payout < 0}
            >
                {formattedPayout}
            </p>

            {#if bleed > 0}
                <span class="bleed-badge">🏴‍☠️ -{bleed.toFixed(2)} DBL/day</span>
            {/if}
        </div>
    </div>
</div>

<style>
    .header {
        display: flex;
        align-items: center;
        gap: 30px;
        margin-bottom: 50px;
    }

    .avatar {
        width: 120px;
        height: 120px;
        border-radius: 50%;
        object-fit: contain;
        background: rgba(10, 10, 15, 0.75);
        padding: 10px;
        box-sizing: border-box;
        border: 4px solid var(--accent, #d4af37);
        box-shadow: 0 0 30px color-mix(in srgb, var(--accent, #d4af37) 35%, transparent);
    }

    h1 {
        font-size: 3.5rem;
        margin: 0 0 10px 0;
        color: white;
        text-shadow: 0 4px 20px rgba(0, 0, 0, 0.8);
        line-height: 1.05;
    }

    .payout-row {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 14px;
    }

    .payout-tag {
        font-size: 1.5rem;
        font-weight: bold;
        margin: 0;
        color: #9ca3af;
    }

    .payout-tag.positive {
        color: #10b981;
    }

    .payout-tag.negative {
        color: #ef4444;
    }

    .bleed-badge {
        font-size: 0.9rem;
        font-weight: 600;
        color: #f87171;
        background: rgba(239, 68, 68, 0.12);
        border: 1px solid rgba(239, 68, 68, 0.35);
        padding: 4px 10px;
        border-radius: 6px;
    }

    @media (max-width: 600px) {
        .header {
            flex-direction: column;
            text-align: center;
            gap: 20px;
        }

        h1 {
            font-size: 2.5rem;
        }

        .payout-row {
            justify-content: center;
        }
    }
</style>