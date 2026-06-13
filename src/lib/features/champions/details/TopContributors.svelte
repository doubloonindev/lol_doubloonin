<script lang="ts">
    // ✨ NEW: Accept both players and teams
    let { players = [], teams = [] }: { players?: any[], teams?: any[] } = $props();

    const formatRiotId = (riotId: string) => {
        // ✨ UPDATED: Safely handle missing strings to prevent crashes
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
        <h3>Top Ladder Contributors</h3>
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
        <div class="players-list">
            {#each teams as team, i}
                <div class="player-card rank-{i + 1}" style="cursor: default;">
                    <div class="rank-badge">#{i + 1}</div>

                    <div class="player-info">
                        <span class="name">{team.name}</span>
                        <div class="meta-row">
                            <span class="region" style="background: rgba(212, 175, 55, 0.2); color: #d4af37;">PRO ORG</span>
                        </div>
                    </div>

                    <div class="points">
                        {team.points} <span class="pts-label">pts</span>
                    </div>
                </div>
            {/each}
        </div>
    </div>
{/if}

<style>
    /* ✨ Keep your exact CSS styles here! They are perfect as is. */
    .top-players-section { margin-top: 40px; }
    h3 { color: #9ca3af; text-transform: uppercase; font-size: 0.9rem; letter-spacing: 2px; margin-bottom: 15px; border-bottom: 1px solid rgba(255, 255, 255, 0.1); padding-bottom: 10px; }
    .players-list { display: flex; gap: 15px; flex-wrap: wrap; }
    .player-card { flex: 1; min-width: 250px; background: rgba(31, 41, 55, 0.6); border: 1px solid rgba(255, 255, 255, 0.1); border-radius: 12px; padding: 15px 20px; display: flex; align-items: center; gap: 20px; backdrop-filter: blur(12px); text-decoration: none; color: inherit; transition: transform 0.2s ease, box-shadow 0.2s ease; cursor: pointer; }
    a.player-card:hover { transform: translateY(-4px); box-shadow: 0 8px 20px rgba(0, 0, 0, 0.4); }
    
    .rank-1 { border-color: rgba(212, 175, 55, 0.4); background: linear-gradient(135deg, rgba(31, 41, 55, 0.8), rgba(212, 175, 55, 0.1)); }
    .rank-1 .rank-badge { color: #d4af37; text-shadow: 0 0 15px rgba(212, 175, 55, 0.5); }
    .rank-2 { border-color: rgba(192, 192, 192, 0.4); }
    .rank-2 .rank-badge { color: #c0c0c0; text-shadow: 0 0 15px rgba(192, 192, 192, 0.5); }
    .rank-3 { border-color: rgba(205, 127, 50, 0.4); }
    .rank-3 .rank-badge { color: #cd7f32; text-shadow: 0 0 15px rgba(205, 127, 50, 0.5); }
    
    .rank-badge { font-size: 2rem; font-weight: bold; font-style: italic; }
    .player-info { display: flex; flex-direction: column; flex: 1; overflow: hidden; }
    .name { font-weight: bold; color: white; font-size: 1.1rem; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .meta-row { display: flex; align-items: center; gap: 8px; margin-top: 4px; }
    .tag { color: #6b7280; font-size: 0.8rem; }
    .region { background: rgba(0, 0, 0, 0.3); color: #d1d5db; font-size: 0.7rem; padding: 2px 6px; border-radius: 4px; font-weight: bold; }
    .points { font-size: 1.5rem; font-weight: bold; color: white; text-align: right; }
    .pts-label { font-size: 0.8rem; color: #9ca3af; font-weight: normal; }
</style>