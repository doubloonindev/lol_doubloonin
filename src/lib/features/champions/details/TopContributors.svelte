<script lang="ts">
    import { slide } from 'svelte/transition';

    let { players = [], teams = [] }: { players?: any[], teams?: any[] } = $props();

    let expandedTeamIndex = $state<number | null>(null);

    function toggleTeam(index: number) {
        expandedTeamIndex = expandedTeamIndex === index ? null : index;
    }

    const formatRiotId = (riotId: string) => {
        if (!riotId) return { name: "Unknown", tag: "NA1" };
        const [name, tag] = riotId.split("#");
        return { name: name || "Unknown", tag: tag || "NA1" };
    };

    const getOpGgUrl = (region: string | undefined, riotId: string) => {
        if (!riotId) return "#";
        const { name, tag } = formatRiotId(riotId);

        const regionMap: Record<string, string> = {
            na1: "na", euw1: "euw", eun1: "eune", kr: "kr",
            br1: "br", jp1: "jp", ru: "ru", oc1: "oce", tr1: "tr",
            la1: "lan", la2: "las",
        };

        const safeRegion = region ? region.toLowerCase() : "na1";
        const cleanRegion = regionMap[safeRegion] || safeRegion.replace(/[0-9]/g, "");

        return `https://op.gg/lol/summoners/${cleanRegion}/${encodeURIComponent(name)}-${encodeURIComponent(tag)}`;
    };
</script>

