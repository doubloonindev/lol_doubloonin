<script lang="ts">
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
            return { label: 'ACTIVE', badgeClass: 'active' };
        }
        if (type === 'PIRATE_WIN') {
            return { label: 'PIRATES WON', badgeClass: pirateView ? 'won' : 'lost' };
        }
        if (type === 'EMPIRE_WIN') {
            return {
                label: pirateView ? 'PIRATES LOST' : 'EMPIRE WON',
                badgeClass: pirateView ? 'lost' : 'won'
            };
        }
        if (type === 'NO_WINNER') {
            return { label: 'NO WINNER • ROLLED OVER', badgeClass: 'rollover' };
        }
        return { label: status.toUpperCase().replaceAll('_', ' '), badgeClass: 'ended' };
    }

    function getEmpireSiphoned(campaign: PirateCampaign): number {
        const entry = EMPIRE_FIELD_MAP[factionId];
        return entry ? Number(campaign[entry.key] ?? 0) : 0;
    }

    function getAttackerName(pirateFactionId: number): string {
        return pirateFactionId === 500011 ? 'Angel Cartel' : 'Guristas Pirates';
    }

    function formatDate(iso: string) {
        return new Date(iso).toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric'
        });
    }

    function formatDbln(val: number | null | undefined) {
        return Number(val ?? 0).toLocaleString('en-US', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        });
    }
</script>

