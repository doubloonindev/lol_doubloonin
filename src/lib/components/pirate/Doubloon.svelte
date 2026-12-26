<script lang="ts">
    import '@fontsource/cinzel/700.css';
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

    type CharToken = {
        char: string;
        kind: 'digit' | 'sign' | 'comma' | 'dot' | 'other';
    };

    function tokenize(str: string): CharToken[] {
        return Array.from(str).map((char) => {
            if (char >= '0' && char <= '9') return { char, kind: 'digit' };
            if (char === '+' || char === '-' || char === '−') return { char, kind: 'sign' };
            if (char === ',') return { char, kind: 'comma' };
            if (char === '.') return { char, kind: 'dot' };
            return { char, kind: 'other' };
        });
    }

    let parsedNumeric = $derived.by(() => {
        if (children || value === undefined || value === null) return null;
        const raw = String(value).trim();
        if (!/^[+\-−]?\d[\d,]*(?:\.\d+)?$/.test(raw)) return null;

        const dotIndex = raw.indexOf('.');
        if (dotIndex === -1) {
            return {
                hasDecimal: false,
                intTokens: tokenize(raw),
                fracTokens: [] as CharToken[]
            };
        }

        return {
            hasDecimal: true,
            intTokens: tokenize(raw.slice(0, dotIndex)),
            fracTokens: tokenize(raw.slice(dotIndex + 1))
        };
    });

    // Only step down font size for very long numbers (10+ chars) so cards never overflow
    let fontScale = $derived.by(() => {
        if (value === undefined || value === null) return 1;
        const len = String(value).trim().length;
        if (len >= 12) return 0.76;
        if (len >= 10) return 0.86;
        return 1;
    });

    let computedAriaLabel = $derived(
        ariaLabel ??
            (value !== undefined
                ? label
                    ? `${value} ${label}`
                    : String(value)
                : undefined)
    );
</script>

{#snippet coinFace()}
    <span class="emblem" style:--font-scale={fontScale}>
        {#if children}
            {@render children()}
        {:else if parsedNumeric}
            <span class="num-readout" aria-hidden="true">
                <span class="num-int">
                    {#each parsedNumeric.intTokens as token}
                        <span class="cell cell-{token.kind}">{token.char}</span>
                    {/each}
                </span>
                {#if parsedNumeric.hasDecimal}
                    <span class="cell cell-dot">.</span>
                    <span class="num-frac">
                        {#each parsedNumeric.fracTokens as token}
                            <span class="cell cell-{token.kind}">{token.char}</span>
                        {/each}
                    </span>
                {/if}
            </span>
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

    /* Proportional coin size tokens with compact round min-widths */
    .size-sm {
        --coin-min-w: 58px;
        --coin-h: 40px;
        --coin-pad-x: 0.8rem;
        --coin-font: 1.25rem;
        --depth-x: -3px;
        --depth-y: 2px;
    }

    .size-md {
        --coin-min-w: 82px;
        --coin-h: 60px;
        --coin-pad-x: 1.1rem;
        --coin-font: 2rem;
        --depth-x: -5px;
        --depth-y: 3px;
    }

    .size-lg {
        --coin-min-w: 108px;
        --coin-h: 78px;
        --coin-pad-x: 1.35rem;
        --coin-font: 2.6rem;
        --depth-x: -6px;
        --depth-y: 4px;
    }

    .doubloon {
        position: relative;
        box-sizing: border-box;
        min-width: var(--coin-min-w);
        width: fit-content;
        height: var(--coin-h);
        flex-shrink: 0;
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
        font-size: calc(var(--coin-font) * var(--font-scale, 1));
        line-height: 1;
        white-space: nowrap;
        color: #26160a;
        user-select: none;
        transform: translateY(-0.03em);
    }

    /* Synthetic tabular numerals anchored on the decimal point */
    .num-readout {
        display: inline-flex;
        align-items: baseline;
        justify-content: center;
    }

    .num-int {
        display: inline-flex;
        justify-content: flex-end;
    }

    .num-frac {
        display: inline-flex;
        justify-content: flex-start;
    }

    .cell {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
    }

    .cell-digit {
        width: 0.60em;
    }

    .cell-sign {
        width: 0.6em;
    }

    .cell-comma,
    .cell-dot {
        width: 0.20em;
    }

    /* Flat In-Place Coin Spin on Hover */
    .doubloon:hover {
        transform: rotate(-6deg);
    }

    .doubloon:hover::before {
        transform: rotate(6deg) translate(var(--depth-x), var(--depth-y)) rotate(-6deg);
    }
</style>