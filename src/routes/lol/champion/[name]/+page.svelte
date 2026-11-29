<script lang="ts">
    import type { PageData, ActionData } from './$types';
    import AssetDetailsTemplate from '$lib/features/market/AssetDetailsTemplate.svelte';
    import ChampionHeader from '$lib/features/champions/details/ChampionHeader.svelte';
    import TopContributors from '$lib/features/champions/details/TopContributors.svelte';

    let { data, form }: { data: PageData; form: ActionData } = $props();

    let asset = $derived({
        id: data.champion.id,
        game: 'lol' as const,
        name: data.champion.name,
        splashUrl: data.champion.splash,
        price: data.champion.price,
        accentColor: '#d4af37'
    });
</script>

<AssetDetailsTemplate
    {asset}
    userFinance={data.userFinance}
    priceHistory={data.priceHistory}
    payoutHistory={data.payoutHistory}
    {form}
    backHref="/lol"
    backLabel="← Back to LoL Market"
>
    {#snippet header()}
        <ChampionHeader champ={data.champion} />
    {/snippet}

    {#snippet belowTerminal()}
        <TopContributors
            players={data.champion.topPlayers}
            teams={data.champion.topTeams}
        />
    {/snippet}
</AssetDetailsTemplate>