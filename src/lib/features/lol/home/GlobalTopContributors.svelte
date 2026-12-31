<!-- src/lib/features/lol/GlobalTopContributors.svelte -->
<script lang="ts">
    import Parchment from '$lib/components/pirate/Parchment.svelte';
    import LedgerRow from '$lib/components/pirate/LedgerRow.svelte';

    let { players = [], teams = [] }: { players?: any[]; teams?: any[] } = $props();

    const formatRiotId = (riotId: string) => {
        if (!riotId) return { name: 'Unknown', tag: 'NA1' };
        const [name, tag] = riotId.split('#');
        return { name: name || 'Unknown', tag: tag || 'NA1' };
    };

    const getOpGgUrl = (region: string | undefined, riotId: string) => {
        if (!riotId) return '#';
        const { name, tag } = formatRiotId(riotId);

        const regionMap: Record<string, string> = {
            na1: 'na', euw1: 'euw', eun1: 'eune', kr: 'kr',
            br1: 'br', jp1: 'jp', ru: 'ru', oc1: 'oce', tr1: 'tr',
            la1: 'lan', la2: 'las'
        };

        const safeRegion = region ? region.toLowerCase() : 'na1';
        const cleanRegion = regionMap[safeRegion] || safeRegion.replace(/[0-9]/g, '');

        return `https://op.gg/lol/summoners/${cleanRegion}/${encodeURIComponent(name)}-${encodeURIComponent(tag)}`;
    };
</script>

