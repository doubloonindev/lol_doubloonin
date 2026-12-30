<script lang="ts">
    import { invalidate } from "$app/navigation";
    //import { page } from "$app/stores";
    import { onMount, type Snippet } from "svelte";
    import type { LayoutData } from "./$types";
    import '@fontsource/pirata-one';
import '@fontsource/eb-garamond/400.css';
import '@fontsource/eb-garamond/700.css';
    import ShipPlank from "$lib/components/pirate/ShipPlank.svelte";
    import { formatDoubloonRate, formatDoubloons } from "$lib/utils/format";
    import { page } from '$app/state';

    const SITE_NAME = 'doubloon.in';

    const ROUTE_TITLES: Record<string, string> = {
        '/': 'Market',
        '/lol': 'League of Legends',
        '/eve': 'EVE Online Faction Warfare',
        '/leaderboard': 'Leaderboard',
        '/me': "Captain's Ledger",
        '/login': 'Login'
    };

    let pageTitle = $derived.by(() => {
        // 1. Dynamic page override (returned from +page.server.ts or +page.ts)
        const customTitle = page.data?.title as string | undefined;
        if (customTitle) return `${customTitle} | ${SITE_NAME}`;

        // 2. Static route match
        const staticTitle = ROUTE_TITLES[page.url.pathname];
        if (staticTitle) return `${staticTitle} | ${SITE_NAME}`;

        // 3. Fallback
        return SITE_NAME;
    });

    const coinFilterPresets = [
    { id: 1, dimpleFreq: '0.045 0.058', dimpleSeed: 14, grainFreq: '0.16 0.18', grainSeed: 29, rimSpec: 0.92, fieldSpec: 0.44, shadeOpacity: 0.58, edgeFreq: '0.05',  edgeSeed: 19,  rimScale: 2.4, fieldScale: 1.9 },
    { id: 2, dimpleFreq: '0.048 0.054', dimpleSeed: 31, grainFreq: '0.15 0.19', grainSeed: 47, rimSpec: 0.92, fieldSpec: 0.46, shadeOpacity: 0.58, edgeFreq: '0.052', edgeSeed: 53,  rimScale: 2.6, fieldScale: 2.0 },
    { id: 3, dimpleFreq: '0.043 0.060', dimpleSeed: 61, grainFreq: '0.17 0.16', grainSeed: 73, rimSpec: 0.90, fieldSpec: 0.42, shadeOpacity: 0.60, edgeFreq: '0.048', edgeSeed: 83,  rimScale: 2.3, fieldScale: 1.8 },
    { id: 4, dimpleFreq: '0.050 0.056', dimpleSeed: 97, grainFreq: '0.18 0.17', grainSeed: 109, rimSpec: 0.92, fieldSpec: 0.44, shadeOpacity: 0.58, edgeFreq: '0.053', edgeSeed: 127, rimScale: 2.5, fieldScale: 2.0 }
];

    let { data, children }: { data: LayoutData; children: Snippet } = $props();

    let { supabase, session, wallet, dailyIncome } = $derived(data);

    let roundedDailyIncome = $derived.by(() => {
        const rounded = Math.round(Number(dailyIncome ?? 0));
        return rounded === 0 ? 0 : rounded;
    });

    onMount(() => {
        const {
            data: { subscription },
        } = supabase.auth.onAuthStateChange((event, _session) => {
            if (_session?.expires_at !== session?.expires_at) {
                invalidate("supabase:auth");
            }
        });

        return () => subscription.unsubscribe();
    });
</script>

<svelte:head>
    <title>{pageTitle}</title>
</svelte:head>

