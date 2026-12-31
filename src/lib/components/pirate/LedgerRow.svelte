<script lang="ts">
    import type { Snippet } from 'svelte';

    let {
        href,
        target,
        rel,
        onclick,
        rank,
        expanded = false,
        class: className = '',
        children
    }: {
        href?: string;
        target?: string;
        rel?: string;
        onclick?: (event: MouseEvent) => void;
        rank?: number;
        expanded?: boolean;
        class?: string;
        children: Snippet;
    } = $props();

    let rankClass = $derived(rank && rank >= 1 && rank <= 3 ? `rank-${rank}` : '');
    let classes = $derived(`ledger-row ${rankClass} ${className}`.trim());
</script>

{#if href}
    <a {href} {target} {rel} class={classes} class:interactive={true} class:expanded>
        {@render children()}
    </a>
{:else if onclick}
    <button type="button" {onclick} class={classes} class:interactive={true} class:expanded>
        {@render children()}
    </button>
{:else}
    <div class={classes} class:expanded>
        {@render children()}
    </div>
{/if}

<style>
    .ledger-row {
        width: 100%;
        box-sizing: border-box;
        background: rgba(29, 19, 12, 0.95);
        background-color: rgba(29, 19, 12, 0.95);
        border: 1.5px solid rgba(212, 175, 55, 0.4);
        border-radius: 10px;
        padding: 0.85rem 1.05rem;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 1rem;
        color: #f8ead2;
        text-decoration: none;
        text-align: left;
        box-shadow:
            inset 0 1px 0 rgba(248, 234, 206, 0.08),
            0 6px 14px rgba(24, 12, 4, 0.35);
        transition:
            transform 0.15s ease,
            border-color 0.15s ease,
            background-color 0.15s ease;
    }

    .ledger-row.interactive {
        cursor: pointer;
    }

   .ledger-row:hover {
        background-color: rgba(42, 28, 17, 0.99);
        border-color: rgba(245, 208, 97, 0.78);
        transform: translateY(-1px);
    }

    .ledger-row.expanded {
        border-bottom-left-radius: 0;
        border-bottom-right-radius: 0;
        border-bottom-color: rgba(212, 175, 55, 0.2);
    }

    .ledger-row.expanded:hover {
        transform: none;
    }

    /* Rank metallic accents */
    .rank-1 {
        border-color: rgba(245, 207, 118, 0.72);
        background-image: linear-gradient(
            135deg,
            rgba(245, 207, 118, 0.04),
            rgba(180, 130, 35, 0.28)
        );
    }

    .rank-2 {
        border-color: rgba(214, 198, 176, 0.55);
    }

    .rank-3 {
        border-color: rgba(205, 127, 50, 0.58);
    }

    @media (max-width: 640px) {
        .ledger-row {
            padding: 0.75rem 0.85rem;
        }
    }
</style>