{#if players && players.length > 0}
    <section class="contributors-section" aria-label="Top Ladder Players Across All Champions">
        <Parchment
            padding="md"
            variant={1}
            title="Top Ladder Players"
            subtitle="Highest-scoring solo queue pilots across all champions (30d)"
            class="contributors-parchment"
        >
            <div class="cards-list">
                {#each players as player, i (player.puuid ?? player.name ?? i)}
                    {@const rId = formatRiotId(player.name)}
                    {@const profileUrl = getOpGgUrl(player.region, player.name)}
                    {@const wins = Number(player.wins ?? 0)}
                    {@const losses = Number(player.losses ?? 0)}
                    {@const hasStats = wins + losses > 0}

                    <LedgerRow
                        href={profileUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        rank={i + 1}
                    >
                        <div class="rank-badge rank-{i + 1}">#{i + 1}</div>

                        <div class="contributor-info">
                            <span class="name">{rId.name}</span>
                            <div class="meta-row">
                                <span class="tag">#{rId.tag}</span>
                                {#if player.region}
                                    <span class="region">{player.region.toUpperCase()}</span>
                                {/if}
                                {#if player.topChampion}
                                    <span class="champ-pill">
                                        Best: {player.topChampion}
                                        {#if player.championCount > 1}
                                            · {player.championCount} champs
                                        {/if}
                                    </span>
                                {/if}
                            </div>
                        </div>

                        {#if hasStats}
                            <div class="player-stats">
                                <span class="wl-record">
                                    <span class="stat-win">{wins} {wins === 1 ? 'win' : 'wins'}</span>
                                    <span class="stat-sep">-</span>
                                    <span class="stat-loss">{losses} {losses === 1 ? 'loss' : 'losses'}</span>
                                </span>
                                <span class="kda-totals">
                                    {player.kills ?? 0} kills
                                    <span class="stat-sep">/</span>
                                    {player.deaths ?? 0} deaths
                                    <span class="stat-sep">/</span>
                                    {player.assists ?? 0} assists
                                </span>
                            </div>
                        {/if}

                        <div class="points">
                            {player.points} <span class="pts-label">points</span>
                        </div>
                    </LedgerRow>
                {/each}
            </div>
        </Parchment>
    </section>
{/if}

{#if teams && teams.length > 0}
    <section class="contributors-section" aria-label="Top Pro Teams Across All Champions">
        <Parchment
            padding="md"
            variant={3}
            title="Top Pro Teams"
            subtitle="Organizations driving pro stage picks, bans, and wins (30d)"
            class="contributors-parchment"
        >
            <div class="cards-list">
                {#each teams as team, i (team.name ?? i)}
                    <LedgerRow rank={i + 1}>
                        <div class="rank-badge rank-{i + 1}">#{i + 1}</div>

                        <div class="contributor-info">
                            <span class="name">{team.name}</span>
                            <div class="meta-row">
                                <span class="region org-badge">Pro Org</span>
                                {#if team.topChampion}
                                    <span class="champ-pill">
                                        Top: {team.topChampion}
                                        {#if team.championCount > 1}
                                            · {team.championCount} champs
                                        {/if}
                                    </span>
                                {/if}
                            </div>
                        </div>

                        <div class="points">
                            {team.points} <span class="pts-label">pts</span>
                        </div>
                    </LedgerRow>
                {/each}
            </div>
        </Parchment>
    </section>
{/if}

<style>
    .contributors-section {
        width: 100%;
        margin-top: 2.5rem;
        --row-ink: #f8ead2;
        --row-muted: #d6be96;
        --row-gold: #f5cf76;
    }

    .cards-list {
        display: flex;
        flex-direction: column;
        gap: 0.65rem;
    }

    .rank-badge {
        font-family: 'Pirata One', Georgia, serif;
        font-size: 1.85rem;
        line-height: 1;
        min-width: 42px;
        color: var(--row-muted);
    }

    .rank-badge.rank-1 {
        color: #f5cf76;
        text-shadow: 0 0 12px rgba(245, 207, 118, 0.45);
    }

    .rank-badge.rank-2 {
        color: #e2dcd0;
        text-shadow: 0 0 10px rgba(226, 220, 208, 0.35);
    }

    .rank-badge.rank-3 {
        color: #e09a56;
        text-shadow: 0 0 10px rgba(224, 154, 86, 0.35);
    }

    .contributor-info {
        display: flex;
        flex-direction: column;
        gap: 0.2rem;
        flex: 1;
        min-width: 0;
    }

    .name {
        font-family: 'EB Garamond', Georgia, serif;
        font-weight: 700;
        font-size: 1.15rem;
        letter-spacing: 0.02em;
        color: var(--row-ink);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
    }

    .meta-row {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 0.45rem;
        font-family: 'EB Garamond', Georgia, serif;
        font-size: 0.9rem;
    }

    .tag {
        color: var(--row-muted);
        font-style: italic;
    }

    .region {
        background: rgba(248, 234, 206, 0.1);
        border: 1px solid rgba(212, 175, 55, 0.28);
        color: var(--row-ink);
        font-size: 0.72rem;
        padding: 1px 7px;
        border-radius: 4px;
        font-weight: 700;
        letter-spacing: 0.06em;
        text-transform: uppercase;
    }

    .org-badge {
        background: rgba(212, 175, 55, 0.18);
        border-color: rgba(212, 175, 55, 0.45);
        color: var(--row-gold);
    }

    .champ-pill {
        color: var(--row-muted);
        font-style: italic;
    }

    .player-stats {
        display: flex;
        flex-direction: column;
        align-items: flex-end;
        gap: 0.1rem;
        margin-right: 0.75rem;
        font-family: 'EB Garamond', Georgia, serif;
        font-variant-numeric: tabular-nums;
        flex-shrink: 0;
    }

    .wl-record {
        font-size: 0.98rem;
        font-weight: 700;
        letter-spacing: 0.02em;
    }

    .stat-win {
        color: #4ade80;
    }

    .stat-loss {
        color: #fca5a5;
    }

    .stat-sep {
        color: var(--row-muted);
        opacity: 0.65;
        margin: 0 2px;
    }

    .kda-totals {
        font-size: 0.88rem;
        color: var(--row-muted);
    }

    .points {
        font-family: 'EB Garamond', Georgia, serif;
        font-size: 1.45rem;
        font-weight: 700;
        color: var(--row-gold);
        text-align: right;
        font-variant-numeric: tabular-nums;
        flex-shrink: 0;
    }

    .pts-label {
        font-size: 0.85rem;
        font-weight: 400;
        font-style: italic;
        color: var(--row-muted);
    }

    @media (max-width: 600px) {
        .player-stats {
            display: none;
        }
    }
</style>