<!-- Hidden SVG filters: 3 parchment presets + 4 coin rim/field presets -->
<svg width="0" height="0" style="position: absolute; pointer-events: none;" aria-hidden="true">
    <defs>
    <filter id="torn-parchment-sm" x="-10%" y="-20%" width="120%" height="140%">
            <feTurbulence
                type="fractalNoise"
                baseFrequency="0.06"
                numOctaves="3"
                seed="11"
                result="noise"
            />
            <feDisplacementMap
                in="SourceGraphic"
                in2="noise"
                scale="5"
                xChannelSelector="R"
                yChannelSelector="G"
            />
        </filter>
        {#each [
            { id: 'torn-parchment-1', seed: 7 },
            { id: 'torn-parchment-2', seed: 19 },
            { id: 'torn-parchment-3', seed: 42 }
        ] as f}
            <filter id={f.id} x="-15%" y="-15%" width="130%" height="130%">
                <feTurbulence
                    type="fractalNoise"
                    baseFrequency="0.03"
                    numOctaves="4"
                    seed={f.seed}
                    result="noise"
                />
                <feDisplacementMap
                    in="SourceGraphic"
                    in2="noise"
                    scale="24"
                    xChannelSelector="R"
                    yChannelSelector="G"
                />
            </filter>
        {/each}

        {#each coinFilterPresets as c}
            <filter id="coin-rim-{c.id}" x="-12%" y="-12%" width="124%" height="124%" color-interpolation-filters="sRGB">
                <feTurbulence type="fractalNoise" baseFrequency={c.grainFreq} numOctaves="4" seed={c.grainSeed} result="grainRaw" />
                <feColorMatrix in="grainRaw" type="matrix" values="0.44 0 0 0 0.68  0.46 0 0 0 0.60  0.50 0 0 0 0.46  0 0 0 0 1" result="patina" />
                <feBlend in="SourceGraphic" in2="patina" mode="multiply" result="patinated" />
                <feGaussianBlur in="SourceAlpha" stdDeviation="1.9" result="rimAlpha" />
                <feSpecularLighting in="rimAlpha" surfaceScale="3.2" specularConstant={c.rimSpec} specularExponent="28" lighting-color="#fff4cb" result="rimSpec">
                    <feDistantLight azimuth="315" elevation="42" />
                </feSpecularLighting>
                <feComposite in="patinated" in2="rimSpec" operator="arithmetic" k1="0" k2="1" k3="0.62" k4="0" result="specLit" />
                <feColorMatrix in="SourceAlpha" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1 1" result="invAlpha" />
                <feGaussianBlur in="invAlpha" stdDeviation="1.4" result="invBlur" />
                <feOffset in="invBlur" dx="1.5" dy="-1.5" result="shadeOff" />
                <feFlood flood-color="#2a1302" flood-opacity={c.shadeOpacity} result="shadeColor" />
                <feComposite in="shadeColor" in2="shadeOff" operator="in" result="outerShade" />
                <feMerge result="merged">
                    <feMergeNode in="specLit" />
                    <feMergeNode in="outerShade" />
                </feMerge>
                <feComposite in="merged" in2="SourceAlpha" operator="in" result="clipped" />
                <feTurbulence type="fractalNoise" baseFrequency={c.edgeFreq} numOctaves="2" seed={c.edgeSeed} result="edgeWarp" />
                <feDisplacementMap in="clipped" in2="edgeWarp" scale={c.rimScale} xChannelSelector="R" yChannelSelector="G" />
            </filter>

            <filter id="coin-field-{c.id}" x="-12%" y="-12%" width="124%" height="124%" color-interpolation-filters="sRGB">
                <feTurbulence type="fractalNoise" baseFrequency={c.dimpleFreq} numOctaves="3" seed={c.dimpleSeed} result="dimplesRaw" />
                <feGaussianBlur in="dimplesRaw" stdDeviation="0.55" result="dimples" />
                <feTurbulence type="fractalNoise" baseFrequency={c.grainFreq} numOctaves="4" seed={c.grainSeed} result="grainRaw" />
                <feColorMatrix in="grainRaw" type="matrix" values="0.46 0 0 0 0.67  0.48 0 0 0 0.59  0.52 0 0 0 0.45  0 0 0 0 1" result="patina" />
                <feBlend in="SourceGraphic" in2="patina" mode="multiply" result="patinated" />
                <feSpecularLighting in="dimples" surfaceScale="1.6" specularConstant={c.fieldSpec} specularExponent="15" lighting-color="#fff0c4" result="spec">
                    <feDistantLight azimuth="315" elevation="50" />
                </feSpecularLighting>
                <feComposite in="patinated" in2="spec" operator="arithmetic" k1="0" k2="1" k3="0.45" k4="0" result="litField" />
                <feColorMatrix in="SourceAlpha" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1 1" result="invAlpha" />
                <feGaussianBlur in="invAlpha" stdDeviation="1.2" result="aoBlur" />
                <feFlood flood-color="#261102" flood-opacity="0.72" result="aoColor" />
                <feComposite in="aoColor" in2="aoBlur" operator="in" result="aoCrevice" />
                <feGaussianBlur in="invAlpha" stdDeviation="2.6" result="castBlur" />
                <feOffset in="castBlur" dx="-2.4" dy="2.4" result="castOff" />
                <feFlood flood-color="#241002" flood-opacity="0.62" result="castColor" />
                <feComposite in="castColor" in2="castOff" operator="in" result="castShadow" />
                <feGaussianBlur in="invAlpha" stdDeviation="1.4" result="bounceBlur" />
                <feOffset in="bounceBlur" dx="1.8" dy="-1.8" result="bounceOff" />
                <feFlood flood-color="#ffefc0" flood-opacity="0.52" result="bounceColor" />
                <feComposite in="bounceColor" in2="bounceOff" operator="in" result="bounceLight" />
                <feMerge result="merged">
                    <feMergeNode in="litField" />
                    <feMergeNode in="aoCrevice" />
                    <feMergeNode in="bounceLight" />
                    <feMergeNode in="castShadow" />
                </feMerge>
                <feComposite in="merged" in2="SourceAlpha" operator="in" result="clipped" />
                <feTurbulence type="fractalNoise" baseFrequency={c.edgeFreq} numOctaves="2" seed={c.edgeSeed} result="edgeWarp" />
                <feDisplacementMap in="clipped" in2="edgeWarp" scale={c.fieldScale} xChannelSelector="R" yChannelSelector="G" />
            </filter>
        {/each}
        <filter id="ship-plank" x="-1%" y="-6%" width="102%" height="112%" color-interpolation-filters="sRGB">
    <!-- 1. Long horizontal oak fibers -->
    <feTurbulence
        type="fractalNoise"
        baseFrequency="0.006 0.16"
        numOctaves="4"
        seed="12"
        result="grainRaw"
    />
    <feColorMatrix
        in="grainRaw"
        type="matrix"
        values="0.52 0 0 0 0.50
                0.48 0 0 0 0.44
                0.44 0 0 0 0.36
                0    0 0 0 1"
        result="grainTint"
    />
    <feBlend in="SourceGraphic" in2="grainTint" mode="multiply" result="grained" />

    <!-- 2. Top-down grazing light across the grain ridges -->
    <feDiffuseLighting
        in="grainRaw"
        surfaceScale="1.6"
        diffuseConstant="1.05"
        lighting-color="#d8c3a3"
        result="grainLight"
    >
        <feDistantLight azimuth="270" elevation="58" />
    </feDiffuseLighting>
    <feBlend in="grained" in2="grainLight" mode="multiply" result="litWood" />

    <!-- 3. Clip strictly to plank shape BEFORE warping (prevents tan bleed above board) -->
    <feComposite in="litWood" in2="SourceAlpha" operator="in" result="clippedWood" />

    <!-- 4. Subtle hand-hewn edge & fiber warp -->
    <feTurbulence
        type="fractalNoise"
        baseFrequency="0.012 0.05"
        numOctaves="2"
        seed="5"
        result="warp"
    />
    <feDisplacementMap
        in="clippedWood"
        in2="warp"
        scale="3.2"
        xChannelSelector="R"
        yChannelSelector="G"
    />
</filter>
    </defs>
</svg>

<div class="app-container">
    <main class="main-content">
        {@render children()}
    </main>

    <ShipPlank
        as="footer"
        position="fixed-bottom"
        edge="top"
        maxWidth="100%"
        minHeight="76px"
        ariaLabel="Main navigation"
    >
        <div class="top-navbar">
            <div class="nav-left">
                <a href="/" class="logo-section">
                    <span class="logo-icon">🌕</span>
                    <span class="logo-text">doubloon.in</span>
                </a>

                <nav class="game-switcher desktop-only">
                   <a
    href="/lol"
    class="nav-tab"
    class:active={page.url.pathname.startsWith('/lol')}
>
    League of Legends
</a>
<a
    href="/eve"
    class="nav-tab"
    class:active={page.url.pathname.startsWith('/eve')}
>
    EVE Online
</a>
                </nav>
            </div>

            {#if session && wallet}
    <div class="stats-grid">
        <div class="stat-card desktop-only">
            <span class="stat-label">Liquid Stack</span>
            <span class="stat-value text-gold">
                {formatDoubloons(wallet.balance, 0)} <span class="currency-ticker">doubs</span>
            </span>
        </div>

        <div class="stat-card desktop-only">
            <span class="stat-label">Daily Yield</span>
            <span
                class="stat-value"
                class:text-green={roundedDailyIncome > 0}
                class:text-red={roundedDailyIncome < 0}
                class:text-neutral={roundedDailyIncome === 0}
            >
                {formatDoubloonRate(roundedDailyIncome, 0)}
                <span class="currency-ticker">doubs/day</span>
            </span>
        </div>
    </div>
{/if}

            <div class="profile-section">
                <a
    href="/leaderboard"
    class="badge leaderboard-badge"
    class:active={page.url.pathname.startsWith('/leaderboard')}
>
    Leaderboard
</a>

                {#if session && wallet}
                    {#if session.user.is_anonymous}
                        <a href="/me" class="badge guest-badge">Guest Account</a>
                    {:else}
                        <a href="/me" class="badge user-badge">Trader</a>
                    {/if}
                {:else}
                    <a href="/login" class="badge login-badge">Login</a>
                {/if}
            </div>
        </div>
    </ShipPlank>
</div>

<style>
    :global(body) {
        margin: 0;
        font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        background-color: #0d1117;
        color: #c9d1d9;
    }

    :global(:root) {
        --font-pirate-display: 'Pirata One', Georgia, serif;
        --font-pirate-body: 'EB Garamond', Georgia, serif;
    }

    .app-container {
        display: flex;
        flex-direction: column;
        min-height: 100vh;
    }

    .top-navbar {
        display: flex;
        justify-content: space-between;
        align-items: center;
        width: 100%;
        gap: 1rem;
    }

    .nav-left {
        display: flex;
        align-items: center;
        gap: 1.75rem;
    }

    .logo-section {
        display: flex;
        align-items: center;
        gap: 0.5rem;
        font-family: 'EB Garamond', Georgia, serif;
        font-weight: 700;
        font-size: 1.3rem;
        letter-spacing: 0.04em;
        text-decoration: none;
        color: #f8ead2;
        text-shadow: 0 2px 4px rgba(0, 0, 0, 0.75);
    }

    .game-switcher {
        display: flex;
        align-items: center;
        gap: 0.65rem;
    }

    .profile-section {
        display: flex;
        align-items: center;
        gap: 0.65rem;
    }

    /* Shared Torn Parchment Scrap Button */
    .nav-tab,
    .badge {
        position: relative;
        isolation: isolate;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        padding: 0.42rem 1rem;
        font-family: 'EB Garamond', Georgia, serif;
        font-size: 0.96rem;
        font-weight: 700;
        letter-spacing: 0.05em;
        text-decoration: none;
        color: #2b180a;
        cursor: pointer;
        filter: drop-shadow(0 3px 5px rgba(0, 0, 0, 0.7));
        transition: transform 0.14s ease, filter 0.18s ease, color 0.18s ease;
    }

    .nav-tab::before,
    .badge::before {
        content: '';
        position: absolute;
        inset: 0;
        z-index: -1;
        border-radius: 2px;
        background:
            radial-gradient(ellipse at 28% 25%, rgba(248, 234, 206, 0.75) 0%, transparent 55%),
            radial-gradient(circle at 82% 78%, rgba(112, 62, 20, 0.45) 0%, transparent 45%),
            #cfa972;
        box-shadow:
            inset 0 0 12px rgba(78, 38, 11, 0.65),
            inset 0 0 4px rgba(42, 18, 4, 0.6);
        filter: url(#torn-parchment-sm);
        transition: background 0.18s ease, box-shadow 0.18s ease;
    }

    .nav-tab:hover,
    .badge:hover {
        transform: translateY(-1px);
        filter: drop-shadow(0 5px 8px rgba(0, 0, 0, 0.8)) brightness(1.06);
    }

    .nav-tab:active,
    .badge:active {
        transform: translateY(1px) scale(0.98);
    }

    /* Brighter parchment for the currently active route */
    .nav-tab.active::before,
    .leaderboard-badge.active::before {
        background:
            radial-gradient(ellipse at 30% 25%, rgba(255, 245, 224, 0.9) 0%, transparent 60%),
            radial-gradient(circle at 82% 78%, rgba(140, 82, 24, 0.35) 0%, transparent 45%),
            #e4c794;
        box-shadow:
            inset 0 0 10px rgba(120, 68, 16, 0.5),
            inset 0 0 0 1.5px rgba(160, 112, 24, 0.55);
    }

    /* Ink color accents for account states */
    .user-badge {
        color: #16442c;
    }

    .guest-badge {
        color: #7a3e06;
    }

    .login-badge {
        color: #6d1713;
    }

    .stats-grid {
        display: flex;
        gap: 2rem;
        align-items: center;
    }

    .stat-card {
        display: flex;
        flex-direction: column;
        align-items: center;
        text-shadow: 0 1px 3px rgba(0, 0, 0, 0.8);
    }

    .stat-label {
        font-family: 'EB Garamond', Georgia, serif;
        font-size: 0.78rem;
        font-weight: 700;
        letter-spacing: 0.08em;
        color: #d6be96;
    }

    .stat-value {
        font-size: 1.08rem;
        font-weight: 600;
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    }

    .currency-ticker {
        font-size: 0.75rem;
        font-weight: 400;
        opacity: 0.8;
    }

    .text-gold { color: #ffd700; }
    .text-green { color: #4ade80; }
    .text-red { color: #fca5a5; }
    .text-neutral { color: #f8ead2; }

    .main-content {
        flex: 1;
        padding: 1.5rem 1.5rem 6.5rem;
    }

    @media (max-width: 900px) {
        .desktop-only { display: none; }
        .nav-left { gap: 1rem; }
    }
</style>