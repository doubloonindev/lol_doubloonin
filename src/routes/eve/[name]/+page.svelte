<!-- src/routes/eve/[name]/+page.svelte -->
<script lang="ts">
    import type { PageData, ActionData } from './$types';
    import AssetDetailsTemplate from '$lib/features/market/AssetDetailsTemplate.svelte';
    import FactionHeader from '$lib/features/eve/details/FactionHeader.svelte';
    import PirateCampaignHistory from '$lib/features/eve/details/PirateCampaignHistory.svelte';

    let { data, form }: { data: PageData; form: ActionData } = $props();

    // Fallback faction accent colors if not provided directly by the DB/loader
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

    let asset = $derived({
        id: data.faction.assetId ?? data.faction.id, // UUID from market_assets for TradeTerminal
        game: 'eve' as const,
        name: data.faction.name,
        splashUrl: data.faction.splash,
        price: data.faction.price,
        accentColor: data.faction.accentColor ?? FACTION_COLORS[Number(data.faction.id)] ?? '#d4af37'
    });
</script>

<AssetDetailsTemplate
    {asset}
    userFinance={data.userFinance}
    priceHistory={data.priceHistory}
    payoutHistory={data.payoutHistory}
    {form}
    backHref="/eve"
    backLabel="← Back to EVE Market"
    chartTitle="Faction Market History"
>
    {#snippet header()}
        <FactionHeader
            faction={data.faction}
            payout={data.latestPayout}
            stolenAmount={data.currentPayout?.stolen_amount}
            escrowAmount={pirateEscrow}
        />
    {/snippet}

    {#snippet belowTerminal()}
        {#if data.isPirate}
            <PirateCampaignHistory
                factionId={data.factionId}
                campaigns={data.recentCampaigns}
            />
        {/if}
    {/snippet}
</AssetDetailsTemplate>