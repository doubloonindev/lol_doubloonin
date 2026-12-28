<script lang="ts">
    import Parchment from '$lib/components/pirate/Parchment.svelte';
    import Doubloon from '$lib/components/pirate/Doubloon.svelte';
    import { formatDoubloons, formatDoubloonRate } from '$lib/utils/format';

    export interface PirateCampaign {
        campaign_id: number;
        pirate_faction_id: number;
        fob_system_name: string | null;
        status: string;
        accumulated_dbln: number;
        caldari_dbln: number;
        gallente_dbln: number;
        amarr_dbln: number;
        minmatar_dbln: number;
        created_at: string;
        settled_at?: string | null;
        rolled_over_to_campaign_id?: number | null;
    }

    export interface UserEscrowReceipt {
        campaign_id: number;
        shares_held: number;
        total_dbln: number;
    }

    let {
        factionId,
        campaigns = [],
        sharesOwned = 0,
        userPayouts = []
    }: {
        factionId: number;
        campaigns: PirateCampaign[];
        sharesOwned?: number;
        userPayouts?: UserEscrowReceipt[];
    } = $props();

    let payoutByCampaign = $derived(
        new Map(userPayouts.map((receipt) => [receipt.campaign_id, receipt]))
    );

    const EMPIRE_FIELD_MAP: Record<
        number,
        { key: 'caldari_dbln' | 'minmatar_dbln' | 'amarr_dbln' | 'gallente_dbln'; label: string }
    > = {
        500001: { key: 'caldari_dbln', label: 'Caldari State' },
        500002: { key: 'minmatar_dbln', label: 'Minmatar Republic' },
        500003: { key: 'amarr_dbln', label: 'Amarr Empire' },
        500004: { key: 'gallente_dbln', label: 'Gallente Federation' }
    };

    let isPirate = $derived(factionId === 500010 || factionId === 500011);
    let isGuristas = $derived(factionId === 500010);
    let heldShares = $derived(Math.max(0, Number(sharesOwned ?? 0)));

    let activeCampaign = $derived(
        campaigns.find((c) => getOutcomeType(c.status) === 'ACTIVE') ?? null
    );

    let pastCampaigns = $derived(
        campaigns.filter((c) => c.campaign_id !== activeCampaign?.campaign_id)
    );

    function getOutcomeType(status: string): 'ACTIVE' | 'PIRATE_WIN' | 'EMPIRE_WIN' | 'NO_WINNER' | 'OTHER' {
        const normalized = status.toUpperCase();
        if (normalized === 'ACTIVE') return 'ACTIVE';
        if (
            normalized === 'ANTI_PIRATE_VICTORY' ||
            normalized.includes('ANTI_PIRATE') ||
            normalized.includes('EMPIRE') ||
            normalized.includes('SUPPRESS') ||
            normalized === 'LOST'
        ) {
            return 'EMPIRE_WIN';
        }
        if (
            normalized === 'PIRATE_VICTORY' ||
            normalized.includes('PIRATE') ||
            normalized === 'WON' ||
            normalized === 'VICTORY'
        ) {
            return 'PIRATE_WIN';
        }
        if (normalized === 'NO_WINNER') return 'NO_WINNER';
        return 'OTHER';
    }

    function formatOutcome(status: string, pirateView: boolean) {
        const type = getOutcomeType(status);
        if (type === 'ACTIVE') {
            return { label: 'Active Insurgency', badgeClass: 'active' };
        }
        if (type === 'PIRATE_WIN') {
            return { label: 'Pirates Won', badgeClass: pirateView ? 'won' : 'lost' };
        }
        if (type === 'EMPIRE_WIN') {
            return {
                label: pirateView ? 'Pirates Lost' : 'Empire Won',
                badgeClass: pirateView ? 'lost' : 'won'
            };
        }
        if (type === 'NO_WINNER') {
            return { label: 'Rolled Over', badgeClass: 'rollover' };
        }
        return { label: status.replaceAll('_', ' '), badgeClass: 'ended' };
    }

    function getEmpireSiphoned(campaign: PirateCampaign): number {
        const entry = EMPIRE_FIELD_MAP[factionId];
        return entry ? Number(campaign[entry.key] ?? 0) : 0;
    }

    function getVictims(campaign: PirateCampaign) {
        if (isGuristas) {
            return [
                { name: 'Caldari State', amount: Number(campaign.caldari_dbln ?? 0), ink: '#164e63', bar: '#0284c7' },
                { name: 'Gallente Federation', amount: Number(campaign.gallente_dbln ?? 0), ink: '#14532d', bar: '#16a34a' }
            ];
        }
        return [
            { name: 'Amarr Empire', amount: Number(campaign.amarr_dbln ?? 0), ink: '#7c4a03', bar: '#b45309' },
            { name: 'Minmatar Republic', amount: Number(campaign.minmatar_dbln ?? 0), ink: '#7f1d1d', bar: '#b91c1c' }
        ];
    }

    function getElapsedDays(createdAt: string): number {
        const diffMs = Math.max(0, Date.now() - new Date(createdAt).getTime());
        return Math.max(0.25, diffMs / 86400000);
    }

    function formatDuration(createdAt: string, settledAt?: string | null): string {
        const endMs = settledAt ? new Date(settledAt).getTime() : Date.now();
        const diffHours = Math.max(1, Math.floor((endMs - new Date(createdAt).getTime()) / 3600000));
        const days = Math.floor(diffHours / 24);
        const hours = diffHours % 24;
        if (days === 0) return `${hours}h`;
        return `${days}d ${hours}h`;
    }

    function formatShareLabel(count: number): string {
        return count === 1 ? '1 share' : `${count.toLocaleString('en-US')} shares`;
    }

    function formatDate(iso: string) {
        return new Date(iso).toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric'
        });
    }
