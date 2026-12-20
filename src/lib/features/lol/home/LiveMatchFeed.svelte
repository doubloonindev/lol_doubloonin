<!-- src/lib/features/champions/home/LiveMatchFeed.svelte -->
<script lang="ts">
    import { supabase } from "$lib/supabaseClient"; 

    let { initialMatches = [] } = $props();
    let matches = $state(initialMatches);

    $effect(() => {
        if (initialMatches.length > 0 && matches.length === 0) {
            matches = initialMatches;
        }
    });

    $effect(() => {
        const channel = supabase
            .channel('public:matches_feed')
            .on(
                'postgres_changes',
                { event: 'UPDATE', schema: 'lol', table: 'matches', filter: 'processed=eq.true' },
                (payload) => {
                    matches = [payload.new, ...matches].slice(0, 5);
                }
            )
            .subscribe();

        return () => {
            supabase.removeChannel(channel);
        };
    });
</script>

<div class="feed-container">
    <div class="feed-header">
        <span class="icon">⚡</span>
        <h2>Live Match Processing</h2>
    </div>
    
    <div class="matches-list">
        {#each matches as match (match.match_id)}
            <div class="match-row">
                <span class="region {match.region}">{match.region.toUpperCase()}</span>
                <span class="match-id">{match.match_id}</span>
                <span class="time">{new Date(match.added_time).toLocaleTimeString()}</span>
            </div>
        {/each}
        
        {#if matches.length === 0}
            <div class="empty">Waiting for matches to process...</div>
        {/if}
    </div>
</div>

<style>
    .feed-container {
        background: rgba(31, 41, 55, 0.6);
        border: 1px solid rgba(212, 175, 55, 0.25);
        border-radius: 12px;
        padding: 16px 20px;
        color: #e5e7eb;
        font-family: system-ui, -apple-system, sans-serif;
        max-width: 700px;
        margin: 0 auto 24px auto;
        text-align: left;
        backdrop-filter: blur(12px);
        box-sizing: border-box;
    }
    
    .feed-header {
        display: flex;
        align-items: center;
        border-bottom: 1px solid rgba(255, 255, 255, 0.1);
        padding-bottom: 12px;
        margin-bottom: 12px;
    }
    
    .feed-header h2 {
        font-size: 0.9rem;
        margin: 0 0 0 8px;
        color: #9ca3af;
        text-transform: uppercase;
        letter-spacing: 2px;
        font-weight: 600;
    }
    
    .icon {
        color: #d4af37;
        font-size: 1.1rem;
    }

    .matches-list {
        display: flex;
        flex-direction: column;
        gap: 8px;
    }
    
    .match-row {
        display: flex;
        justify-content: space-between;
        align-items: center;
        background: rgba(255, 255, 255, 0.03);
        padding: 10px 16px;
        border-radius: 6px;
        font-size: 0.85rem;
        border: 1px solid rgba(255, 255, 255, 0.05);
        transition: background 0.2s ease;
    }
    
    .match-row:hover {
        background: rgba(255, 255, 255, 0.06);
    }
    
    .region {
        font-weight: bold;
        font-size: 0.75rem;
        width: 80px;
        letter-spacing: 1px;
    }
    
    .region.americas { color: #60a5fa; }
    .region.europe { color: #facc15; }
    .region.asia { color: #f472b6; }
    
    .match-id {
        color: #d1d5db;
        flex-grow: 1;
        text-align: center;
        font-family: ui-monospace, SFMono-Regular, monospace;
        letter-spacing: 0.5px;
    }
    
    .time {
        color: #9ca3af;
        font-size: 0.75rem;
        width: 80px;
        text-align: right;
    }
    
    .empty {
        text-align: center;
        color: #8d7b68;
        font-style: italic;
        padding: 20px;
        font-size: 0.9rem;
    }
</style>