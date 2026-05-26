<script lang="ts">
    let { players }: { players: any[] } = $props();

    // Helper to cleanly separate the Riot Name from the Tagline
    const formatRiotId = (riotId: string) => {
        const [name, tag] = riotId.split("#");
        return { name: name || "Unknown", tag: tag || "NA1" };
    };

    // Helper to build a safe OP.GG link
    const getOpGgUrl = (region: string, riotId: string) => {
        const { name, tag } = formatRiotId(riotId);

        // Map Riot API regions to OP.GG regions
        const regionMap: Record<string, string> = {
            na1: "na",
            euw1: "euw",
            eun1: "eune",
            kr: "kr",
            br1: "br",
            jp1: "jp",
            ru: "ru",
            oc1: "oce",
            tr1: "tr",
            la1: "lan",
            la2: "las",
        };

        const cleanRegion =
            regionMap[region.toLowerCase()] ||
            region.toLowerCase().replace(/[0-9]/g, "");

        // Encode the name and tag to handle spaces and special characters safely
        return `https://op.gg/lol/summoners/${cleanRegion}/${encodeURIComponent(name)}-${encodeURIComponent(tag)}`;
    };
</script>

{#if players && players.length > 0}
    <div class="top-players-section">
        <h3>Top Players</h3>
        <div class="players-list">
            {#each players as player, i}
                {@const rId = formatRiotId(player.riot_id)}
                {@const profileUrl = getOpGgUrl(player.region, player.riot_id)}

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
                            <span class="region"
                                >{player.region.toUpperCase()}</span
                            >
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

<style>
    .top-players-section {
        margin-top: 40px;
    }

    h3 {
        color: #9ca3af;
        text-transform: uppercase;
        font-size: 0.9rem;
        letter-spacing: 2px;
        margin-bottom: 15px;
        border-bottom: 1px solid rgba(255, 255, 255, 0.1);
        padding-bottom: 10px;
    }

    .players-list {
        display: flex;
        gap: 15px;
        flex-wrap: wrap;
    }

    /* ✨ Updated to handle link styling and hover states */
    .player-card {
        flex: 1;
        min-width: 250px;
        background: rgba(31, 41, 55, 0.6);
        border: 1px solid rgba(255, 255, 255, 0.1);
        border-radius: 12px;
        padding: 15px 20px;
        display: flex;
        align-items: center;
        gap: 20px;
        backdrop-filter: blur(12px);
        text-decoration: none; /* Removes standard link underline */
        color: inherit; /* Prevents text from turning blue */
        transition:
            transform 0.2s ease,
            box-shadow 0.2s ease;
        cursor: pointer;
    }

    .player-card:hover {
        transform: translateY(-4px);
        box-shadow: 0 8px 20px rgba(0, 0, 0, 0.4);
    }

    /* Podium Colors */
    .rank-1 {
        border-color: rgba(212, 175, 55, 0.4);
        background: linear-gradient(
            135deg,
            rgba(31, 41, 55, 0.8),
            rgba(212, 175, 55, 0.1)
        );
    }
    .rank-1 .rank-badge {
        color: #d4af37;
        text-shadow: 0 0 15px rgba(212, 175, 55, 0.5);
    }

    .rank-2 {
        border-color: rgba(192, 192, 192, 0.4);
    }
    .rank-2 .rank-badge {
        color: #c0c0c0;
        text-shadow: 0 0 15px rgba(192, 192, 192, 0.5);
    }

    .rank-3 {
        border-color: rgba(205, 127, 50, 0.4);
    }
    .rank-3 .rank-badge {
        color: #cd7f32;
        text-shadow: 0 0 15px rgba(205, 127, 50, 0.5);
    }

    .rank-badge {
        font-size: 2rem;
        font-weight: bold;
        font-style: italic;
    }

    .player-info {
        display: flex;
        flex-direction: column;
        flex: 1;
        overflow: hidden; /* Ensures long names don't break flexbox */
    }

    .name {
        font-weight: bold;
        color: white;
        font-size: 1.1rem;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
    }

    .meta-row {
        display: flex;
        align-items: center;
        gap: 8px;
        margin-top: 4px;
    }

    .tag {
        color: #6b7280;
        font-size: 0.8rem;
    }

    .region {
        background: rgba(0, 0, 0, 0.3);
        color: #d1d5db;
        font-size: 0.7rem;
        padding: 2px 6px;
        border-radius: 4px;
        font-weight: bold;
    }

    .points {
        font-size: 1.5rem;
        font-weight: bold;
        color: white;
        text-align: right;
    }

    .pts-label {
        font-size: 0.8rem;
        color: #9ca3af;
        font-weight: normal;
    }
</style>