</script>

<section class="campaign-history">
    <div class="section-header">
        <h2>Insurgency Campaigns</h2>
        <span class="subtitle">Last {campaigns.length} Recorded FOB Deployments</span>
    </div>

    {#if campaigns.length === 0}
        <Parchment padding="md" variant={1}>
            <p class="empty-state">No insurgency campaigns recorded yet.</p>
        </Parchment>
    {:else}
        {#if activeCampaign}
            {@const perShare = isPirate
                ? Number(activeCampaign.accumulated_dbln ?? 0)
                : getEmpireSiphoned(activeCampaign)}
            {@const estimatedTotal = heldShares * perShare}
            {@const elapsedDays = getElapsedDays(activeCampaign.created_at)}
            {@const dailyPace = perShare / elapsedDays}
            {@const victims = getVictims(activeCampaign)}
            {@const victimTotal = victims[0].amount + victims[1].amount}
            {@const primaryPct = victimTotal > 0 ? (victims[0].amount / victimTotal) * 100 : 50}

            <div class="active-banner">
                <Parchment padding="md" variant={1}>
                    <div class="active-header">
                        <div>
                            <span class="eyebrow">Current Deployment</span>
                            <h3 class="active-fob">
                                FOB: {activeCampaign.fob_system_name ?? 'Unknown System'}
                            </h3>
                            <p class="active-meta">
                                Deployed {formatDate(activeCampaign.created_at)}
                                <span class="dot">•</span>
                                Active for <strong>{formatDuration(activeCampaign.created_at)}</strong>
                            </p>
                        </div>
                        <span class="outcome-badge active">Active Insurgency</span>
                    </div>

                    <hr class="ink-divider" />

                    <div class="active-body">
                        <!-- Primary Doubloon Readouts -->
                        <div class="active-coins">
                            <div class:negative-coin={!isPirate}>
                                <Doubloon
                                    value={formatDoubloons(isPirate ? perShare : -perShare)}
                                    label= 'Stolen per share'
                                    size="md"
                                    surface="parchment"
                                    variant={1}
                                />
                            </div>

                            <div class:negative-coin={!isPirate}>
                                <Doubloon
                                    value={formatDoubloonRate(isPirate ? dailyPace : -dailyPace)}
                                    label="Average daily pace per share"
                                    size="md"
                                    surface="parchment"
                                    variant={3}
                                />
                            </div>

                            {#if heldShares > 0}
                                <Doubloon
                                    value={formatDoubloons(estimatedTotal)}
                                    label={isPirate
                                        ? `Estimated chest payout (${formatShareLabel(heldShares)})`
                                        : `Estimated refund if defended (${formatShareLabel(heldShares)})`}
                                    size="md"
                                    surface="parchment"
                                    variant={2}
                                />
                            {/if}
                        </div>

                        {#if isPirate}
                            <div class="victim-split">
                                <div class="split-header">
                                    <span style="color: {victims[0].ink}">
                                        {victims[0].name} stolen: <strong>-{formatDoubloons(victims[0].amount)}</strong>
                                    </span>
                                    <span style="color: {victims[1].ink}">
                                        {victims[1].name} stolen: <strong>-{formatDoubloons(victims[1].amount)}</strong>
                                    </span>
                                </div>
                                <div class="split-bar" aria-hidden="true">
                                    <div
                                        class="split-seg"
                                        style="width: {primaryPct}%; background: {victims[0].bar}"
                                    ></div>
                                    <div
                                        class="split-seg"
                                        style="width: {100 - primaryPct}%; background: {victims[1].bar}"
                                    ></div>
                                </div>
                            </div>
                        {/if}
                    </div>
                </Parchment>
            </div>
        {/if}

        {#if pastCampaigns.length > 0}
            <div class="past-grid">
                {#each pastCampaigns as campaign, i (campaign.campaign_id)}
                    {@const outcomeType = getOutcomeType(campaign.status)}
                    {@const outcome = formatOutcome(campaign.status, isPirate)}
                    {@const perShare = isPirate
                        ? Number(campaign.accumulated_dbln ?? 0)
                        : getEmpireSiphoned(campaign)}
                    {@const receipt = payoutByCampaign.get(campaign.campaign_id)}
                    {@const estimatedTotal = heldShares * perShare}
                    {@const victims = getVictims(campaign)}

                    {@const coinAmount = isPirate
                        ? outcomeType === 'EMPIRE_WIN'
                            ? 0
                            : perShare
                        : outcomeType === 'EMPIRE_WIN'
                          ? perShare
                          : -perShare}

                    {@const coinLabel = isPirate
                        ? outcomeType === 'PIRATE_WIN'
                            ? 'Paid out per share'
                            : outcomeType === 'EMPIRE_WIN'
                              ? 'Refunded to empires'
                              : 'Rolled over per share'
                        : outcomeType === 'EMPIRE_WIN'
                          ? 'Refunded per share'
                          : outcomeType === 'PIRATE_WIN'
                            ? 'Lost per share'
                            : 'Held in escrow'}

                    <Parchment
                        padding="sm"
                        variant={((i % 3) + 1) as 1 | 2 | 3}
                        class="past-card"
                    >
                        <div class="past-inner">
                            <div class="past-top">
                                <div>
                                    <h3 class="past-fob">
                                        {campaign.fob_system_name ?? 'Unknown System'}
                                    </h3>
                                    <span class="past-date">{formatDate(campaign.created_at)}</span>
                                </div>
                                <span class="outcome-badge {outcome.badgeClass}">
                                    {outcome.label}
                                </span>
                            </div>

                            <div class="past-coin" class:negative-coin={coinAmount < 0}>
                                <Doubloon
                                    value={formatDoubloons(coinAmount)}
                                    label={coinLabel}
                                    size="sm"
                                    surface="parchment"
                                    variant={((i % 4) + 1) as 1 | 2 | 3 | 4}
                                />
                            </div>

                            {#if ((isPirate && outcomeType === 'PIRATE_WIN') || (!isPirate && outcomeType === 'EMPIRE_WIN')) && receipt && receipt.total_dbln > 0}
                                <div class="chest-callout claimed">
                                    <span>
                                        {isPirate ? '🏴‍☠️ Chest payout' : '🛡️ Chest refund'}
                                        ({formatShareLabel(receipt.shares_held)})
                                    </span>
                                    <strong>{formatDoubloons(receipt.total_dbln)} doubs</strong>
                                </div>
                            {:else if isPirate && outcomeType === 'NO_WINNER' && heldShares > 0 && perShare > 0}
                                <div class="chest-callout rollover">
                                    <span>🔄 Carried to next FOB</span>
                                    <strong>{formatDoubloons(estimatedTotal)} doubs</strong>
                                </div>
                            {/if}

                            {#if isPirate}
                                <div class="victim-breakdown">
                                    {#each victims as v}
                                        <div class="victim-row">
                                            <span class="empire-name" style="color: {v.ink}">{v.name}</span>
                                            <span class="empire-amount">-{formatDoubloons(v.amount)}</span>
                                        </div>
                                    {/each}
                                </div>
                            {/if}
                        </div>
                    </Parchment>
                {/each}
            </div>
        {/if}
    {/if}
</section>

<style>
    .campaign-history {
        margin-top: 2.5rem;
    }

    .section-header {
        display: flex;
        justify-content: space-between;
        align-items: baseline;
        flex-wrap: wrap;
        gap: 0.75rem;
        margin-bottom: 1.25rem;
    }

    h2 {
        margin: 0;
        font-family: 'Pirata One', Georgia, serif;
        font-size: clamp(1.75rem, 3.5vw, 2.3rem);
        font-weight: 400;
        letter-spacing: 0.04em;
        color: #e0cfa1;
        text-shadow: 0 3px 6px rgba(0, 0, 0, 0.75);
    }

    .subtitle {
        font-family: 'EB Garamond', Georgia, serif;
        font-style: italic;
        font-size: 1.05rem;
        color: #b39e72;
    }

    .empty-state {
        margin: 1rem 0;
        text-align: center;
        font-family: 'EB Garamond', Georgia, serif;
        font-style: italic;
        font-size: 1.1rem;
        color: #543218;
    }

    /* Full-width Active Campaign Banner */
    .active-banner {
        margin-bottom: 1.5rem;
    }

    .active-header {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        flex-wrap: wrap;
        gap: 0.75rem;
    }

    .eyebrow {
        display: block;
        font-family: 'EB Garamond', Georgia, serif;
        font-size: 0.82rem;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.1em;
        color: #7c4a03;
    }

    .active-fob {
        margin: 0.15rem 0 0.25rem;
        font-family: 'EB Garamond', Georgia, serif;
        font-size: clamp(1.5rem, 3vw, 2rem);
        font-weight: 700;
        color: #2b180a;
        line-height: 1.1;
    }

    .active-meta {
        margin: 0;
        font-family: 'EB Garamond', Georgia, serif;
        font-size: 1rem;
        color: #543218;
    }

    .dot {
        margin: 0 0.35rem;
    }

    .ink-divider {
        border: 0;
        height: 1.5px;
        margin: 1rem 0 1.25rem;
        background: linear-gradient(
            90deg,
            transparent,
            rgba(74, 42, 16, 0.45) 15%,
            rgba(74, 42, 16, 0.45) 85%,
            transparent
        );
    }

    .active-body {
        display: flex;
        flex-direction: column;
        gap: 1.5rem;
    }

    .active-coins {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
        align-items: center;
        justify-items: center;
        gap: 1.5rem;
        width: 100%;
    }

    .victim-split {
        width: 100%;
        display: flex;
        flex-direction: column;
        gap: 0.45rem;
    }

    .split-header {
        display: flex;
        justify-content: space-between;
        flex-wrap: wrap;
        gap: 0.5rem;
        font-family: 'EB Garamond', Georgia, serif;
        font-size: 0.96rem;
        font-variant-numeric: tabular-nums;
    }

    .split-bar {
        display: flex;
        height: 10px;
        border-radius: 999px;
        overflow: hidden;
        background: rgba(74, 42, 16, 0.18);
        border: 1px solid rgba(74, 42, 16, 0.3);
    }

    .split-seg {
        height: 100%;
        transition: width 0.3s ease;
    }

    /* 3-Column Past Campaigns Grid */
    .past-grid {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 1.25rem;
    }

    :global(.past-card) {
        display: flex;
        flex-direction: column;
    }

    :global(.past-card .parchment-content) {
        display: flex;
        flex-direction: column;
        flex: 1;
    }

    .past-inner {
        display: flex;
        flex-direction: column;
        flex: 1;
        gap: 0.85rem;
    }

    .past-top {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        gap: 0.5rem;
    }

    .past-fob {
        margin: 0;
        font-family: 'EB Garamond', Georgia, serif;
        font-size: 1.2rem;
        font-weight: 700;
        color: #2b180a;
        line-height: 1.15;
    }

    .past-date {
        font-family: 'EB Garamond', Georgia, serif;
        font-style: italic;
        font-size: 0.88rem;
        color: #5e3e22;
    }

    .past-coin {
        display: flex;
        justify-content: center;
        padding: 0.25rem 0;
    }

    .negative-coin :global(.emblem) {
        color: #7a120d;
    }

    /* Outcome Stamps */
    .outcome-badge {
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

    .outcome-badge.active {
        background: rgba(180, 114, 16, 0.18);
        color: #6b3d04;
        border: 1px solid rgba(150, 92, 12, 0.55);
    }

    .outcome-badge.won {
        background: rgba(29, 78, 53, 0.16);
        color: #16442c;
        border: 1px solid rgba(29, 78, 53, 0.5);
    }

    .outcome-badge.lost {
        background: rgba(139, 29, 24, 0.14);
        color: #7a120d;
        border: 1px solid rgba(139, 29, 24, 0.45);
    }

    .outcome-badge.rollover {
        background: rgba(91, 33, 182, 0.12);
        color: #4c1d95;
        border: 1px solid rgba(91, 33, 182, 0.4);
    }

    .outcome-badge.ended {
        background: rgba(74, 42, 16, 0.12);
        color: #4a2c14;
        border: 1px solid rgba(74, 42, 16, 0.35);
    }

    .chest-callout {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 0.5rem;
        padding: 0.45rem 0.65rem;
        border-radius: 5px;
        font-family: 'EB Garamond', Georgia, serif;
        font-size: 0.92rem;
    }

    .chest-callout strong {
        font-variant-numeric: tabular-nums;
        white-space: nowrap;
    }

    .chest-callout.claimed {
        background: rgba(29, 78, 53, 0.14);
        border: 1px solid rgba(29, 78, 53, 0.45);
        color: #163d29;
    }

    .chest-callout.rollover {
        background: rgba(91, 33, 182, 0.1);
        border: 1px solid rgba(91, 33, 182, 0.35);
        color: #4c1d95;
    }

    .victim-breakdown {
        margin-top: auto;
        padding-top: 0.5rem;
        border-top: 1px dashed rgba(74, 42, 16, 0.3);
        display: flex;
        flex-direction: column;
        gap: 0.25rem;
    }

    .victim-row {
        display: flex;
        justify-content: space-between;
        font-family: 'EB Garamond', Georgia, serif;
        font-size: 0.95rem;
    }

    .empire-name {
        font-weight: 700;
    }

    .empire-amount {
        color: #3a2210;
        font-variant-numeric: tabular-nums;
    }

    @media (max-width: 900px) {
        .past-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
        }
    }

    @media (max-width: 600px) {
        .past-grid {
            grid-template-columns: 1fr;
        }
    }
</style>