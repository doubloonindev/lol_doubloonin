<!-- src/lib/features/eve/InsurgencyCard.svelte -->
<script lang="ts">
    import Parchment from '$lib/components/pirate/Parchment.svelte';
    import Doubloon from '$lib/components/pirate/Doubloon.svelte';
    import { formatDoubloons } from '$lib/utils/format';

    let {
        campaign,
        parchmentVariant = 1,
        coinVariant = 1
    }: {
        campaign: any;
        parchmentVariant?: 1 | 2 | 3;
        coinVariant?: 1 | 2 | 3 | 4;
    } = $props();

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
            href: '/eve/guristas',
            victims: [
                {
                    key: 'caldari_dbln',
                    name: 'Caldari State',
                    href: '/eve/caldari',
                    ink: '#164e63',
                    bar: '#0284c7'
                },
                {
                    key: 'gallente_dbln',
                    name: 'Gallente Federation',
                    href: '/eve/gallente',
                    ink: '#14532d',
                    bar: '#16a34a'
                }
            ]
        },
        500011: {
            name: 'Angel Cartel',
            href: '/eve/angel',
            victims: [
                {
                    key: 'amarr_dbln',
                    name: 'Amarr Empire',
                    href: '/eve/amarr',
                    ink: '#7c4a03',
                    bar: '#b45309'
                },
                {
                    key: 'minmatar_dbln',
                    name: 'Minmatar Republic',
                    href: '/eve/minmatar',
                    ink: '#7f1d1d',
                    bar: '#b91c1c'
                }
            ]
        }
    };

    const STATUS_META: Record<string, { label: string; tone: string }> = {
        ACTIVE: { label: 'Active', tone: 'active' },
        PIRATE_VICTORY: { label: 'Pirate Victory', tone: 'pirate' },
        ANTI_PIRATE_VICTORY: { label: 'Empire Victory', tone: 'empire' },
        NO_WINNER: { label: 'No Winner', tone: 'neutral' }
    };

    let statusKey = $derived(String(campaign.status ?? 'ACTIVE').toUpperCase());
    let isActive = $derived(statusKey === 'ACTIVE');
    let statusBadge = $derived(STATUS_META[statusKey] ?? { label: statusKey.replace(/_/g, ' '), tone: 'neutral' });

    let meta = $derived(
        PIRATE_META[Number(campaign.pirate_faction_id)] ?? {
            name: 'Pirate Insurgency',
            href: '/eve',
            victims: PIRATE_META[500010].victims
        }
    );

    let v1Amount = $derived(Number(campaign[meta.victims[0].key] ?? 0));
    let v2Amount = $derived(Number(campaign[meta.victims[1].key] ?? 0));
    let totalSiphoned = $derived(v1Amount + v2Amount);
    let v1Pct = $derived(totalSiphoned > 0 ? (v1Amount / totalSiphoned) * 100 : 50);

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

<Parchment padding="md" variant={parchmentVariant} class="insurgency-card">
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
                        {#if isActive}
                            <span class="dot">•</span>
                            Active for <strong>{formatDuration(campaign.created_at)}</strong>
                        {:else if campaign.settled_at || campaign.ended_at}
                            <span class="dot">•</span>
                            Ended {formatDate(campaign.settled_at ?? campaign.ended_at)}
                        {/if}
                    </p>
                {/if}
            </div>
            <span class="status-badge tone-{statusBadge.tone}">{statusBadge.label}</span>
        </div>

        <hr class="ink-divider" />

        <div class="coin-row">
            <Doubloon
                value={formatDoubloons(Number(campaign.accumulated_dbln ?? 0))}
                label={isActive ? 'Stolen per share' : 'Total pot per share'}
                size="md"
                surface="parchment"
                variant={coinVariant}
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

<style>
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

    .status-badge {
        font-family: 'EB Garamond', Georgia, serif;
        font-size: 0.78rem;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.06em;
        padding: 0.2rem 0.6rem;
        border-radius: 4px;
        white-space: nowrap;
        flex-shrink: 0;
    }

    .tone-active {
        background: rgba(180, 114, 16, 0.18);
        color: #6b3d04;
        border: 1px solid rgba(150, 92, 12, 0.55);
    }

    .tone-pirate {
        background: rgba(139, 29, 24, 0.15);
        color: #7a120d;
        border: 1px solid rgba(139, 29, 24, 0.45);
    }

    .tone-empire {
        background: rgba(29, 78, 53, 0.16);
        color: #163d29;
        border: 1px solid rgba(29, 78, 53, 0.45);
    }

    .tone-neutral {
        background: rgba(74, 42, 16, 0.12);
        color: #543218;
        border: 1px solid rgba(74, 42, 16, 0.35);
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
</style>