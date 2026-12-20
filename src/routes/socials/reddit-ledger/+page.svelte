<script lang="ts">
    import type { PageData } from './$types';

    type TopPlayer = {
        player_name?: string;
        name?: string;
        region?: string;
        tag?: string;
        flag?: string;
        points?: number;
    };

    type RedditLeaderboardChampion = {
        champion_id: number;
        champion_name: string;
        champion_alias: string | null;
        total_points: number;
        top_players: TopPlayer[];
        current_rank: number;
        previous_rank: number | null;
        rank_change: number;
    };

    let { data }: { data: PageData } = $props();

    let copied = $state(false);

    // Helper to generate the OP.GG links safely out of your top_players JSONB configuration
    function getStarPlayerMarkdown(topPlayers: TopPlayer[]): string {
        if (!topPlayers || topPlayers.length === 0) return 'None';
        
        const player = topPlayers[0];
        let name = player.player_name || player.name || 'Unknown';
        let tag = player.tag || '';

        // 1. Clean the Name & Tag
        // If the database stored "Name#Tag" entirely inside the name field, split it.
        if (name.includes('#')) {
            const parts = name.split('#');
            name = parts[0];
            tag = tag || parts[1]; 
        }
        
        // Strip any lingering '#' symbols just in case
        tag = tag.replace(/^#/, '');

        // 2. Clean the Region
        let rawRegion = (player.region || 'euw').toLowerCase();
        
        // Map standard Riot API region codes to OP.GG URL regions
        const regionMap: Record<string, string> = {
            'euw1': 'euw', 'na1': 'na', 'eun1': 'eune', 'kr': 'kr', 
            'jp1': 'jp', 'br1': 'br', 'la1': 'lan', 'la2': 'las', 
            'oc1': 'oce', 'tr1': 'tr', 'ru': 'ru', 'ph2': 'ph', 
            'sg2': 'sg', 'tw2': 'tw', 'vn2': 'vn', 'th2': 'th'
        };
        
        // Fallback: If it's not in the map, strip trailing numbers (e.g. euw2 -> euw)
        const cleanRegion = regionMap[rawRegion] || rawRegion.replace(/[0-9]+$/, '');

        // 3. Assemble the OP.GG URL
        const fullTagSlug = tag ? `${name}-${tag}` : name;
        const opggUrl = `https://op.gg/lol/summoners/${cleanRegion}/${encodeURIComponent(fullTagSlug)}`;

        return `[${name}](${opggUrl})`;
    }

    // Helper to format the rank change emojis
    function formatRankChange(change: number): string {
        if (change > 0) return `🟩🔺 ${change}`;
        if (change < 0) return `🟥🔻 ${Math.abs(change)}`;
        return `🟨 0`;
    }

    // Combine everything dynamically into the exact raw Reddit markdown copy template
    let redditText = $derived.by(() => {
        let text = `__Champion Rank Points:__         \n`;
        text += `Picked +1 Point         \n`;
        text += `Banned +1 Point         \n`;
        text += `Won +2 Points         \n`;
        text += `Loss -2 Points         \n`;
        text += `&nbsp;         \n\n`;
        text += `| Rank/Change | Name | Star Player |\n`;
        text += `|-|-|-|\n`;

        (data.leaderboard as RedditLeaderboardChampion[]).forEach((champ) => {
            const rank = champ.current_rank;
            const displayName = champ.champion_alias || champ.champion_name;
            const starPlayer = getStarPlayerMarkdown(champ.top_players);
            
            const changeIndicator = formatRankChange(champ.rank_change || 0);

            text += `| ${rank} ${changeIndicator} | ${displayName} | ${starPlayer} |\n`;
        });

        return text;
    });

    function handleCopyToClipboard() {
        navigator.clipboard.writeText(redditText).then(() => {
            copied = true;
            setTimeout(() => copied = false, 2000);
        });
    }
</script>

<div class="reddit-utility-container">
    <div class="utility-header">
        <h2>Reddit Post Copy-Generator</h2>
        <button class="copy-action-btn" class:success={copied} onclick={handleCopyToClipboard}>
            {copied ? "✨ Copied to Ledger Clipboard!" : "📋 Copy Reddit Markdown"}
        </button>
    </div>

    <textarea 
        readonly 
        class="markdown-output" 
        value={redditText}
        onclick={(e) => (e.target as HTMLTextAreaElement).select()}
    ></textarea>
</div>

<style>
    .reddit-utility-container {
        max-width: 900px;
        margin: 40px auto;
        padding: 0 20px;
        font-family: system-ui, sans-serif;
    }

    .utility-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 20px;
    }

    .utility-header h2 {
        color: #f1e0c6;
        font-family: Georgia, serif;
        margin: 0;
    }

    .copy-action-btn {
        background: #3e2723;
        border: 2px solid #5d4037;
        color: #f1e0c6;
        padding: 10px 20px;
        border-radius: 8px;
        cursor: pointer;
        font-weight: 600;
        transition: all 0.2s ease;
    }

    .copy-action-btn:hover {
        border-color: #d4af37;
        background: #2d1f1c;
        transform: translateY(-1px);
    }

    .copy-action-btn.success {
        background: rgba(76, 175, 80, 0.2);
        border-color: #4caf50;
        color: #a3e635;
    }

    .markdown-output {
        width: 100%;
        height: 65vh;
        background-color: #121314;
        color: #b3c0ce;
        border: 2px solid #222527;
        border-radius: 12px;
        padding: 20px;
        font-family: ui-monospace, SFMono-Regular, monospace;
        font-size: 0.9rem;
        line-height: 1.5;
        resize: none;
        outline: none;
        box-shadow: inset 0 4px 12px rgba(0,0,0,0.6);
    }

    .markdown-output:focus {
        border-color: rgba(212, 175, 55, 0.4);
    }
</style>