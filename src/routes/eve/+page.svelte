<!-- src/routes/eve/+page.svelte -->
<script lang="ts">
    import WarzoneMap from '$lib/features/eve/WarzoneMap.svelte';
    import Parchment from '$lib/components/pirate/Parchment.svelte';
    import Doubloon from '$lib/components/pirate/Doubloon.svelte';
    import { formatDoubloons } from '$lib/utils/format';

    let { data } = $props();

    let escrows = $derived(data.escrows ?? []);
    let systems = $derived(data?.warzoneSystems || []);
    let payouts = $derived(data?.payouts ?? []);

    const PIRATE_META: Record<
        number,
        {
            name: string;
            href: string;
            victims: [
                { key: 'caldari_dbln' | 'amarr_dbln'; name: string; href: string; ink: string; bar: string },
                { key: 'gallente_dbln' | 'minmatar_dbln'; name: string; href: string; ink: string; bar: string }
            ];
        }
    > = {
        500010: {
            name: 'Guristas Pirates',
            href: '/eve/guristas-pirates',
            victims: [
                {
                    key: 'caldari_dbln',
                    name: 'Caldari State',
                    href: '/eve/caldari-state',
                    ink: '#164e63',
                    bar: '#0284c7'
                },
                {
                    key: 'gallente_dbln',
                    name: 'Gallente Federation',
                    href: '/eve/gallente-federation',
                    ink: '#14532d',
                    bar: '#16a34a'
                }
            ]
        },
        500011: {
            name: 'Angel Cartel',
            href: '/eve/angel-cartel',
            victims: [
                {
                    key: 'amarr_dbln',
                    name: 'Amarr Empire',
                    href: '/eve/amarr-empire',
                    ink: '#7c4a03',
                    bar: '#b45309'
                },
                {
                    key: 'minmatar_dbln',
                    name: 'Minmatar Republic',
                    href: '/eve/minmatar-republic',
                    ink: '#7f1d1d',
                    bar: '#b91c1c'
                }
            ]
        }
    };

    let activeInsurgencies = $derived.by(() => {
        const active = escrows.filter(
            (e: any) => String(e.status ?? 'ACTIVE').toUpperCase() === 'ACTIVE'
        );
        return active.sort(
            (a: any, b: any) => Number(a.pirate_faction_id ?? 0) - Number(b.pirate_faction_id ?? 0)
        );
    });

    function formatDate(iso?: string | null): string {
        if (!iso) return 'Unknown';
        return new Date(iso).toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric'
        });
    }

    function formatDuration(iso?: string | null): string {
        if (!iso) return '—';
        const diffHours = Math.max(1, Math.floor((Date.now() - new Date(iso).getTime()) / 3600000));
        const days = Math.floor(diffHours / 24);
        const hours = diffHours % 24;
        return days === 0 ? `${hours}h` : `${days}d ${hours}h`;
    }
</script>

