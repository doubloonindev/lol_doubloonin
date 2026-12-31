<!-- src/routes/eve/[name]/+page.svelte -->
<script lang="ts">
    import type { PageData, ActionData } from './$types';
    import AssetDetailsTemplate from '$lib/features/market/AssetDetailsTemplate.svelte';
    import PirateCampaignHistory from '$lib/features/eve/details/PirateCampaignHistory.svelte';
    import type { AssetMetric } from '$lib/types/market';
    import { formatDoubloonRate, formatDoubloons } from '$lib/utils/format';

    let { data, form }: { data: PageData; form: ActionData } = $props();

    const FACTION_COLORS: Record<number, string> = {
        500001: '#38bdf8', // Caldari State
        500002: '#ef4444', // Minmatar Republic
        500003: '#d4af37', // Amarr Empire
        500004: '#10b981', // Gallente Federation
        500010: '#a855f7', // Guristas Pirates
        500011: '#f97316'  // Angel Cartel
    };

    let pirateEscrow = $derived(
        data.isPirate ? Number(data.currentPayout?.escrow_pot ?? 0) : null
    );

    let metrics = $derived.by(() => {
        const list: AssetMetric[] = [
            {
                label: data.isPirate ? 'Stolen / share' : 'Daily Payout',
                value: data.isPirate
                    ? formatDoubloons(pirateEscrow ?? 0, 0)
                    : data.latestPayout == null
                      ? '—'
                      : formatDoubloonRate(data.latestPayout, 0),
                negative: !data.isPirate && (data.latestPayout ?? 0) < 0,
                variant: 2
            }
        ];

        const bleed = Number(data.currentPayout?.stolen_amount ?? 0);
        if (bleed > 0) {
            list.push({
                label: 'Pirate Bleed / Day',
                value: formatDoubloonRate(-bleed, 0),
                negative: true,
                variant: 4
            });
        }

        return list;
    });

    let asset = $derived({
        id: data.faction.assetId ?? data.faction.id,
        game: 'eve' as const,
        name: data.faction.name,
        splashUrl: data.faction.splash,
        price: data.faction.price,
        accentColor: data.faction.accentColor ?? FACTION_COLORS[Number(data.faction.id)] ?? '#d4af37',
        metrics
    });
</script>

<AssetDetailsTemplate
    {asset}
    userFinance={data.userFinance}
    priceHistory={data.priceHistory}
    payoutHistory={data.payoutHistory}
    {form}
    eyebrow={data.isPirate ? 'Pirate Insurgency' : 'Empire Faction'}
    backHref="/eve"
    backLabel="← Back to EVE Market"
    chartTitle="Faction Market History"
>
    {#snippet avatar()}
        <div
            class="crest-frame"
            style:--faction-accent={data.faction.accentColor ?? '#7c4a03'}
        >
            <img
                src={`https://images.evetech.net/corporations/${data.faction.id}/logo?size=256`}
                alt={data.faction.name}
                class="faction-logo"
            />
        </div>
    {/snippet}

    {#snippet belowTerminal()}
        <PirateCampaignHistory
            factionId={data.factionId}
            campaigns={data.recentCampaigns}
            sharesOwned={data.userFinance.sharesOwned}
        />
    {/snippet}
</AssetDetailsTemplate>

<style>
    .crest-frame {
        width: 96px;
        height: 96px;
        border-radius: 50%;
        padding: 8px;
        box-sizing: border-box;
        flex-shrink: 0;
        background: radial-gradient(circle at 35% 30%, #24170c 0%, #0e0905 100%);
        border: 3px solid var(--faction-accent, #7c4a03);
        box-shadow: inset 0 0 12px rgba(0, 0, 0, 0.7);
        display: flex;
        align-items: center;
        justify-content: center;
        overflow: hidden;
    }

    .faction-logo {
        width: 100%;
        height: 100%;
        border-radius: 50%;
        object-fit: contain;
        display: block;
    }
</style>