{#if players && players.length > 0}
    <div class="top-players-section">
        <h3>Top Ladder Players</h3>
        <div class="players-list">
            {#each players as player, i}
                {@const rId = formatRiotId(player.name)}
                {@const profileUrl = getOpGgUrl(player.region, player.name)}

                <a
                    href={profileUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    class="player-card rank-{i + 1}"
                >
                    <div class="rank-badge">#{i + 1}</div>

                    <div class="player-info">
                        <span class="name">{rId.name}</span>
                        <div class="meta-row">
                            <span class="tag">#{rId.tag}</span>
                            {#if player.region}
                                <span class="region">{player.region.toUpperCase()}</span>
                            {/if}
                        </div>
                    </div>

                    <div class="points">
                        {player.points} <span class="pts-label">pts</span>
                    </div>
                </a>
            {/each}
        </div>
    </div>
{/if}

{#if teams && teams.length > 0}
    <div class="top-players-section">
        <h3>Top Pro Teams</h3>
        <div class="teams-container">
            {#each teams as team, i}
                {@const isExpanded = expandedTeamIndex === i}
                <div class="team-dropdown-group">
                    <button
                        type="button"
                        class="player-card team-card rank-{i + 1}"
                        class:expanded={isExpanded}
                        onclick={() => toggleTeam(i)}
                    >
                        <div class="rank-badge">#{i + 1}</div>

                        <div class="player-info">
                            <span class="name">{team.name}</span>
                            <div class="meta-row">
                                <span class="region org-badge">PRO ORG</span>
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
                    </button>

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
                                            <span class="truncate">{match.tournament || match.league || 'Pro Match'}</span>
                                            
                                            <span class="player-link">
                                                {match.player !== '—' ? match.player : ''}
                                            </span>
                                            
                                            <span class="opponent">vs {match.opponent || 'TBD'}</span>
                                            
                                            <span class="badge" 
                                                  class:win={match.result === 'WIN'} 
                                                  class:loss={match.result === 'LOSS'}
                                                  class:ban={match.action === 'BAN'}>
                                                {match.action === 'BAN' ? 'BANNED' : match.result}
                                            </span>
                                            
                                            <span class="kda">{match.kda}</span>
                                            
                                            <span class="match-points" class:negative={match.points < 0}>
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
    </div>
{/if}

<style>
    .top-players-section { margin-top: 40px; }
    h3 { 
        color: #9ca3af; 
        text-transform: uppercase; 
        font-size: 0.9rem; 
        letter-spacing: 2px; 
        margin-bottom: 15px; 
        border-bottom: 1px solid rgba(255, 255, 255, 0.1); 
        padding-bottom: 10px; 
    }
    
    .players-list { display: flex; gap: 15px; flex-wrap: wrap; }
    .teams-container { display: flex; flex-direction: column; gap: 12px; }
    .team-dropdown-group { display: flex; flex-direction: column; width: 100%; }

    .player-card { 
        width: 100%;
        box-sizing: border-box;
        background: rgba(31, 41, 55, 0.6); 
        border: 1px solid rgba(255, 255, 255, 0.1); 
        border-radius: 12px; 
        padding: 15px 20px; 
        display: flex; 
        align-items: center; 
        gap: 20px; 
        backdrop-filter: blur(12px); 
        text-decoration: none; 
        color: inherit; 
        transition: transform 0.2s ease, box-shadow 0.2s ease, border-color 0.2s ease; 
        cursor: pointer; 
        text-align: left;
    }
    a.player-card:hover, button.team-card:hover { 
        transform: translateY(-2px); 
        box-shadow: 0 8px 20px rgba(0, 0, 0, 0.4); 
    }
    
    .team-card.expanded {
        border-bottom-left-radius: 0;
        border-bottom-right-radius: 0;
        border-bottom-color: rgba(255, 255, 255, 0.05);
    }

    .rank-1 { border-color: rgba(212, 175, 55, 0.4); background: linear-gradient(135deg, rgba(31, 41, 55, 0.8), rgba(212, 175, 55, 0.1)); }
    .rank-1 .rank-badge { color: #d4af37; text-shadow: 0 0 15px rgba(212, 175, 55, 0.5); }
    .rank-2 { border-color: rgba(192, 192, 192, 0.4); }
    .rank-2 .rank-badge { color: #c0c0c0; text-shadow: 0 0 15px rgba(192, 192, 192, 0.5); }
    .rank-3 { border-color: rgba(205, 127, 50, 0.4); }
    .rank-3 .rank-badge { color: #cd7f32; text-shadow: 0 0 15px rgba(205, 127, 50, 0.5); }
    
    .rank-badge { font-size: 2rem; font-weight: bold; font-style: italic; min-width: 45px; }
    .player-info { display: flex; flex-direction: column; flex: 1; overflow: hidden; }
    .name { font-weight: bold; color: white; font-size: 1.1rem; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .meta-row { display: flex; align-items: center; gap: 8px; margin-top: 4px; }
    .tag { color: #6b7280; font-size: 0.8rem; }
    .region { background: rgba(0, 0, 0, 0.3); color: #d1d5db; font-size: 0.7rem; padding: 2px 6px; border-radius: 4px; font-weight: bold; }
    .org-badge { background: rgba(212, 175, 55, 0.2); color: #d4af37; }
    .match-count { color: #9ca3af; font-size: 0.75rem; }

    .points-wrapper { display: flex; align-items: center; gap: 14px; }
    .points { font-size: 1.5rem; font-weight: bold; color: white; text-align: right; }
    .pts-label { font-size: 0.8rem; color: #9ca3af; font-weight: normal; }

    .chevron {
        font-size: 1.2rem;
        color: #9ca3af;
        transition: transform 0.2s ease;
        display: inline-block;
    }
    .chevron.rotated {
        transform: rotate(180deg);
        color: #d4af37;
    }

    /* Accordion Drawer */
    .matches-drawer {
        background: rgba(17, 24, 39, 0.8);
        border: 1px solid rgba(255, 255, 255, 0.08);
        border-top: none;
        border-bottom-left-radius: 12px;
        border-bottom-right-radius: 12px;
        padding: 14px 20px;
    }

    .matches-table { display: flex; flex-direction: column; gap: 8px; }
    
    .match-row {
        display: grid;
        grid-template-columns: 80px 1.4fr 1fr 1.2fr 75px 80px 50px;
        align-items: center;
        font-size: 0.85rem;
        padding: 8px 10px;
        border-radius: 6px;
        background: rgba(255, 255, 255, 0.02);
    }
    
    .match-row.header {
        font-size: 0.75rem;
        text-transform: uppercase;
        color: #6b7280;
        font-weight: 600;
        background: transparent;
        padding-bottom: 4px;
        border-bottom: 1px solid rgba(255, 255, 255, 0.05);
    }
    
    .muted { color: #9ca3af; }
    .truncate { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; color: #d1d5db; }
    
    .player-link {
        color: #60a5fa;
        font-weight: 500;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
    }
    
    .opponent { font-weight: 600; color: #e5e7eb; }
    
    .badge {
        font-size: 0.7rem;
        font-weight: bold;
        padding: 2px 6px;
        border-radius: 4px;
        text-align: center;
        background: rgba(255, 255, 255, 0.1);
        color: #9ca3af;
        display: inline-block;
        width: fit-content;
    }
    .badge.win { background: rgba(34, 197, 94, 0.2); color: #4ade80; }
    .badge.loss { background: rgba(239, 68, 68, 0.2); color: #f87171; }
    .badge.ban { background: rgba(245, 158, 11, 0.2); color: #fbbf24; }
    
    .kda { color: #d4af37; font-weight: 600; }
    
    .match-points { 
        font-weight: 700; 
        color: #10b981; 
        text-align: right; 
    }
    .match-points.negative { 
        color: #ef4444; 
    }

    .no-matches { color: #6b7280; font-size: 0.85rem; padding: 10px 0; text-align: center; font-style: italic; }

    @media (max-width: 768px) {
        .match-row { grid-template-columns: 1fr 1.1fr 75px 50px; }
        .match-row > :nth-child(1), .match-row > :nth-child(3), .match-row > :nth-child(6) { display: none; }
    }
</style>