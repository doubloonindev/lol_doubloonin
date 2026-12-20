<script lang="ts">
    import {
        formatDiscordPost,
        formatKookPost,
        formatRedditPost,
        type WardogsMatch
    } from '$lib/features/wardogs/formatMatchPosts';
    import type { RecentMatchSummary } from './+page.server';

    type Platform = 'discord' | 'kook' | 'reddit';

    let {
        data
    }: {
        data: {
            recentMatches: RecentMatchSummary[];
            match: WardogsMatch | null;
            error?: string;
        };
    } = $props();

    let activePlatform = $state<Platform>('discord');
    let copied = $state(false);
    let matchInput = $state('');

    let outputs = $derived.by(() => {
        if (!data.match) return { discord: '', kook: '', reddit: '' };
        return {
            discord: formatDiscordPost(data.match),
            kook: formatKookPost(data.match),
            reddit: formatRedditPost(data.match)
        };
    });

    let activeText = $derived(outputs[activePlatform]);
    let charCount = $derived(activeText.length);
    let overDiscordLimit = $derived(activePlatform === 'discord' && charCount > 2000);

    function formatShortDate(iso: string): string {
        return new Intl.DateTimeFormat('en-US', {
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
            hour12: false,
            timeZone: 'UTC'
        }).format(new Date(iso));
    }

    function handleCopy() {
        if (!activeText) return;
        navigator.clipboard.writeText(activeText).then(() => {
            copied = true;
            setTimeout(() => (copied = false), 2000);
        });
    }
</script>

