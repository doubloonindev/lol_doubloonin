<!-- src/lib/features/lol/details/TopContributors.svelte -->
<script lang="ts">
    import { slide } from 'svelte/transition';
    import Parchment from '$lib/components/pirate/Parchment.svelte';
    import LedgerRow from '$lib/components/pirate/LedgerRow.svelte';

    let { players = [], teams = [] }: { players?: any[]; teams?: any[] } = $props();

    let expandedTeamIndex = $state<number | null>(null);

    function toggleTeam(index: number) {
        expandedTeamIndex = expandedTeamIndex === index ? null : index;
    }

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
    <section class="contributors-section" aria-label="Top Ladder Players">
        <Parchment padding="md" variant={1} class="contributors-parchment">
            <div class="section-header">
                <h3>Top Ladder Players</h3>
            </div>

            <div class="cards-list">
                {#each players as player, i}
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
                            </div>
                        </div>

                        {#if hasStats}
                            <div class="player-stats">
                                <span class="wl-record">
                                    <span class="stat-win">{wins} wins</span>
                                    <span class="stat-sep">-</span>
                                    <span class="stat-loss">{losses} losses</span>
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
    <section class="contributors-section" aria-label="Top Pro Teams">
        <Parchment padding="md" variant={3} class="contributors-parchment">
            <div class="section-header">
                <h3>Top Pro Teams</h3>
            </div>

            <div class="cards-list">
                {#each teams as team, i}
                    {@const isExpanded = expandedTeamIndex === i}
                    <div class="team-dropdown-group">
                        <LedgerRow
                            onclick={() => toggleTeam(i)}
                            rank={i + 1}
                            expanded={isExpanded}
                        >
                            <div class="rank-badge rank-{i + 1}">#{i + 1}</div>

                            <div class="contributor-info">
                                <span class="name">{team.name}</span>
                                <div class="meta-row">
                                    <span class="region org-badge">Pro Org</span>
                                    <span class="match-count">
                                        {team.matches?.length || team.match_count || 0} picks/bans
                                    </span>
                                </div>
                            </div>

                            <div class="points-wrapper">
                                <div class="points">
                                    {team.points} <span class="pts-label">pts</span>
                                </div>
                                <span class="chevron" class:rotated={isExpanded}>▾</span>
                            </div>
                        </LedgerRow>

                        {#if isExpanded}
                            <div class="matches-drawer" transition:slide={{ duration: 200 }}>
                                {#if team.matches && team.matches.length > 0}
                                    <div class="matches-table">
                                        <div class="match-row header">
                                            <span>Date</span>
                                            <span>Tournament</span>
                                            <span>Player</span>
                                            <span>Opponent</span>
                                            <span>Result</span>
                                            <span>KDA</span>
                                            <span style="text-align: right;">Pts</span>
                                        </div>
                                        {#each team.matches as match}
                                            <div class="match-row">
                                                <span class="muted">{match.date || '—'}</span>
                                                <span class="truncate">
                                                    {match.tournament || match.league || 'Pro Match'}
                                                </span>

                                                <span class="player-link">
                                                    {match.player !== '—' ? match.player : ''}
                                                </span>

                                                <span class="opponent">
                                                    vs {match.opponent || 'TBD'}
                                                </span>

                                                <span
                                                    class="badge"
                                                    class:win={match.result === 'WIN'}
                                                    class:loss={match.result === 'LOSS'}
                                                    class:ban={match.action === 'BAN'}
                                                >
                                                    {match.action === 'BAN' ? 'BANNED' : match.result}
                                                </span>

                                                <span class="kda">{match.kda}</span>

                                                <span
                                                    class="match-points"
                                                    class:negative={match.points < 0}
                                                >
                                                    {match.points > 0 ? '+' : ''}{match.points}
                                                </span>
                                            </div>
                                        {/each}
                                    </div>
                                {:else}
                                    <div class="no-matches">
                                        Detailed game breakdown unavailable for this team.
                                    </div>
                                {/if}
                            </div>
                        {/if}
                    </div>
                {/each}
            </div>
        </Parchment>
    </section>
{/if}

<style>
    .contributors-section {
        width: 100%;
        margin-top: 2rem;
        --header-ink: #241307;
        --row-ink: #f8ead2;
        --row-muted: #d6be96;
        --row-gold: #f5cf76;
    }

    .section-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        border-bottom: 2px solid rgba(36, 19, 7, 0.45);
        padding-bottom: 0.7rem;
        margin-bottom: 1rem;
    }

    .section-header h3 {
        margin: 0;
        font-family: 'EB Garamond', Georgia, serif;
        font-size: 1.35rem;
        font-weight: 700;
        letter-spacing: 0.04em;
        color: var(--header-ink);
    }

    .cards-list {
        display: flex;
        flex-direction: column;
        gap: 0.65rem;
    }

    .team-dropdown-group {
        display: flex;
        flex-direction: column;
        width: 100%;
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

    .match-count {
        color: var(--row-muted);
        font-style: italic;
    }

    .points-wrapper {
        display: flex;
        align-items: center;
        gap: 0.85rem;
        flex-shrink: 0;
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

    .chevron {
        font-size: 1.15rem;
        color: var(--row-muted);
        transition: transform 0.2s ease, color 0.2s ease;
        display: inline-block;
    }

    .chevron.rotated {
        transform: rotate(180deg);
        color: var(--row-gold);
    }

    /* Accordion Drawer */
    .matches-drawer {
        background: rgba(16, 11, 7, 0.96);
        border: 1.5px solid rgba(212, 175, 55, 0.4);
        border-top: none;
        border-bottom-left-radius: 10px;
        border-bottom-right-radius: 10px;
        padding: 0.85rem 1rem;
        box-shadow: 0 8px 16px rgba(24, 12, 4, 0.35);
    }

    .matches-table {
        display: flex;
        flex-direction: column;
        gap: 6px;
    }

    .match-row {
        display: grid;
        grid-template-columns: 80px 1.4fr 1fr 1.2fr 75px 80px 55px;
        align-items: center;
        gap: 8px;
        font-family: 'EB Garamond', Georgia, serif;
        font-size: 0.95rem;
        padding: 7px 10px;
        border-radius: 6px;
        background: rgba(248, 234, 206, 0.04);
    }

    .match-row.header {
        font-size: 0.78rem;
        text-transform: uppercase;
        letter-spacing: 0.06em;
        color: var(--row-muted);
        font-weight: 700;
        background: transparent;
        padding-bottom: 5px;
        border-bottom: 1px solid rgba(212, 175, 55, 0.22);
        border-radius: 0;
    }

    .muted {
        color: var(--row-muted);
        font-style: italic;
    }

    .truncate {
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        color: var(--row-ink);
    }

    .player-link {
        color: #93c5fd;
        font-weight: 700;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
    }

    .opponent {
        font-weight: 700;
        color: var(--row-ink);
    }

    .badge {
        font-family: 'EB Garamond', Georgia, serif;
        font-size: 0.75rem;
        font-weight: 700;
        letter-spacing: 0.05em;
        padding: 2px 7px;
        border-radius: 4px;
        text-align: center;
        background: rgba(248, 234, 206, 0.1);
        color: var(--row-muted);
        display: inline-block;
        width: fit-content;
    }

    .badge.win {
        background: rgba(34, 197, 94, 0.18);
        color: #4ade80;
    }

    .badge.loss {
        background: rgba(239, 68, 68, 0.18);
        color: #fca5a5;
    }

    .badge.ban {
        background: rgba(245, 158, 11, 0.2);
        color: #fcd34d;
    }

    .kda {
        color: var(--row-gold);
        font-weight: 700;
        font-variant-numeric: tabular-nums;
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

    @media (max-width: 600px) {
        .player-stats {
            display: none;
        }
    }

    .match-points {
        font-weight: 700;
        color: #4ade80;
        text-align: right;
        font-variant-numeric: tabular-nums;
    }

    .match-points.negative {
        color: #fca5a5;
    }

    .no-matches {
        font-family: 'EB Garamond', Georgia, serif;
        color: var(--row-muted);
        font-size: 0.95rem;
        padding: 10px 0;
        text-align: center;
        font-style: italic;
    }

    @media (max-width: 768px) {
        .match-row {
            grid-template-columns: 1fr 1.1fr 75px 55px;
        }
        .match-row > :nth-child(1),
        .match-row > :nth-child(3),
        .match-row > :nth-child(6) {
            display: none;
        }
    }
</style>