<section class="campaign-history">
    <div class="section-header">
        <h2>Recent Insurgency Campaigns</h2>
        <span class="subtitle">Last {campaigns.length} Recorded FOB Deployments</span>
    </div>

    {#if campaigns.length === 0}
        <div class="empty-state">No insurgency campaigns recorded yet.</div>
    {:else}
        <div class="campaign-grid">
            {#each campaigns as campaign (campaign.campaign_id)}
                {@const outcomeType = getOutcomeType(campaign.status)}
                {@const outcome = formatOutcome(campaign.status, isPirate)}
                {@const perShareRate = isPirate
                    ? Number(campaign.accumulated_dbln ?? 0)
                    : getEmpireSiphoned(campaign)}
                {@const receipt = payoutByCampaign.get(campaign.campaign_id)}
                {@const estimatedTotal = heldShares * perShareRate}

                {@const primaryVictim = isGuristas
                    ? { name: 'Caldari State', amount: campaign.caldari_dbln, color: '#38bdf8' }
                    : { name: 'Amarr Empire', amount: campaign.amarr_dbln, color: '#d4af37' }}
                {@const secondaryVictim = isGuristas
                    ? { name: 'Gallente Federation', amount: campaign.gallente_dbln, color: '#10b981' }
                    : { name: 'Minmatar Republic', amount: campaign.minmatar_dbln, color: '#ef4444' }}

                <div class="campaign-card">
                    <div class="card-top">
                        <div>
                            <h3>FOB: {campaign.fob_system_name ?? 'Unknown System'}</h3>
                            <span class="date">Started {formatDate(campaign.created_at)}</span>
                        </div>
                        <span class="outcome-badge {outcome.badgeClass}">
                            {outcome.label}
                        </span>
                    </div>

                    {#if isPirate}
                        <div class="total-stolen">
                            <span>
                                {#if outcomeType === 'PIRATE_WIN'}
                                    Paid Out / Share
                                {:else if outcomeType === 'EMPIRE_WIN'}
                                    Refunded to Empires
                                {:else if outcomeType === 'NO_WINNER'}
                                    Rolled Over / Share
                                {:else}
                                    Total Stolen / Share
                                {/if}
                            </span>
                            <strong
                                class:positive={outcomeType === 'PIRATE_WIN' || outcomeType === 'ACTIVE'}
                                class:neutral={outcomeType === 'NO_WINNER'}
                                class:negative={outcomeType === 'EMPIRE_WIN'}
                            >
                                {#if outcomeType === 'EMPIRE_WIN'}
                                    0.00 DBL
                                {:else}
                                    +{formatDbln(perShareRate)} DBL
                                {/if}
                            </strong>
                        </div>

                        {#if outcomeType === 'PIRATE_WIN' && receipt && receipt.total_dbln > 0}
                            <div class="chest-callout claimed">
                                <span class="callout-label">
                                    🏴‍☠️ Your Chest Payout ({receipt.shares_held.toLocaleString('en-US')} sh)
                                </span>
                                <strong>+{formatDbln(receipt.total_dbln)} DBL</strong>
                            </div>
                        {:else if outcomeType === 'ACTIVE' && heldShares > 0 && perShareRate > 0}
                            <div class="chest-callout pending">
                                <span class="callout-label">
                                    ⏳ Est. Chest Win ({heldShares.toLocaleString('en-US')} sh)
                                </span>
                                <strong>+{formatDbln(estimatedTotal)} DBL</strong>
                            </div>
                        {:else if outcomeType === 'NO_WINNER' && heldShares > 0 && perShareRate > 0}
                            <div class="chest-callout rollover">
                                <span class="callout-label">
                                    🔄 Carried to Next FOB ({heldShares.toLocaleString('en-US')} sh)
                                </span>
                                <strong>+{formatDbln(estimatedTotal)} DBL</strong>
                            </div>
                        {/if}

                        <div class="victim-breakdown">
                            <div class="victim-row">
                                <span class="empire-name" style="color: {primaryVictim.color}">
                                    {primaryVictim.name}
                                </span>
                                <span class="empire-amount">-{formatDbln(primaryVictim.amount)} DBL</span>
                            </div>
                            <div class="victim-row">
                                <span class="empire-name" style="color: {secondaryVictim.color}">
                                    {secondaryVictim.name}
                                </span>
                                <span class="empire-amount">-{formatDbln(secondaryVictim.amount)} DBL</span>
                            </div>
                        </div>
                    {:else}
                        <!-- Empire View -->
                        <div class="total-stolen">
                            <span>
                                {#if outcomeType === 'EMPIRE_WIN'}
                                    Refunded / Share
                                {:else if outcomeType === 'PIRATE_WIN'}
                                    Lost to Pirates / Share
                                {:else if outcomeType === 'NO_WINNER'}
                                    Held in Escrow / Share
                                {:else}
                                    Siphoned in Escrow / Share
                                {/if}
                            </span>
                            <strong
                                class:positive={outcomeType === 'EMPIRE_WIN'}
                                class:negative={outcomeType === 'PIRATE_WIN' || outcomeType === 'ACTIVE'}
                                class:neutral={outcomeType === 'NO_WINNER'}
                            >
                                {outcomeType === 'EMPIRE_WIN' ? '+' : '-'}{formatDbln(perShareRate)} DBL
                            </strong>
                        </div>

                        {#if outcomeType === 'EMPIRE_WIN' && receipt && receipt.total_dbln > 0}
                            <div class="chest-callout claimed">
                                <span class="callout-label">
                                    🛡️ Your Chest Refund ({receipt.shares_held.toLocaleString('en-US')} sh)
                                </span>
                                <strong>+{formatDbln(receipt.total_dbln)} DBL</strong>
                            </div>
                        {:else if outcomeType === 'ACTIVE' && heldShares > 0 && perShareRate > 0}
                            <div class="chest-callout pending">
                                <span class="callout-label">
                                    🛡️ Refund if Defended ({heldShares.toLocaleString('en-US')} sh)
                                </span>
                                <strong>+{formatDbln(estimatedTotal)} DBL</strong>
                            </div>
                        {/if}

                        <div class="victim-breakdown">
                            <div class="victim-row">
                                <span class="empire-name">Raiding Faction</span>
                                <span class="empire-amount">{getAttackerName(campaign.pirate_faction_id)}</span>
                            </div>
                        </div>
                    {/if}
                </div>
            {/each}
        </div>
    {/if}
</section>

<style>
    .campaign-history {
        margin-top: 40px;
    }

    .section-header {
        display: flex;
        justify-content: space-between;
        align-items: baseline;
        flex-wrap: wrap;
        gap: 10px;
        margin-bottom: 20px;
        border-bottom: 1px solid color-mix(in srgb, var(--accent, #a855f7) 25%, transparent);
        padding-bottom: 12px;
    }

    h2 {
        margin: 0;
        font-size: 1.4rem;
        color: var(--accent, #a855f7);
        text-transform: uppercase;
        letter-spacing: 1.5px;
    }

    .subtitle {
        font-size: 0.9rem;
        color: #9ca3af;
    }

    .empty-state {
        background: rgba(31, 41, 55, 0.5);
        border: 1px solid rgba(255, 255, 255, 0.08);
        border-radius: 12px;
        padding: 24px;
        text-align: center;
        color: #9ca3af;
    }

    .campaign-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
        gap: 20px;
    }

    .campaign-card {
        background: rgba(17, 24, 39, 0.75);
        backdrop-filter: blur(12px);
        border: 1px solid rgba(255, 255, 255, 0.1);
        border-radius: 14px;
        padding: 20px;
        display: flex;
        flex-direction: column;
        gap: 14px;
    }

    .card-top {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        gap: 12px;
    }

    h3 {
        margin: 4px 0;
        font-size: 1.2rem;
        color: #f3f4f6;
    }

    .date {
        font-size: 0.8rem;
        color: #6b7280;
    }

    .outcome-badge {
        font-size: 0.72rem;
        font-weight: 700;
        letter-spacing: 0.8px;
        padding: 4px 10px;
        border-radius: 999px;
        white-space: nowrap;
    }

    .outcome-badge.active {
        background: rgba(245, 158, 11, 0.15);
        color: #fbbf24;
        border: 1px solid rgba(245, 158, 11, 0.4);
    }

    .outcome-badge.won {
        background: rgba(16, 185, 129, 0.15);
        color: #34d399;
        border: 1px solid rgba(16, 185, 129, 0.4);
    }

    .outcome-badge.lost {
        background: rgba(239, 68, 68, 0.15);
        color: #f87171;
        border: 1px solid rgba(239, 68, 68, 0.4);
    }

    .outcome-badge.rollover {
        background: rgba(168, 85, 247, 0.15);
        color: #c084fc;
        border: 1px solid rgba(168, 85, 247, 0.4);
    }

    .outcome-badge.ended {
        background: rgba(156, 163, 175, 0.15);
        color: #d1d5db;
        border: 1px solid rgba(156, 163, 175, 0.35);
    }

    .total-stolen {
        display: flex;
        justify-content: space-between;
        align-items: center;
        background: rgba(31, 41, 55, 0.7);
        padding: 12px 14px;
        border-radius: 8px;
        border: 1px solid rgba(255, 255, 255, 0.05);
    }

    .total-stolen span {
        font-size: 0.85rem;
        color: #9ca3af;
    }

    .total-stolen strong {
        font-size: 1.15rem;
        font-variant-numeric: tabular-nums;
    }

    .total-stolen strong.positive {
        color: #10b981;
    }

    .total-stolen strong.negative {
        color: #ef4444;
    }

    .total-stolen strong.neutral {
        color: #c084fc;
    }

    .chest-callout {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 10px;
        padding: 10px 12px;
        border-radius: 8px;
        font-size: 0.85rem;
    }

    .chest-callout .callout-label {
        font-weight: 500;
    }

    .chest-callout strong {
        font-size: 0.95rem;
        font-variant-numeric: tabular-nums;
        white-space: nowrap;
    }

    .chest-callout.claimed {
        background: rgba(16, 185, 129, 0.14);
        border: 1px solid rgba(16, 185, 129, 0.38);
        color: #6ee7b7;
    }

    .chest-callout.claimed strong {
        color: #34d399;
    }

    .chest-callout.pending {
        background: rgba(245, 158, 11, 0.1);
        border: 1px solid rgba(245, 158, 11, 0.3);
        color: #fcd34d;
    }

    .chest-callout.rollover {
        background: rgba(168, 85, 247, 0.12);
        border: 1px solid rgba(168, 85, 247, 0.32);
        color: #d8b4fe;
    }

    .victim-breakdown {
        display: flex;
        flex-direction: column;
        gap: 8px;
        padding-top: 2px;
    }

    .victim-row {
        display: flex;
        justify-content: space-between;
        font-size: 0.9rem;
    }

    .empire-name {
        font-weight: 600;
        color: #9ca3af;
    }

    .empire-amount {
        color: #d1d5db;
        font-variant-numeric: tabular-nums;
    }
</style>