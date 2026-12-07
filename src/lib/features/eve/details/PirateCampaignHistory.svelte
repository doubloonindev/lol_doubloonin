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
    }

    let {
        factionId,
        campaigns = []
    }: {
        factionId: number;
        campaigns: PirateCampaign[];
    } = $props();

    // Guristas (500010) raid Caldari & Gallente; Angel Cartel (500011) raids Amarr & Minmatar
    let isGuristas = $derived(factionId === 500010);

    function formatOutcome(status: string) {
        const normalized = status.toUpperCase();
        if (normalized === 'ACTIVE') {
            return { label: 'ACTIVE', badgeClass: 'active' };
        }
        if (normalized.includes('PIRATE') || normalized === 'WON' || normalized === 'VICTORY') {
            return { label: 'PIRATES WON', badgeClass: 'won' };
        }
        if (normalized.includes('EMPIRE') || normalized.includes('SUPPRESS') || normalized === 'LOST') {
            return { label: 'PIRATES LOST', badgeClass: 'lost' };
        }
        return { label: normalized, badgeClass: 'ended' };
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
                {@const outcome = formatOutcome(campaign.status)}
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

                    <div class="total-stolen">
                        <span>Total Stolen / Share</span>
                        <strong>+{formatDbln(campaign.accumulated_dbln)} DBL</strong>
                    </div>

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
        gap: 16px;
    }

    .card-top {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        gap: 12px;
    }

    .campaign-id {
        font-size: 0.75rem;
        text-transform: uppercase;
        letter-spacing: 1px;
        color: #9ca3af;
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
        font-size: 0.75rem;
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
        color: #10b981;
    }

    .victim-breakdown {
        display: flex;
        flex-direction: column;
        gap: 8px;
        padding-top: 4px;
    }

    .victim-row {
        display: flex;
        justify-content: space-between;
        font-size: 0.9rem;
    }

    .empire-name {
        font-weight: 600;
    }

    .empire-amount {
        color: #d1d5db;
        font-variant-numeric: tabular-nums;
    }
</style>