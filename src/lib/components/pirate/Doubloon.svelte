<script lang="ts">
    import '@fontsource/eb-garamond/700.css';
    import type { Snippet } from 'svelte';

    let {
        value,
        label,
        size = 'md',
        variant,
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
        variant?: 1 | 2 | 3 | 4;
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

    let variantClass = $derived(variant ? `variant-${variant}` : '');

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

<div class="coin-stat surface-{surface} {variantClass} {className}">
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
        gap: 0.65rem;
    }

   .coin-label {
        font-family: 'EB Garamond', Georgia, serif;
        font-size: 0.95rem;
        font-weight: 700;
        letter-spacing: 0.06em;
    }

    .surface-parchment .coin-label {
        color: #3a2210;
    }

    .surface-dark .coin-label {
        color: #f1e0c6;
    }

    /* Proportional size tokens scaling both coin geometry and inner hammered field inset */
    .size-sm {
        --coin-min-w: 58px;
        --coin-h: 40px;
        --coin-pad-x: 0.85rem;
        --coin-font: 1.2rem;
        --rim-inset: 3.5px;
    }

    .size-md {
        --coin-min-w: 84px;
        --coin-h: 60px;
        --coin-pad-x: 1.15rem;
        --coin-font: 1.75rem;
        --rim-inset: 5px;
    }

    .size-lg {
        --coin-min-w: 112px;
        --coin-h: 78px;
        --coin-pad-x: 1.35rem;
        --coin-font: 2.05rem;
        --rim-inset: 6px;
    }

    /* Flat Hand-Struck Gold Doubloon (Default = Preset 1) */
    .doubloon {
        --rest-rot: -2.5deg;
        --coin-shape: polygon(
            50% 0%, 63% 2%, 75% 7%, 83% 15%, 92% 23%, 97% 35%,
            100% 48%, 96% 60%, 94% 71%, 86% 82%, 77% 88%, 67% 96%,
            54% 99%, 42% 97%, 30% 94%, 19% 87%, 13% 76%, 5% 65%,
            1% 53%, 1% 40%, 6% 28%, 12% 18%, 22% 11%, 35% 3%
        );
        --rim-hi-x: 78%;
        --rim-hi-y: 22%;
        --rim-wear-x: 22%;
        --rim-wear-y: 80%;
        --field-hi-x: 72%;
        --field-hi-y: 28%;
        --tarnish-x: 24%;
        --tarnish-y: 72%;
        --scuff-x: 60%;
        --scuff-y: 78%;
        --sheen-angle: 30deg;
        --sheen-x: 54%;
        --sheen-y: 46%;
        --rim-top: #f8df94;
        --rim-mid: #c68c22;
        --rim-low: #6f4408;
        --field-top: #ecd07b;
        --field-mid: #be861f;
        --field-low: #6f4508;

        position: relative;
        box-sizing: border-box;
        min-width: var(--coin-min-w);
        width: fit-content;
        height: var(--coin-h);
        flex-shrink: 0;
        padding: 0 var(--coin-pad-x);
        display: inline-grid;
        place-items: center;
        font-family: 'EB Garamond', Georgia, serif;
        font-weight: 700;
        background: none;
        border: none;
        text-decoration: none;
        transform: rotate(var(--rest-rot));
        transition: transform 0.3s cubic-bezier(0.22, 1, 0.36, 1);
    }

    .doubloon.interactive {
        cursor: pointer;
    }

    .surface-parchment .doubloon {
        filter:
            drop-shadow(0 0 0.5px rgba(34, 15, 2, 0.9))
            drop-shadow(-0.75px 1.2px 0.9px rgba(34, 16, 4, 0.72))
            drop-shadow(-2px 3px 3.5px rgba(44, 22, 6, 0.42));
    }

    .surface-dark .doubloon {
        filter:
            drop-shadow(0 0 0.5px rgba(0, 0, 0, 0.95))
            drop-shadow(-1px 1.5px 1.2px rgba(0, 0, 0, 0.8))
            drop-shadow(-2.5px 4px 5px rgba(0, 0, 0, 0.55));
    }

    /* Concentric Flat Raised Outer Rim */
    .doubloon::before {
        content: '';
        position: absolute;
        inset: 0;
        z-index: 0;
        clip-path: var(--coin-shape);
        background:
            repeating-conic-gradient(
                from var(--sheen-angle) at 50% 50%,
                rgba(44, 22, 2, 0.16) 0deg 2deg,
                rgba(255, 236, 178, 0.14) 2deg 3.5deg,
                transparent 3.5deg 6deg
            ),
            radial-gradient(circle at var(--rim-hi-x) var(--rim-hi-y), rgba(255, 244, 200, 0.42) 0%, transparent 40%),
            radial-gradient(circle at var(--rim-wear-x) var(--rim-wear-y), rgba(78, 38, 5, 0.46) 0%, transparent 42%),
            linear-gradient(
                225deg,
                var(--rim-top) 0%,
                var(--rim-mid) 52%,
                var(--rim-low) 100%
            );
        filter: url(#coin-rim-1);
    }

    /* Recessed Hammered Gold Inner Field */
    .doubloon::after {
        content: '';
        position: absolute;
        inset: var(--rim-inset);
        z-index: 1;
        clip-path: var(--coin-shape);
        background:
            radial-gradient(circle at var(--field-hi-x) var(--field-hi-y), rgba(255, 240, 186, 0.36) 0%, transparent 46%),
            radial-gradient(circle at var(--tarnish-x) var(--tarnish-y), rgba(92, 48, 8, 0.38) 0%, transparent 48%),
            radial-gradient(circle at var(--scuff-x) var(--scuff-y), rgba(140, 74, 14, 0.28) 0%, transparent 40%),
            conic-gradient(
                from var(--sheen-angle) at var(--sheen-x) var(--sheen-y),
                rgba(255, 238, 178, 0.24) 0deg,
                rgba(128, 78, 12, 0.14) 55deg,
                rgba(255, 234, 168, 0.26) 115deg,
                rgba(92, 52, 8, 0.20) 180deg,
                rgba(248, 214, 124, 0.20) 240deg,
                rgba(116, 68, 10, 0.16) 295deg,
                rgba(255, 238, 178, 0.24) 360deg
            ),
            linear-gradient(
                225deg,
                var(--field-top) 0%,
                var(--field-mid) 52%,
                var(--field-low) 100%
            );
        filter: url(#coin-field-1);
    }

    /* Stamped / Debossed Number Emblem */
   .emblem {
        position: relative;
        z-index: 2;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: calc(var(--coin-font) * var(--font-scale, 1));
        font-weight: 700;
        line-height: 1;
        white-space: nowrap;
        font-variant-numeric: lining-nums tabular-nums;
        color: #241203;
        text-shadow:
            0 1px 0 rgba(255, 240, 195, 0.72),
            0 -0.75px 0.5px rgba(20, 8, 0, 0.45);
        transform: translateY(-0.08em);
        user-select: none;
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
        width: 0.42em;
    }

    .cell-comma,
    .cell-dot {
        width: 0.22em;
    }

    /* Preset 2 — slightly brighter, flatter upper-right shoulder */
    .coin-stat:not(.variant-1):not(.variant-3):not(.variant-4):nth-child(4n + 2) .doubloon,
    .coin-stat.variant-2 .doubloon {
        --rest-rot: 1.8deg;
        --coin-shape: polygon(
            47% 1%, 60% 3%, 72% 8%, 84% 14%, 93% 24%, 98% 37%,
            99% 51%, 97% 63%, 92% 74%, 84% 84%, 74% 91%, 62% 97%,
            49% 100%, 37% 96%, 25% 91%, 15% 84%, 8% 73%, 3% 62%,
            0% 49%, 2% 36%, 8% 25%, 16% 15%, 26% 7%, 36% 2%
        );
        --rim-hi-x: 68%;
        --rim-hi-y: 16%;
        --rim-wear-x: 34%;
        --rim-wear-y: 84%;
        --field-hi-x: 64%;
        --field-hi-y: 22%;
        --tarnish-x: 30%;
        --tarnish-y: 66%;
        --scuff-x: 74%;
        --scuff-y: 62%;
        --sheen-angle: 145deg;
        --sheen-x: 48%;
        --sheen-y: 52%;
        --rim-top: #fce7a2;
        --rim-mid: #d3992c;
        --rim-low: #7a4c0a;
        --field-top: #f2d987;
        --field-mid: #c89127;
        --field-low: #784b0a;
    }
    .coin-stat:not(.variant-1):not(.variant-3):not(.variant-4):nth-child(4n + 2) .doubloon::before,
    .coin-stat.variant-2 .doubloon::before { filter: url(#coin-rim-2); }
    .coin-stat:not(.variant-1):not(.variant-3):not(.variant-4):nth-child(4n + 2) .doubloon::after,
    .coin-stat.variant-2 .doubloon::after  { filter: url(#coin-field-2); }

    /* Preset 3 — deeper antique tarnish, slight left dent */
    .coin-stat:not(.variant-1):not(.variant-2):not(.variant-4):nth-child(4n + 3) .doubloon,
    .coin-stat.variant-3 .doubloon {
        --rest-rot: -1.1deg;
        --coin-shape: polygon(
            52% 0%, 66% 1%, 78% 6%, 88% 13%, 95% 24%, 99% 36%,
            100% 49%, 98% 62%, 93% 73%, 85% 84%, 75% 92%, 63% 98%,
            50% 99%, 38% 96%, 26% 93%, 16% 86%, 10% 75%, 4% 64%,
            2% 51%, 3% 38%, 7% 26%, 15% 17%, 25% 9%, 39% 3%
        );
        --rim-hi-x: 84%;
        --rim-hi-y: 30%;
        --rim-wear-x: 18%;
        --rim-wear-y: 68%;
        --field-hi-x: 78%;
        --field-hi-y: 34%;
        --tarnish-x: 38%;
        --tarnish-y: 78%;
        --scuff-x: 28%;
        --scuff-y: 32%;
        --sheen-angle: 220deg;
        --sheen-x: 58%;
        --sheen-y: 44%;
        --rim-top: #f2d586;
        --rim-mid: #ba7f1c;
        --rim-low: #633b06;
        --field-top: #e5c66e;
        --field-mid: #b2781a;
        --field-low: #623b06;
    }
    .coin-stat:not(.variant-1):not(.variant-2):not(.variant-4):nth-child(4n + 3) .doubloon::before,
    .coin-stat.variant-3 .doubloon::before { filter: url(#coin-rim-3); }
    .coin-stat:not(.variant-1):not(.variant-2):not(.variant-4):nth-child(4n + 3) .doubloon::after,
    .coin-stat.variant-3 .doubloon::after  { filter: url(#coin-field-3); }

    /* Preset 4 — slightly worn bronze-gold, squatter top */
    .coin-stat:not(.variant-1):not(.variant-2):not(.variant-3):nth-child(4n + 4) .doubloon,
    .coin-stat.variant-4 .doubloon {
        --rest-rot: 2.2deg;
        --coin-shape: polygon(
            49% 2%, 62% 2%, 74% 6%, 85% 13%, 93% 22%, 97% 34%,
            99% 46%, 95% 58%, 91% 70%, 84% 80%, 76% 89%, 65% 95%,
            53% 99%, 40% 98%, 28% 94%, 17% 87%, 9% 77%, 3% 66%,
            1% 54%, 2% 41%, 7% 29%, 14% 19%, 24% 10%, 36% 4%
        );
        --rim-hi-x: 74%;
        --rim-hi-y: 26%;
        --rim-wear-x: 26%;
        --rim-wear-y: 74%;
        --field-hi-x: 68%;
        --field-hi-y: 30%;
        --tarnish-x: 56%;
        --tarnish-y: 74%;
        --scuff-x: 24%;
        --scuff-y: 42%;
        --sheen-angle: 305deg;
        --sheen-x: 46%;
        --sheen-y: 48%;
        --rim-top: #f4d98d;
        --rim-mid: #bf8622;
        --rim-low: #6a4007;
        --field-top: #e8cb76;
        --field-mid: #b67e1d;
        --field-low: #694007;
    }
    .coin-stat:not(.variant-1):not(.variant-2):not(.variant-3):nth-child(4n + 4) .doubloon::before,
    .coin-stat.variant-4 .doubloon::before { filter: url(#coin-rim-4); }
    .coin-stat:not(.variant-1):not(.variant-2):not(.variant-3):nth-child(4n + 4) .doubloon::after,
    .coin-stat.variant-4 .doubloon::after  { filter: url(#coin-field-4); }

    /* Flat In-Place Coin Spin on Hover */
    .doubloon:hover {
        transform: rotate(calc(var(--rest-rot) - 6deg));
    }
</style>