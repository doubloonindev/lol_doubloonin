<script lang="ts">
    import InsurgencyCard from './InsurgencyCard.svelte';
    import Parchment from '$lib/components/pirate/Parchment.svelte';

    let { campaigns = [] }: { campaigns?: any[] } = $props();

    const sortByNewest = (a: any, b: any) => {
        const aTime = a.created_at ? new Date(a.created_at).getTime() : 0;
        const bTime = b.created_at ? new Date(b.created_at).getTime() : 0;
        return bTime - aTime || Number(b.campaign_id ?? 0) - Number(a.campaign_id ?? 0);
    };

    // Skip index 0 for each faction since the latest campaign is always featured at the top
    let guristasPast = $derived(
        campaigns
            .filter((c) => Number(c.pirate_faction_id) === 500010)
            .sort(sortByNewest)
            .slice(1)
    );

    let angelPast = $derived(
        campaigns
            .filter((c) => Number(c.pirate_faction_id) === 500011)
            .sort(sortByNewest)
            .slice(1)
    );

    let hasPastCampaigns = $derived(guristasPast.length > 0 || angelPast.length > 0);
</script>

{#if hasPastCampaigns}
    <section class="previous-campaigns" aria-label="Previous Insurgency Campaigns">
        <div class="section-header">
            <h2>Previous Campaigns</h2>
            <p>Historical pirate FOB insurgencies and settled escrow pots by warzone.</p>
        </div>

        <div class="sides-grid">
            <div class="side-column">
                <h3 class="side-title">Guristas Pirates</h3>
                {#if guristasPast.length > 0}
                    <div class="cards-stack">
                        {#each guristasPast as campaign, i (campaign.campaign_id ?? i)}
                            <InsurgencyCard
                                {campaign}
                                parchmentVariant={((i % 2) + 1) as 1 | 2}
                                coinVariant={((i % 4) + 1) as 1 | 2 | 3 | 4}
                            />
                        {/each}
                    </div>
                {:else}
                    <Parchment padding="md" variant={3}>
                        <p class="empty-side">No previous Guristas campaigns recorded.</p>
                    </Parchment>
                {/if}
            </div>

            <div class="side-column">
                <h3 class="side-title">Angel Cartel</h3>
                {#if angelPast.length > 0}
                    <div class="cards-stack">
                        {#each angelPast as campaign, i (campaign.campaign_id ?? i)}
                            <InsurgencyCard
                                {campaign}
                                parchmentVariant={(((i + 1) % 2) + 1) as 1 | 2}
                                coinVariant={(((i + 2) % 4) + 1) as 1 | 2 | 3 | 4}
                            />
                        {/each}
                    </div>
                {:else}
                    <Parchment padding="md" variant={3}>
                        <p class="empty-side">No previous Angel Cartel campaigns recorded.</p>
                    </Parchment>
                {/if}
            </div>
        </div>
    </section>
{/if}

<style>
    .previous-campaigns {
        margin-top: 2.5rem;
        margin-bottom: 3rem;
    }

    .section-header {
        margin-bottom: 1.5rem;
        border-bottom: 1px solid rgba(212, 175, 55, 0.25);
        padding-bottom: 0.85rem;
    }

    .section-header h2 {
        margin: 0 0 0.25rem;
        font-family: 'Pirata One', Georgia, serif;
        font-size: clamp(1.65rem, 3.5vw, 2.2rem);
        font-weight: 400;
        letter-spacing: 0.04em;
        color: #e0cfa1;
        text-shadow: 0 4px 8px rgba(0, 0, 0, 0.8);
    }

    .section-header p {
        margin: 0;
        font-family: 'EB Garamond', Georgia, serif;
        font-style: italic;
        font-size: 1.05rem;
        color: #b39e72;
    }

    .sides-grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 1.5rem;
        align-items: start;
    }

    .side-column {
        display: flex;
        flex-direction: column;
        gap: 0.85rem;
    }

    .side-title {
        margin: 0;
        font-family: 'EB Garamond', Georgia, serif;
        font-size: 1rem;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.12em;
        color: #d4af37;
    }

    .cards-stack {
        display: flex;
        flex-direction: column;
        gap: 1.25rem;
    }

    .empty-side {
        margin: 0.5rem 0;
        text-align: center;
        font-family: 'EB Garamond', Georgia, serif;
        font-style: italic;
        font-size: 1rem;
        color: #543218;
    }

    @media (max-width: 820px) {
        .sides-grid {
            grid-template-columns: 1fr;
        }
    }
</style>