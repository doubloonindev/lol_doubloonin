<script lang="ts">
    import type { Snippet } from 'svelte';

    let {
        value,
        label,
        size = 'md',
        surface = 'parchment',
        href,
        onclick,
        ariaLabel,
        class: className = '',
        children
    }: {
        value?: string | number;
        label?: string;
        size?: 'sm' | 'md' | 'lg';
        surface?: 'parchment' | 'dark';
        href?: string;
        onclick?: (event: MouseEvent) => void;
        ariaLabel?: string;
        class?: string;
        children?: Snippet;
    } = $props();

    let computedAriaLabel = $derived(
        ariaLabel ?? (label && value !== undefined ? `${value} ${label}` : undefined)
    );
</script>

{#snippet coinFace()}
    <span class="emblem">
        {#if children}
            {@render children()}
        {:else}
            {value}
        {/if}
    </span>
{/snippet}

<div class="coin-stat surface-{surface} {className}">
    {#if href}
        <a
            {href}
            class="doubloon size-{size} interactive"
            aria-label={computedAriaLabel}
        >
            {@render coinFace()}
        </a>
    {:else if onclick}
        <button
            type="button"
            class="doubloon size-{size} interactive"
            {onclick}
            aria-label={computedAriaLabel}
        >
            {@render coinFace()}
        </button>
    {:else}
        <div
            class="doubloon size-{size}"
            role={computedAriaLabel ? 'img' : undefined}
            aria-label={computedAriaLabel}
        >
            {@render coinFace()}
        </div>
    {/if}

    {#if label}
        <span class="coin-label">{label}</span>
    {/if}
</div>

<style>
    .coin-stat {
        display: inline-flex;
        flex-direction: column;
        align-items: center;
        gap: 0.55rem;
    }

    .coin-label {
        font-family: 'IM Fell English', Georgia, serif;
        font-size: 1rem;
        letter-spacing: 0.04em;
    }

    .surface-parchment .coin-label {
        color: #3a2210;
    }

    .surface-dark .coin-label {
        color: #f1e0c6;
    }

    /* Size tokens scale coin dimensions and reeded edge depth proportionally */
    .size-sm {
        --coin-min-w: 58px;
        --coin-h: 40px;
        --coin-pad-x: 0.7rem;
        --coin-font: 1.35rem;
        --depth-x: -3px;
        --depth-y: 2px;
    }

    .size-md {
        --coin-min-w: 88px;
        --coin-h: 60px;
        --coin-pad-x: 1rem;
        --coin-font: 2.1rem;
        --depth-x: -5px;
        --depth-y: 3px;
    }

    .size-lg {
        --coin-min-w: 112px;
        --coin-h: 78px;
        --coin-pad-x: 1.25rem;
        --coin-font: 2.75rem;
        --depth-x: -6px;
        --depth-y: 4px;
    }

    .doubloon {
        position: relative;
        box-sizing: border-box;
        min-width: var(--coin-min-w);
        height: var(--coin-h);
        padding: 0 var(--coin-pad-x);
        display: inline-grid;
        place-items: center;
        font-family: 'Cinzel', 'IM Fell English', Georgia, serif;
    font-weight: 700;
        background: none;
        border: none;
        text-decoration: none;
        transform: rotate(0deg);
        transition: transform 0.3s cubic-bezier(0.22, 1, 0.36, 1);
    }

    .doubloon.interactive {
        cursor: pointer;
    }

    .surface-parchment .doubloon {
        filter:
            drop-shadow(-1.5px 2px 1.5px rgba(36, 18, 5, 0.78))
            drop-shadow(-4px 5px 5px rgba(48, 25, 8, 0.42));
    }

    .surface-dark .doubloon {
        filter:
            drop-shadow(-1.5px 2px 2px rgba(0, 0, 0, 0.85))
            drop-shadow(-4px 6px 8px rgba(0, 0, 0, 0.55));
    }

    /* Bottom-Left Reeded Coin Thickness */
    .doubloon::before {
        content: '';
        position: absolute;
        inset: 0;
        z-index: 0;
        transform: translate(var(--depth-x), var(--depth-y));
        clip-path: polygon(
            50% 0%, 63% 2%, 75% 7%, 83% 15%, 92% 23%, 97% 35%,
            100% 48%, 96% 60%, 94% 71%, 86% 82%, 77% 88%, 67% 96%,
            54% 99%, 42% 97%, 30% 94%, 19% 87%, 13% 76%, 5% 65%,
            1% 53%, 1% 40%, 6% 28%, 12% 18%, 22% 11%, 35% 3%
        );
        background: repeating-linear-gradient(
            145deg,
            #a87014 0px,
            #a87014 3px,
            #6b4206 3px,
            #6b4206 6px
        );
        transition: transform 0.3s cubic-bezier(0.22, 1, 0.36, 1);
    }

    /* Solid Gold Front Face */
    .doubloon::after {
        content: '';
        position: absolute;
        inset: 0;
        z-index: 1;
        clip-path: polygon(
            50% 0%, 63% 2%, 75% 7%, 83% 15%, 92% 23%, 97% 35%,
            100% 48%, 96% 60%, 94% 71%, 86% 82%, 77% 88%, 67% 96%,
            54% 99%, 42% 97%, 30% 94%, 19% 87%, 13% 76%, 5% 65%,
            1% 53%, 1% 40%, 6% 28%, 12% 18%, 22% 11%, 35% 3%
        );
        background-color: #d99b26;
    }

    .emblem {
        position: relative;
        z-index: 2;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: var(--coin-font);
        line-height: 1;
        font-variant-numeric: tabular-nums;
        color: #26160a;
        user-select: none;
        transform: translateY(-0.03em);
    }

    /* Flat In-Place Coin Spin on Hover */
    .doubloon:hover {
        transform: rotate(-6deg);
    }

    .doubloon:hover::before {
        transform: rotate(6deg) translate(var(--depth-x), var(--depth-y)) rotate(-6deg);
    }
</style>