<div class="eve-dashboard">
    <header class="dashboard-header">
        <h1>EVE Online Faction Warfare</h1>
        <p>Live factional warfare topology and active pirate FOB escrows.</p>
    </header>

    {#if activeInsurgencies.length > 0}
        <section class="insurgency-section" aria-label="Active Insurgencies">
            <div class="insurgency-grid">
                {#each activeInsurgencies as campaign, i (campaign.campaign_id ?? campaign.pirate_faction_id ?? i)}
                    {@const meta = PIRATE_META[Number(campaign.pirate_faction_id)] ?? {
                        name: 'Pirate Insurgency',
                        href: '/eve',
                        victims: [
                            {
                                key: 'caldari_dbln',
                                name: 'Caldari State',
                                href: '/eve/caldari-state',
                                ink: '#164e63',
                                bar: '#0284c7'
                            },
                            {
                                key: 'gallente_dbln',
                                name: 'Gallente Federation',
                                href: '/eve/gallente-federation',
                                ink: '#14532d',
                                bar: '#16a34a'
                            }
                        ]
                    }}
                    {@const v1Amount = Number(campaign[meta.victims[0].key] ?? 0)}
                    {@const v2Amount = Number(campaign[meta.victims[1].key] ?? 0)}
                    {@const totalSiphoned = v1Amount + v2Amount}
                    {@const v1Pct = totalSiphoned > 0 ? (v1Amount / totalSiphoned) * 100 : 50}

                    <Parchment padding="md" variant={((i % 2) + 1) as 1 | 2} class="insurgency-card">
                        <div class="card-inner">
                            <div class="card-top">
                                <div>
                                    <a href={meta.href} class="faction-link faction-eyebrow">
                                        {meta.name}
                                    </a>
                                    <h2 class="fob-title">
                                        <a href={meta.href} class="faction-link fob-link">
                                            FOB: {campaign.fob_system_name ?? 'Unknown System'}
                                        </a>
                                    </h2>
                                    {#if campaign.created_at}
                                        <p class="fob-meta">
                                            Deployed {formatDate(campaign.created_at)}
                                            <span class="dot">•</span>
                                            Active for <strong>{formatDuration(campaign.created_at)}</strong>
                                        </p>
                                    {/if}
                                </div>
                                <span class="active-badge">Active</span>
                            </div>

                            <hr class="ink-divider" />

                            <div class="coin-row">
                                <Doubloon
                                    value={formatDoubloons(Number(campaign.accumulated_dbln ?? 0))}
                                    label="Stolen per share"
                                    size="md"
                                    surface="parchment"
                                    variant={((i % 4) + 1) as 1 | 2 | 3 | 4}
                                />
                            </div>

                            <div class="victim-split">
                                <div class="split-header">
                                    <a
                                        href={meta.victims[0].href}
                                        class="faction-link victim-link"
                                        style="color: {meta.victims[0].ink}"
                                    >
                                        {meta.victims[0].name}: <strong>-{formatDoubloons(v1Amount)}</strong>
                                    </a>
                                    <a
                                        href={meta.victims[1].href}
                                        class="faction-link victim-link"
                                        style="color: {meta.victims[1].ink}"
                                    >
                                        {meta.victims[1].name}: <strong>-{formatDoubloons(v2Amount)}</strong>
                                    </a>
                                </div>
                                <div class="split-bar" aria-hidden="true">
                                    <div
                                        class="split-seg"
                                        style="width: {v1Pct}%; background: {meta.victims[0].bar}"
                                    ></div>
                                    <div
                                        class="split-seg"
                                        style="width: {100 - v1Pct}%; background: {meta.victims[1].bar}"
                                    ></div>
                                </div>
                            </div>
                        </div>
                    </Parchment>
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

    :global(.insurgency-card) {
        display: flex;
        flex-direction: column;
    }

    :global(.insurgency-card .parchment-content) {
        display: flex;
        flex-direction: column;
        flex: 1;
    }

    .card-inner {
        display: flex;
        flex-direction: column;
        flex: 1;
    }

    .card-top {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        gap: 0.75rem;
    }

    .faction-link {
        text-decoration: none;
        transition: opacity 0.15s ease, text-decoration-color 0.15s ease;
    }

    .faction-link:hover {
        text-decoration: underline;
        text-underline-offset: 3px;
        opacity: 0.82;
    }

    .faction-link:focus-visible {
        outline: 2px solid #7c4a03;
        outline-offset: 2px;
        border-radius: 3px;
    }

    .faction-eyebrow {
        display: inline-block;
        font-family: 'EB Garamond', Georgia, serif;
        font-size: 0.82rem;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.1em;
        color: #7c4a03;
    }

    .fob-title {
        margin: 0.15rem 0 0.2rem;
        font-family: 'EB Garamond', Georgia, serif;
        font-size: 1.5rem;
        font-weight: 700;
        color: #2b180a;
        line-height: 1.15;
    }

    .fob-link {
        color: inherit;
    }

    .fob-meta {
        margin: 0;
        font-family: 'EB Garamond', Georgia, serif;
        font-size: 0.96rem;
        color: #543218;
    }

    .dot {
        margin: 0 0.3rem;
    }

    .active-badge {
        font-family: 'EB Garamond', Georgia, serif;
        font-size: 0.78rem;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.06em;
        padding: 0.2rem 0.6rem;
        border-radius: 4px;
        background: rgba(180, 114, 16, 0.18);
        color: #6b3d04;
        border: 1px solid rgba(150, 92, 12, 0.55);
        white-space: nowrap;
        flex-shrink: 0;
    }

    .ink-divider {
        border: 0;
        height: 1.5px;
        margin: 0.85rem 0 1rem;
        background: linear-gradient(
            90deg,
            transparent,
            rgba(74, 42, 16, 0.45) 15%,
            rgba(74, 42, 16, 0.45) 85%,
            transparent
        );
    }

    .coin-row {
        display: flex;
        justify-content: center;
        padding: 0.25rem 0 1rem;
    }

    .victim-split {
        margin-top: auto;
        display: flex;
        flex-direction: column;
        gap: 0.4rem;
    }

    .split-header {
        display: flex;
        justify-content: space-between;
        flex-wrap: wrap;
        gap: 0.5rem;
        font-family: 'EB Garamond', Georgia, serif;
        font-size: 0.94rem;
        font-variant-numeric: tabular-nums;
    }

    .victim-link {
        display: inline-block;
    }

    .split-bar {
        display: flex;
        height: 8px;
        border-radius: 999px;
        overflow: hidden;
        background: rgba(74, 42, 16, 0.18);
        border: 1px solid rgba(74, 42, 16, 0.3);
    }

    .split-seg {
        height: 100%;
        transition: width 0.3s ease;
    }

    .map-section {
        display: flex;
        flex-direction: column;
        align-items: center;
        width: 100%;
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