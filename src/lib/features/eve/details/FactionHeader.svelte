<!-- src/lib/features/eve/details/FactionHeader.svelte -->
<script lang="ts">
    import Parchment from '$lib/components/pirate/Parchment.svelte';
    import Doubloon from '$lib/components/pirate/Doubloon.svelte';
    import { formatDoubloons, formatDoubloonRate } from '$lib/utils/format';

    interface Faction {
        id: number | string;
        name: string;
        icon?: string;
        accentColor?: string;
    }

    let {
        faction,
        payout = null,
        stolenAmount = 0,
        escrowAmount = null
    }: {
        faction: Faction;
        payout?: number | null;
        stolenAmount?: number | null;
        escrowAmount?: number | null;
    } = $props();

    // Falls back to CCP's Image Server (NPC factions use the /corporations/ path)
    let logoUrl = $derived(
        faction.icon ?? `https://images.evetech.net/corporations/${faction.id}/logo?size=256`
    );

    let isPirate = $derived(escrowAmount !== null && escrowAmount !== undefined);

    let primaryValue = $derived.by(() => {
        const raw = isPirate ? escrowAmount : payout;
        if (raw == null) return null;
        const num = Number(raw);
        return Math.abs(num) < 0.005 ? 0 : num;
    });

    let formattedCoin = $derived.by(() => {
        if (primaryValue === null) return '—';
        if (isPirate) return formatDoubloons(primaryValue, 0);
        return formatDoubloonRate(primaryValue, 0);
    });

    let isNegative = $derived(!isPirate && primaryValue !== null && primaryValue < 0);
    let bleed = $derived(Number(stolenAmount ?? 0));
</script>

<div class="faction-header-wrap">
    <Parchment padding="md" variant={1} class="faction-parchment">
        <div class="header-inner">
            <div class="identity">
                <div
                    class="crest-frame"
                    style:--faction-accent={faction.accentColor ?? '#7c4a03'}
                >
                    <img src={logoUrl} alt={faction.name} class="avatar" />
                </div>

                <div class="title-block">
                    <span class="eyebrow">
                        {isPirate ? 'Pirate Insurgency' : 'Empire Faction'}
                    </span>
                    <h1>{faction.name}</h1>
                </div>
            </div>

            <div class="coins-group">
                <div class="coin-slot" class:negative-coin={isNegative}>
                    <Doubloon
                        value={formattedCoin}
                        label={isPirate ? 'Stolen / share' : 'Daily payout'}
                        size="md"
                        surface="parchment"
                        variant={1}
                    />
                </div>

                {#if bleed > 0}
                    <div class="coin-slot negative-coin">
                        <Doubloon
                            value={formatDoubloonRate(-bleed, 0)}
                            label="Pirate bleed / day"
                            size="sm"
                            surface="parchment"
                            variant={3}
                        />
                    </div>
                {/if}
            </div>
        </div>
    </Parchment>
</div>

<style>
    .faction-header-wrap {
        margin-bottom: 2.25rem;
    }

    .header-inner {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 1.5rem;
        flex-wrap: wrap;
    }

    .identity {
        display: flex;
        align-items: center;
        gap: 1.25rem;
        min-width: 0;
    }

    .crest-frame {
        width: 96px;
        height: 96px;
        border-radius: 50%;
        padding: 8px;
        box-sizing: border-box;
        flex-shrink: 0;
        background: radial-gradient(circle at 35% 30%, #24170c 0%, #0e0905 100%);
        border: 3px solid var(--faction-accent, #7c4a03);
        box-shadow:
            0 4px 14px rgba(28, 14, 4, 0.45),
            inset 0 0 12px rgba(0, 0, 0, 0.7);
        display: flex;
        align-items: center;
        justify-content: center;
    }

    .avatar {
        width: 100%;
        height: 100%;
        border-radius: 50%;
        object-fit: contain;
    }

    .title-block {
        display: flex;
        flex-direction: column;
        gap: 0.15rem;
        min-width: 0;
    }

    .eyebrow {
        font-family: 'EB Garamond', Georgia, serif;
        font-size: 0.85rem;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.1em;
        color: #7c4a03;
    }

    h1 {
        margin: 0;
        font-family: 'Pirata One', Georgia, serif;
        font-size: clamp(2.1rem, 4.5vw, 3.2rem);
        font-weight: 400;
        letter-spacing: 0.03em;
        color: #2b180a;
        line-height: 1.05;
    }

    .coins-group {
        display: flex;
        align-items: center;
        gap: 1.5rem;
        flex-wrap: wrap;
    }

    .coin-slot {
        display: flex;
        align-items: center;
        justify-content: center;
    }

    .negative-coin :global(.emblem) {
        color: #7a120d;
    }

    @media (max-width: 720px) {
        .header-inner {
            flex-direction: column;
            align-items: center;
            text-align: center;
        }

        .identity {
            flex-direction: column;
            gap: 0.85rem;
        }

        .coins-group {
            justify-content: center;
        }
    }
</style>