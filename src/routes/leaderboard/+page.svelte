<script lang="ts">
    import Parchment from '$lib/components/pirate/Parchment.svelte';
    import Doubloon from '$lib/components/pirate/Doubloon.svelte';
    import { formatDoubloons, formatDoubloonRate } from '$lib/utils/format';
    import type { PageData } from './$types';

    let { data }: { data: PageData } = $props();

    let entries = $derived(data.entries ?? []);
    let currentUserId = $derived(data.currentUserId);
</script>

<div class="leaderboard-page">
    <header class="page-header">
        <h1 class="page-title">Captain's Ledger</h1>
        <p class="page-subtitle">Richest traders on the exchange by total net worth.</p>
    </header>

    <Parchment padding="md" variant={1}>
        {#if entries.length === 0}
            <p class="empty-state">No traders have charted the ledger yet.</p>
        {:else}
            <div class="table-wrap">
                <table class="ledger-table">
                    <thead>
                        <tr>
                            <th class="col-rank">#</th>
                            <th class="col-trader">Trader</th>
                            <th class="col-streak">Streak</th>
                            {#if entries.some((e) => e.daily_yield !== undefined)}
                                <th class="col-yield">Daily Yield</th>
                            {/if}
                            <th class="col-worth">Net Worth</th>
                        </tr>
                    </thead>
                    <tbody>
                        {#each entries as entry, i (entry.user_id)}
                            {@const rank = i + 1}
                            {@const isMe = currentUserId !== null && entry.user_id === currentUserId}
                            <tr class:is-me={isMe} class:top-three={rank <= 3}>
                                <td class="col-rank">
                                    <span class="rank-badge rank-{rank <= 3 ? rank : 'other'}">
                                        {rank}
                                    </span>
                                </td>

                                <td class="col-trader">
    <a
        href={`/pirate/${encodeURIComponent(entry.display_name)}`}
        class="trader-cell trader-link"
    >
        {#if entry.avatar_url}
            <img
                src={entry.avatar_url}
                alt={entry.display_name}
                class="trader-avatar"
                loading="lazy"
                referrerpolicy="no-referrer"
            />
        {:else}
            <span class="trader-avatar avatar-fallback" aria-hidden="true">
                {entry.display_name.charAt(0).toUpperCase()}
            </span>
        {/if}

        <span class="trader-name">{entry.display_name}</span>
        {#if isMe}
            <span class="you-tag">You</span>
        {/if}
    </a>
</td>

                                <td class="col-streak">
                                    <span class="streak-val">
                                        {entry.current_streak}
                                        <span class="streak-unit">
                                            {entry.current_streak === 1 ? 'day' : 'days'}
                                        </span>
                                    </span>
                                </td>

                                {#if entries.some((e) => e.daily_yield !== undefined)}
    <td
        class="col-yield"
        class:yield-pos={(entry.daily_yield ?? 0) > 0}
        class:yield-neg={(entry.daily_yield ?? 0) < 0}
    >
        {formatDoubloonRate(entry.daily_yield ?? 0, 0)}
    </td>
{/if}

<td class="col-worth">
    <div class="worth-cell">
        <Doubloon
            value={formatDoubloons(entry.net_worth, 0)}
            size="sm"
            surface="parchment"
            variant={((i % 4) + 1) as 1 | 2 | 3 | 4}
        />
    </div>
</td>
                            </tr>
                        {/each}
                    </tbody>
                </table>
            </div>
        {/if}
    </Parchment>
</div>

<style>
    .leaderboard-page {
        max-width: 960px;
        margin: 0 auto;
        padding: 1rem 0 2rem;
    }

    .page-header {
        text-align: center;
        margin-bottom: 1.75rem;
    }

    .page-title {
        margin: 0 0 0.35rem;
        font-family: 'Pirata One', Georgia, serif;
        font-size: clamp(2.2rem, 5vw, 3.25rem);
        font-weight: 400;
        letter-spacing: 0.04em;
        color: #e0cfa1;
        text-shadow: 0 4px 8px rgba(0, 0, 0, 0.8);
    }

    .page-subtitle {
        margin: 0;
        font-family: 'EB Garamond', Georgia, serif;
        font-style: italic;
        font-size: 1.15rem;
        color: #b39e72;
    }

    .empty-state {
        margin: 2rem 0;
        text-align: center;
        font-family: 'EB Garamond', Georgia, serif;
        font-style: italic;
        font-size: 1.15rem;
        color: #543218;
    }

    .table-wrap {
        width: 100%;
        overflow-x: auto;
    }

    .ledger-table {
        width: 100%;
        border-collapse: collapse;
        font-family: 'EB Garamond', Georgia, serif;
        color: #2b180a;
    }

    .ledger-table thead th {
        padding: 0.65rem 0.75rem;
        font-size: 0.9rem;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.08em;
        color: #4a2c14;
        border-bottom: 2px solid rgba(74, 42, 16, 0.45);
        text-align: left;
    }

    .ledger-table tbody td {
        padding: 0.7rem 0.75rem;
        border-bottom: 1px solid rgba(74, 42, 16, 0.2);
        vertical-align: middle;
        font-size: 1.1rem;
    }

    .ledger-table tbody tr:last-child td {
        border-bottom: none;
    }

    .ledger-table tbody tr:hover {
        background: rgba(74, 42, 16, 0.07);
    }

    .ledger-table tbody tr.is-me {
        background: rgba(29, 78, 53, 0.12);
    }

    .col-rank {
        width: 56px;
        text-align: center !important;
    }

    .rank-badge {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 30px;
        height: 30px;
        border-radius: 50%;
        font-weight: 700;
        font-size: 1rem;
        font-variant-numeric: tabular-nums;
    }

    .rank-1 {
        background: rgba(212, 175, 55, 0.35);
        border: 1.5px solid #8a5a08;
        color: #3a2204;
    }

    .rank-2 {
        background: rgba(160, 160, 165, 0.28);
        border: 1.5px solid #5c5c62;
        color: #2a2a2e;
    }

    .rank-3 {
        background: rgba(176, 112, 58, 0.28);
        border: 1.5px solid #784218;
        color: #3e1f08;
    }

    .rank-other {
        color: #5e3e22;
    }

    .trader-name {
        font-weight: 700;
        font-size: 1.15rem;
    }

    .you-tag {
        margin-left: 0.5rem;
        padding: 0.1rem 0.45rem;
        font-size: 0.75rem;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.06em;
        background: rgba(29, 78, 53, 0.18);
        color: #163d29;
        border: 1px solid rgba(29, 78, 53, 0.45);
        border-radius: 4px;
    }

    .col-streak,
    .col-yield {
        text-align: right !important;
        font-variant-numeric: tabular-nums;
        white-space: nowrap;
    }

    .streak-val {
        font-weight: 700;
    }

    .streak-unit {
        font-weight: 400;
        font-style: italic;
        font-size: 0.95rem;
        color: #5e3e22;
        margin-left: 0.2rem;
    }

    .col-yield {
        font-weight: 700;
    }

    .yield-pos {
        color: #164e32;
    }

    .yield-neg {
        color: #7a120d;
    }

    .col-worth {
        text-align: right !important;
        width: 170px;
    }

    .worth-cell {
        display: flex;
        justify-content: flex-end;
    }

    @media (max-width: 640px) {
        .col-yield {
            display: none;
        }
    }

    .trader-cell {
        display: flex;
        align-items: center;
        gap: 0.65rem;
    }

    .trader-link {
        color: inherit;
        text-decoration: none;
    }

    .trader-link:hover .trader-name {
        color: #7a120d;
        text-decoration: underline;
        text-underline-offset: 3px;
    }

    .trader-link:hover .trader-avatar {
        border-color: #8a5a08;
    }

    .trader-avatar {
        width: 34px;
        height: 34px;
        border-radius: 50%;
        flex-shrink: 0;
        object-fit: cover;
        border: 1.5px solid rgba(74, 42, 16, 0.55);
        box-shadow: 0 2px 4px rgba(36, 18, 5, 0.25);
        background: rgba(74, 42, 16, 0.14);
    }

    .avatar-fallback {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        font-family: 'EB Garamond', Georgia, serif;
        font-weight: 700;
        font-size: 1rem;
        color: #4a2c14;
    }
</style>