<div class="post-utility-container">
    <div class="utility-header">
        <div>
            <h2>War Dogs Match Post Generator</h2>
            {#if data.match}
                <p class="match-meta">
                    Match #{data.match.id} · {data.match.map} ({data.match.layout})
                </p>
            {/if}
        </div>

        <form method="GET" class="match-loader">
            <input
                type="text"
                name="match"
                bind:value={matchInput}
                placeholder="Match ID or gwl.gg URL (e.g. 2944)"
                class="match-input"
            />
            <button type="submit" class="load-btn">Load Match</button>
        </form>
    </div>

    {#if data.recentMatches.length > 0}
        <div class="recent-strip">
            {#each data.recentMatches as item (item.match_id)}
                <a
                    href="?match={item.match_id}"
                    class="match-chip"
                    class:selected={data.match?.id === item.match_id}
                >
                    <span class="chip-top">
                        <strong>#{item.match_id}</strong>
                        <span>{formatShortDate(item.played_at)} UTC</span>
                    </span>
                    <span class="chip-teams">{item.summary_label || item.map_name}</span>
                    <span class="chip-map">{item.map_name}{item.layout ? ` · ${item.layout}` : ''}</span>
                </a>
            {/each}
        </div>
    {/if}

    {#if data.error}
        <div class="error-banner">{data.error}</div>
    {/if}

    <div class="toolbar">
        <div class="platform-tabs">
            {#each [
                { id: 'discord', label: 'Discord' },
                { id: 'kook', label: 'KOOK (中文)' },
                { id: 'reddit', label: 'Reddit' }
            ] as tab}
                <button
                    type="button"
                    class="tab-btn"
                    class:active={activePlatform === tab.id}
                    onclick={() => {
                        activePlatform = tab.id as Platform;
                        copied = false;
                    }}
                >
                    {tab.label}
                </button>
            {/each}
        </div>

        <div class="toolbar-right">
            <span class="char-count" class:warn={overDiscordLimit}>
                {charCount.toLocaleString()} chars{overDiscordLimit ? ' (> 2,000 Discord limit)' : ''}
            </span>

            <button
                type="button"
                class="copy-action-btn"
                class:success={copied}
                disabled={!activeText}
                onclick={handleCopy}
            >
                {copied ? '✨ Copied!' : `📋 Copy ${activePlatform.toUpperCase()}`}
            </button>
        </div>
    </div>

    <textarea
        readonly
        class="markdown-output"
        value={activeText}
        placeholder="Run /api/wardogs/sync or enter a GWL.gg match ID above to generate posts..."
        onclick={(e) => (e.target as HTMLTextAreaElement).select()}
    ></textarea>
</div>

<style>
    .post-utility-container {
        max-width: 960px;
        margin: 36px auto;
        padding: 0 20px;
        font-family: system-ui, sans-serif;
    }

    .utility-header {
        display: flex;
        justify-content: space-between;
        align-items: flex-end;
        flex-wrap: wrap;
        gap: 16px;
        margin-bottom: 18px;
    }

    .utility-header h2 {
        color: #f1e0c6;
        font-family: Georgia, serif;
        margin: 0;
    }

    .match-meta {
        margin: 4px 0 0;
        font-size: 0.85rem;
        color: #8b949e;
    }

    .match-loader {
        display: flex;
        gap: 8px;
    }

    .match-input {
        width: 280px;
        background: #121314;
        border: 1px solid #30363d;
        color: #e5e7eb;
        border-radius: 8px;
        padding: 8px 12px;
        font-size: 0.85rem;
    }

    .load-btn {
        background: #21262d;
        border: 1px solid #30363d;
        color: #e5e7eb;
        border-radius: 8px;
        padding: 8px 14px;
        font-size: 0.85rem;
        font-weight: 600;
        cursor: pointer;
    }

    .load-btn:hover {
        border-color: #d4af37;
        color: #f1e0c6;
    }

    .recent-strip {
        display: flex;
        gap: 10px;
        overflow-x: auto;
        padding-bottom: 10px;
        margin-bottom: 16px;
    }

    .match-chip {
        flex: 0 0 auto;
        min-width: 185px;
        display: flex;
        flex-direction: column;
        gap: 3px;
        padding: 10px 12px;
        border-radius: 8px;
        background: rgba(255, 255, 255, 0.03);
        border: 1px solid rgba(255, 255, 255, 0.08);
        text-decoration: none;
        color: #c9d1d9;
        transition: all 0.15s ease;
    }

    .match-chip:hover {
        background: rgba(255, 255, 255, 0.07);
        border-color: rgba(212, 175, 55, 0.45);
    }

    .match-chip.selected {
        background: rgba(212, 175, 55, 0.12);
        border-color: #d4af37;
        color: #f1e0c6;
    }

    .chip-top {
        display: flex;
        justify-content: space-between;
        gap: 8px;
        font-size: 0.72rem;
        color: #8b949e;
    }

    .chip-top strong {
        color: #e5e7eb;
    }

    .chip-teams {
        font-size: 0.86rem;
        font-weight: 600;
        white-space: nowrap;
    }

    .chip-map {
        font-size: 0.74rem;
        color: #8b949e;
        white-space: nowrap;
    }

    .error-banner {
        margin-bottom: 14px;
        padding: 10px 14px;
        border-radius: 8px;
        background: rgba(244, 67, 54, 0.12);
        border: 1px solid rgba(244, 67, 54, 0.4);
        color: #fca5a5;
        font-size: 0.9rem;
    }

    .toolbar {
        display: flex;
        justify-content: space-between;
        align-items: center;
        flex-wrap: wrap;
        gap: 12px;
        margin-bottom: 12px;
    }

    .platform-tabs {
        display: flex;
        gap: 8px;
    }

    .tab-btn {
        background: transparent;
        border: 1px solid rgba(255, 255, 255, 0.1);
        color: #8b949e;
        border-radius: 6px;
        padding: 6px 14px;
        font-size: 0.8rem;
        font-weight: 600;
        cursor: pointer;
        transition: all 0.2s ease;
    }

    .tab-btn:hover {
        background: rgba(255, 255, 255, 0.05);
        color: #e5e7eb;
    }

    .tab-btn.active {
        background: rgba(255, 255, 255, 0.1);
        border-color: #e5e7eb;
        color: #e5e7eb;
    }

    .toolbar-right {
        display: flex;
        align-items: center;
        gap: 14px;
    }

    .char-count {
        font-size: 0.8rem;
        color: #8b949e;
        font-family: ui-monospace, SFMono-Regular, monospace;
    }

    .char-count.warn {
        color: #fca5a5;
        font-weight: 600;
    }

    .copy-action-btn {
        background: #3e2723;
        border: 2px solid #5d4037;
        color: #f1e0c6;
        padding: 8px 18px;
        border-radius: 8px;
        cursor: pointer;
        font-weight: 600;
        transition: all 0.2s ease;
    }

    .copy-action-btn:hover:not(:disabled) {
        border-color: #d4af37;
        background: #2d1f1c;
    }

    .copy-action-btn:disabled {
        opacity: 0.5;
        cursor: not-allowed;
    }

    .copy-action-btn.success {
        background: rgba(76, 175, 80, 0.2);
        border-color: #4caf50;
        color: #a3e635;
    }

    .markdown-output {
        width: 100%;
        height: 62vh;
        box-sizing: border-box;
        background-color: #121314;
        color: #b3c0ce;
        border: 2px solid #222527;
        border-radius: 12px;
        padding: 20px;
        font-family: ui-monospace, SFMono-Regular, monospace;
        font-size: 0.88rem;
        line-height: 1.55;
        resize: none;
        outline: none;
        box-shadow: inset 0 4px 12px rgba(0, 0, 0, 0.6);
    }

    .markdown-output:focus {
        border-color: rgba(212, 175, 55, 0.4);
    }
</style>