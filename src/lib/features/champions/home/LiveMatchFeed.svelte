<!-- src/lib/features/champions/home/LiveMatchFeed.svelte -->
<script lang="ts">
    import { supabase } from "$lib/supabaseClient"; 

    let { initialLog } = $props();

    let feed = $state({
        processed: initialLog?.matches_processed || 0,
        executionTime: initialLog?.execution_time_ms || 0,
        totalRemaining: initialLog?.total_remaining || 0,
        queues: { 
            americas: initialLog?.americas_queue || 0, 
            europe: initialLog?.europe_queue || 0, 
            asia: initialLog?.asia_queue || 0 
        },
        lastUpdated: initialLog?.created_at ? new Date(initialLog.created_at) : new Date()
    });

    // ✨ NEW: Sync state if SvelteKit HMR updates the prop after mounting
    $effect(() => {
        if (initialLog) {
            feed.processed = initialLog.matches_processed;
            feed.executionTime = initialLog.execution_time_ms;
            feed.totalRemaining = initialLog.total_remaining;
            feed.queues = {
                americas: initialLog.americas_queue,
                europe: initialLog.europe_queue,
                asia: initialLog.asia_queue
            };
            feed.lastUpdated = new Date(initialLog.created_at);
        }
    });

    $effect(() => {
        const channel = supabase
            .channel('public:match_queue_logs')
            .on(
                'postgres_changes',
                { event: 'INSERT', schema: 'lol', table: 'match_queue_logs' },
                (payload) => {
                    feed.processed = payload.new.matches_processed;
                    feed.executionTime = payload.new.execution_time_ms;
                    feed.totalRemaining = payload.new.total_remaining;
                    feed.queues = {
                        americas: payload.new.americas_queue,
                        europe: payload.new.europe_queue,
                        asia: payload.new.asia_queue
                    };
                    feed.lastUpdated = new Date(payload.new.created_at);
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
        <span class="icon">🚀</span>
        <h2>Matches Processed Successfully</h2>
    </div>
    
    <div class="stats-grid">
        <div class="stat-block">
            <span class="label">Matches Processed</span>
            <span class="value">{feed.processed}</span>
        </div>
        <div class="stat-block">
            <span class="label">Execution Time</span>
            <span class="value">{feed.executionTime} ms</span>
        </div>
    </div>

    <div class="stat-block full-width">
        <span class="label">Total Remaining</span>
        <span class="value">{feed.totalRemaining}</span>
    </div>

    <div class="regions-grid">
        <div class="region">
            <span class="label">🌎 Americas</span>
            <span class="sub-value">{feed.queues.americas} in queue</span>
        </div>
        <div class="region">
            <span class="label">🌍 Europe</span>
            <span class="sub-value">{feed.queues.europe} in queue</span>
        </div>
        <div class="region">
            <span class="label">🌏 Asia</span>
            <span class="sub-value">{feed.queues.asia} in queue</span>
        </div>
    </div>
    <div class="timestamp">
        Last updated: {feed.lastUpdated.toLocaleTimeString()}
    </div>
</div>

<style>
    .feed-container {
        background: #1e1f22;
        border-left: 4px solid #23a559;
        border-radius: 4px;
        padding: 16px;
        color: #dbdee1;
        font-family: system-ui, sans-serif;
        max-width: 400px;
        margin: 20px auto;
        text-align: left;
    }
    .feed-header h2 {
        display: inline;
        font-size: 1rem;
        margin-left: 8px;
        color: #ffffff;
    }
    .stats-grid, .regions-grid {
        display: flex;
        justify-content: space-between;
        margin-top: 16px;
    }
    .stat-block {
        display: flex;
        flex-direction: column;
    }
    .full-width {
        margin-top: 16px;
    }
    .label {
        font-size: 0.8rem;
        font-weight: 600;
        margin-bottom: 4px;
        color: #b5bac1;
    }
    .value {
        font-size: 1rem;
    }
    .sub-value {
        font-size: 0.85rem;
        color: #949ba4;
    }
    .timestamp {
        margin-top: 16px;
        font-size: 0.75rem;
        color: #949ba4;
    }
</style>