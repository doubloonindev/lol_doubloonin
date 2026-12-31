<!-- src/routes/eve/+page.svelte -->
<script lang="ts">
    import WarzoneMap from '$lib/features/eve/WarzoneMap.svelte';
    import InsurgencyCard from '$lib/features/eve/InsurgencyCard.svelte';
    import PreviousCampaigns from '$lib/features/eve/PreviousCampaigns.svelte';
    import Parchment from '$lib/components/pirate/Parchment.svelte';

    let { data } = $props();

    let escrows = $derived(data.escrows ?? []);
    let systems = $derived(data?.warzoneSystems || []);
    let payouts = $derived(data?.payouts ?? []);

    let latestInsurgencies = $derived.by(() => {
        const byFaction = new Map<number, any>();

        for (const e of escrows) {
            const fid = Number(e.pirate_faction_id ?? 0);
            if (!fid) continue;

            const existing = byFaction.get(fid);
            const existingTime = existing?.created_at ? new Date(existing.created_at).getTime() : 0;
            const currentTime = e.created_at ? new Date(e.created_at).getTime() : 0;

            if (!existing || currentTime > existingTime) {
                byFaction.set(fid, e);
            }
        }

        return Array.from(byFaction.values()).sort(
            (a, b) => Number(a.pirate_faction_id ?? 0) - Number(b.pirate_faction_id ?? 0)
        );
    });
</script>

<div class="eve-dashboard">
    <header class="dashboard-header">
        <h1>EVE Online Faction Warfare</h1>
        <p>Live factional warfare topology and active pirate FOB escrows.</p>
    </header>

    {#if latestInsurgencies.length > 0}
        <section class="insurgency-section" aria-label="Current Insurgencies">
            <div class="insurgency-grid">
                {#each latestInsurgencies as campaign, i (campaign.campaign_id ?? campaign.pirate_faction_id ?? i)}
                    <InsurgencyCard
                        {campaign}
                        parchmentVariant={((i % 2) + 1) as 1 | 2}
                        coinVariant={((i % 4) + 1) as 1 | 2 | 3 | 4}
                    />
                {/each}
            </div>
        </section>
    {/if}

    <section class="map-section" aria-label="Live Warzone Map">
        {#if systems.length > 0}
            <WarzoneMap {systems} {escrows} {payouts} />
        {:else}
            <Parchment padding="md" variant={3}>
                <p class="empty-text">No warzone topology data available right now.</p>
            </Parchment>
        {/if}
    </section>

    <PreviousCampaigns campaigns={escrows} />
</div>

<style>
    .eve-dashboard {
        max-width: 1200px;
        margin: 0 auto;
        animation: fadeIn 0.3s ease-out;
    }

    .dashboard-header {
        margin-bottom: 1.5rem;
        border-bottom: 1px solid rgba(212, 175, 55, 0.25);
        padding-bottom: 1rem;
    }

    .dashboard-header h1 {
        margin: 0 0 0.35rem;
        font-family: 'Pirata One', Georgia, serif;
        font-size: clamp(2rem, 4.5vw, 2.85rem);
        font-weight: 400;
        letter-spacing: 0.04em;
        color: #e0cfa1;
        text-shadow: 0 4px 8px rgba(0, 0, 0, 0.8);
    }

    .dashboard-header p {
        margin: 0;
        font-family: 'EB Garamond', Georgia, serif;
        font-style: italic;
        font-size: 1.1rem;
        color: #b39e72;
    }

    .insurgency-section {
        margin-bottom: 0.5rem;
    }

    .insurgency-grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 1.5rem;
    }

   .map-section {
        display: flex;
        flex-direction: column;
        align-items: center;
        width: 100%;
        margin-bottom: 5rem;
        overflow: visible;
    }

    .empty-text {
        margin: 0.75rem 0;
        text-align: center;
        font-family: 'EB Garamond', Georgia, serif;
        font-style: italic;
        font-size: 1.05rem;
        color: #543218;
    }

    @media (max-width: 820px) {
        .insurgency-grid {
            grid-template-columns: 1fr;
        }
    }

    @keyframes fadeIn {
        from { opacity: 0; transform: translateY(5px); }
        to { opacity: 1; transform: translateY(0); }
    }
</style>