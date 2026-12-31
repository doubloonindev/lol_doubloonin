<script lang="ts">
    import type { Snippet } from 'svelte';
    import '@fontsource/eb-garamond/400.css';
    import '@fontsource/eb-garamond/700.css';

    let {
        title,
        subtitle,
        divider = true,
        padding = 'md',
        variant = 1,
        class: className = '',
        headerRight,
        children
    }: {
        title?: string;
        subtitle?: string;
        divider?: boolean;
        padding?: 'sm' | 'md' | 'lg';
        variant?: 1 | 2 | 3;
        class?: string;
        headerRight?: Snippet;
        children?: Snippet;
    } = $props();

    let hasHeader = $derived(Boolean(title || subtitle || headerRight));
</script>

<article class="parchment-wrap {className}">
    <div
        class="parchment-sheet"
        style:filter="url(#torn-parchment-{variant})"
        aria-hidden="true"
    ></div>

    <div class="parchment-content pad-{padding}">
        {#if hasHeader}
            <header class="parchment-header">
                <div class="parchment-title-block">
                    {#if title}
                        <h2 class="parchment-title">{title}</h2>
                    {/if}
                    {#if subtitle}
                        <p class="parchment-subtitle">{subtitle}</p>
                    {/if}
                </div>

                {#if headerRight}
                    <div class="parchment-header-right">
                        {@render headerRight()}
                    </div>
                {/if}
            </header>

            {#if divider}
                <hr class="ink-divider" />
            {/if}
        {/if}

        {@render children?.()}
    </div>
</article>

<style>
    .parchment-wrap {
        position: relative;
        isolation: isolate;
        width: 100%;
        box-sizing: border-box;
        font-family: 'EB Garamond', Georgia, serif;
        color: #2b1a0e;
        text-align: left;
        filter: drop-shadow(0 18px 28px rgba(0, 0, 0, 0.75));
    }

    .parchment-sheet {
        position: absolute;
        inset: 10px;
        z-index: 0;
        pointer-events: none;

        /* Mottled tan stains, lighter cream patches, and scorched corners */
        background:
            radial-gradient(ellipse at 32% 22%, rgba(248, 234, 206, 0.78) 0%, transparent 50%),
            radial-gradient(ellipse at 65% 58%, rgba(242, 224, 190, 0.55) 0%, transparent 48%),
            radial-gradient(circle at 78% 35%, rgba(168, 114, 56, 0.42) 0%, transparent 45%),
            radial-gradient(circle at 22% 72%, rgba(163, 108, 52, 0.45) 0%, transparent 48%),
            radial-gradient(circle at 90% 88%, rgba(78, 38, 11, 0.65) 0%, transparent 30%),
            radial-gradient(circle at 8% 94%, rgba(88, 44, 14, 0.65) 0%, transparent 32%),
            radial-gradient(circle at 26% 3%, rgba(132, 70, 20, 0.6) 0%, transparent 28%),
            #d6b27c;

        box-shadow:
            inset 0 0 42px rgba(88, 46, 13, 0.75),
            inset 0 0 12px rgba(52, 24, 6, 0.7);
    }

    .parchment-content {
        position: relative;
        z-index: 1;
        box-sizing: border-box;
    }

    /* Minimum padding stays safely inside the 10px inset + torn displacement */
    .pad-sm {
        padding: 1.75rem 1.85rem 2rem;
    }

    .pad-md {
        padding: 2.5rem 2.5rem 3rem;
    }

    .pad-lg {
        padding: 3.5rem 3.25rem 4rem;
    }

    .parchment-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 1.5rem;
    }

    .parchment-title-block {
        display: flex;
        flex-direction: column;
        gap: 0.25rem;
    }

    .parchment-header-right {
        flex-shrink: 0;
    }

    .parchment-title {
        margin: 0;
        font-family: 'Pirata One', Georgia, serif;
        font-size: clamp(1.75rem, 3vw, 2.35rem);
        font-weight: normal;
        letter-spacing: 0.04em;
        line-height: 1.05;
        color: #2b180a;
    }

    .parchment-subtitle {
        margin: 0;
        font-family: 'IM Fell English', 'EB Garamond', Georgia, serif;
        font-style: italic;
        font-size: 1.05rem;
        line-height: 1.35;
        color: #543218;
    }

    .ink-divider {
        border: 0;
        height: 2px;
        margin: 1.25rem 0 1.4rem;
        background: linear-gradient(
            90deg,
            transparent,
            rgba(74, 42, 16, 0.55) 15%,
            rgba(74, 42, 16, 0.55) 85%,
            transparent
        );
    }

    .parchment-content :global(p:not(.parchment-subtitle)) {
        margin: 0 0 0.85rem;
        font-size: 1.15rem;
        line-height: 1.6;
    }

    .parchment-content :global(p:not(.parchment-subtitle):last-child) {
        margin-bottom: 0;
    }

    @media (max-width: 600px) {
        .parchment-header {
            flex-direction: column;
            align-items: flex-start;
        }
    }
</style>