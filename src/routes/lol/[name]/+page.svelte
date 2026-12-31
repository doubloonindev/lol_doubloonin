<script lang="ts">
    import type { PageData, ActionData } from './$types';
    import AssetDetailsTemplate from '$lib/features/market/AssetDetailsTemplate.svelte';
    import TopContributors from '$lib/features/lol/details/TopContributors.svelte';
    import ChampionAvatar from '$lib/components/lol/ChampionAvatar.svelte';
    import type { AssetMetric } from '$lib/types/market';
    import { formatDoubloonRate } from '$lib/utils/format';

    let { data, form }: { data: PageData; form: ActionData } = $props();

    let asset = $derived({
        id: data.champion.id,
        game: 'lol' as const,
        name: data.champion.name,
        splashUrl: data.champion.splash,
        price: data.champion.price,
        accentColor: '#d4af37',
        metrics: [
            {
                label: 'Daily Payout',
                value: formatDoubloonRate(data.champion.payout ?? 0, 0),
                negative: (data.champion.payout ?? 0) < 0,
                variant: 2
            }
        ] satisfies AssetMetric[]
    });

    let metrics = $derived<AssetMetric[]>([
    {
        label: 'Daily Payout',
        value: formatDoubloonRate(data.champion.payout ?? 0, 0),
        negative: (data.champion.payout ?? 0) < 0,
        variant: 2
    }
]);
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
    {#snippet avatar()}
        <ChampionAvatar
            champion={{
                displayName: data.champion.apiName || data.champion.name,
                alias: data.champion.name,
                id: data.champion.id,
                image: data.champion.icon
            }}
            alt={data.champion.name}
            size={96}
            surface="header"
            eager={true}
        />
    {/snippet}

    {#snippet belowTerminal()}
        <TopContributors
            players={data.champion.topPlayers}
            teams={data.champion.topTeams}
        />
    {/snippet}
</AssetDetailsTemplate>