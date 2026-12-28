<script lang="ts">
    import type { Snippet } from 'svelte';

    let {
        as = 'nav',
        position = 'relative',
        edge = 'top',
        height = 'auto',
        minHeight = '72px',
        maxWidth = '1100px',
        ariaLabel,
        class: className = '',
        children
    }: {
        as?: 'header' | 'footer' | 'nav' | 'div';
        position?: 'sticky-top' | 'fixed-bottom' | 'relative';
        /** Which side gets the chipped hand-hewn edge & drop shadow */
        edge?: 'top' | 'bottom';
        height?: string;
        minHeight?: string;
        maxWidth?: string;
        ariaLabel?: string;
        class?: string;
        children?: Snippet;
    } = $props();
</script>

<svelte:element
    this={as}
    class="wood-board pos-{position} edge-{edge} {className}"
    style:--plank-h={height}
    style:--plank-min-h={minHeight}
    style:--plank-max-w={maxWidth}
    aria-label={ariaLabel}
>
    <!-- Shadow wrapper follows the notched edge without filtering foreground content -->
    <div class="wood-surface-wrap" aria-hidden="true">
        <div class="wood-surface"></div>
    </div>

    <div class="board-content">
        {#if children}
            {@render children()}
        {/if}
    </div>
</svelte:element>

<style>
    .wood-board {
        box-sizing: border-box;
        height: var(--plank-h, auto);
        min-height: var(--plank-min-h, 72px);
        display: flex;
        align-items: center;
        justify-content: center;
    }

    .pos-relative {
        position: relative;
        width: 100%;
    }

    .pos-sticky-top {
        position: sticky;
        top: 0;
        left: 0;
        right: 0;
        z-index: 100;
    }

    .pos-fixed-bottom {
        position: fixed;
        left: 0;
        right: 0;
        bottom: 0;
        z-index: 100;
    }

    /* Shadow Wrapper (Drop-shadow hugs the chipped edge) */
    .wood-surface-wrap {
        position: absolute;
        inset: 0;
        z-index: 0;
        pointer-events: none;
        filter:
            drop-shadow(0 -14px 26px rgba(0, 0, 0, 0.88))
            drop-shadow(0 -2px 4px rgba(0, 0, 0, 0.95));
    }

    /* Flip wood + shadow vertically when used as a top navbar so the chipped edge sits on the bottom */
    .edge-bottom .wood-surface-wrap {
        transform: scaleY(-1);
    }

    /* Weathered Ship Oak Surface (Single continuous plank) */
    .wood-surface {
        position: absolute;
        inset: 0;

        /* Hand-hewn edge with subtle gouges and worn dips */
        clip-path: polygon(
            0% 6px,
            6% 4px,
            13% 5px,
            17% 9px,
            19% 5px,
            31% 3px,
            43% 6px,
            54% 4px,
            68% 5px,
            79% 3px,
            87% 8px,
            89% 4px,
            96% 5px,
            100% 7px,
            100% 100%,
            0% 100%
        );

        background:
            /* Horizontal dry splits / age checks running with the grain */
            linear-gradient(
                to bottom,
                transparent 38%,
                rgba(12, 6, 2, 0.72) 39%,
                rgba(12, 6, 2, 0.45) 40.5%,
                transparent 41.5%
            ) 14% 0 / 22% 100% no-repeat,
            linear-gradient(
                to bottom,
                transparent 66%,
                rgba(10, 5, 2, 0.78) 67%,
                transparent 68.5%
            ) 76% 0 / 19% 100% no-repeat,
            /* Salt-bleached driftwood highlights along the worn upper edge */
            radial-gradient(ellipse 240px 26px at 26% 12%, rgba(182, 168, 146, 0.24) 0%, transparent 72%),
            radial-gradient(ellipse 300px 28px at 82% 14%, rgba(176, 162, 140, 0.2) 0%, transparent 72%),
            /* Dark oak knots & tar/saltwater stains */
            radial-gradient(ellipse 38px 14px at 41% 56%, rgba(16, 8, 3, 0.82) 0%, rgba(36, 19, 8, 0.45) 55%, transparent 82%),
            radial-gradient(ellipse 26px 10px at 84% 48%, rgba(18, 9, 3, 0.78) 0%, transparent 80%),
            radial-gradient(ellipse 240px 54px at 16% 78%, rgba(18, 10, 4, 0.58) 0%, transparent 72%),
            radial-gradient(ellipse 280px 52px at 56% 84%, rgba(20, 11, 5, 0.52) 0%, transparent 74%),
            /* Fine horizontal timber striations */
            repeating-linear-gradient(
                to bottom,
                rgba(220, 192, 154, 0.035) 0px,
                rgba(220, 192, 154, 0.035) 2px,
                rgba(0, 0, 0, 0.085) 2px,
                rgba(0, 0, 0, 0.085) 5px
            ),
            /* Salt-weathered aged oak base */
            linear-gradient(
                to bottom,
                #74583f 0%,
                #583d27 9%,
                #442b19 26%,
                #342012 64%,
                #22130a 88%,
                #140a04 100%
            );

        /* Worn bevel + heavy underside hull shadow */
        box-shadow:
            inset 0 7px 6px -4px rgba(218, 196, 166, 0.28),
            inset 0 14px 18px rgba(0, 0, 0, 0.25),
            inset 0 -14px 22px rgba(6, 3, 1, 0.82);

        filter: url(#ship-plank);
    }

    /* Unfiltered Foreground Content Layer */
    .board-content {
        position: relative;
        z-index: 2;
        box-sizing: border-box;
        width: 100%;
        max-width: var(--plank-max-w, 1100px);
        padding: 0.75rem 1.5rem;
    }

    @media (max-width: 700px) {
        .board-content {
            padding: 0.65rem 1rem;
        }
    }
</style>