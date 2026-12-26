<script lang="ts">
    import { invalidate } from "$app/navigation";
    import { page } from "$app/stores";
    import { onMount, type Snippet } from "svelte";
    import type { LayoutData } from "./$types";
    import '@fontsource/pirata-one';
    import '@fontsource/im-fell-english/400.css';
    import '@fontsource/im-fell-english/400-italic.css';
    import '@fontsource/cinzel/700.css';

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

<!-- Hidden SVG filters: 3 parchment presets + 4 coin rim/field presets -->
<svg width="0" height="0" style="position: absolute; pointer-events: none;" aria-hidden="true">
    <defs>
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
    </defs>
</svg>

<div class="app-container">
    <header class="top-navbar">
        <div class="nav-left">
            <a href="/" class="logo-section">
                <span class="logo-icon">🌕</span>
                <span class="logo-text">doubloon.in</span>
            </a>

            <!-- ✨ New Game Navigation Switcher -->
            <nav class="game-switcher desktop-only">
                <a 
                    href="/lol" 
                    class="nav-tab" 
                    class:active={$page.url.pathname.startsWith('/lol')}
                >
                    LoL Market
                </a>
                <a 
                    href="/eve" 
                    class="nav-tab" 
                    class:active={$page.url.pathname.startsWith('/eve')}
                >
                    EVE Warzone
                </a>
            </nav>
        </div>

        {#if session && wallet}
            <div class="stats-grid">
                <div class="stat-card desktop-only">
                    <span class="stat-label">Liquid Stack</span>
                    <span class="stat-value text-gold">
                        {wallet.balance.toLocaleString()} <span class="currency-ticker">doubs</span>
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
        {roundedDailyIncome > 0 ? "+" : ""}{roundedDailyIncome.toLocaleString("en-US")}
        <span class="currency-ticker">doubs/day</span>
    </span>
</div>
            </div>

            <div class="profile-section">
                {#if session.user.is_anonymous}
                    <a href="/me" class="badge guest-badge">Guest Account</a>
                {:else}
                    <a href="/me" class="badge user-badge">Trader</a>
                {/if}
            </div>
        {:else}
            <div class="profile-section">
                <a href="/login" class="badge login-badge">Login</a>
            </div>
        {/if}
    </header>

    <main class="main-content">
        {@render children()}
    </main>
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
    --font-pirate-body: 'IM Fell English', Georgia, serif;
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
        padding: 0.75rem 1.5rem;
        background: rgba(22, 27, 34, 0.8);
        backdrop-filter: blur(12px);
        border-bottom: 1px solid #30363d;
        position: sticky;
        top: 0;
        z-index: 100;
    }

    .nav-left {
        display: flex;
        align-items: center;
        gap: 2rem;
    }

    .logo-section {
        display: flex;
        align-items: center;
        gap: 0.5rem;
        font-weight: 700;
        font-size: 1.15rem;
        text-decoration: none;
        color: inherit;
    }

    /* ✨ Game Switcher Styles */
    .game-switcher {
        display: flex;
        gap: 0.5rem;
        background: rgba(10, 10, 15, 0.6);
        padding: 4px;
        border-radius: 8px;
        border: 1px solid rgba(255, 255, 255, 0.05);
    }

    .nav-tab {
        text-decoration: none;
        color: #8b949e;
        font-size: 0.85rem;
        font-weight: 600;
        padding: 6px 14px;
        border-radius: 6px;
        transition: all 0.2s ease;
        border: 1px solid transparent;
    }

    .nav-tab:hover {
        color: #c9d1d9;
        background: rgba(255, 255, 255, 0.05);
    }

    .nav-tab.active {
        color: #d4af37;
        background: rgba(212, 175, 55, 0.1);
        border: 1px solid rgba(212, 175, 55, 0.2);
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
    }

    .stat-label {
        font-size: 0.7rem;
        text-transform: uppercase;
        letter-spacing: 0.05em;
        color: #8b949e;
    }

    .stat-value {
        font-size: 1.1rem;
        font-weight: 600;
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    }

    .currency-ticker {
        font-size: 0.75rem;
        font-weight: 400;
        opacity: 0.7;
    }

    .text-gold { color: #ffd700; }
    .text-green { color: #39d353; }
    .text-red { color: #ff7b72; } 
    .text-neutral { color: #c9d1d9; }

    .badge {
        font-size: 0.75rem;
        padding: 0.35rem 0.75rem;
        border-radius: 12px;
        font-weight: 500;
        text-decoration: none;
        cursor: pointer;
    }

    .guest-badge {
        background: rgba(240, 140, 0, 0.15);
        color: #f08c00;
        border: 1px solid rgba(240, 140, 0, 0.3);
    }

    .user-badge {
        background: rgba(57, 211, 83, 0.15);
        color: #39d353;
        border: 1px solid rgba(57, 211, 83, 0.3);
    }

    .login-badge {
        background: rgba(212, 175, 55, 0.15);
        color: #d4af37;
        border: 1px solid rgba(212, 175, 55, 0.3);
        transition: background 0.2s ease, transform 0.1s ease;
    }

    .login-badge:hover {
        background: rgba(212, 175, 55, 0.25);
    }
    
    .login-badge:active {
        transform: scale(0.98);
    }

    .main-content {
        flex: 1;
        padding: 1.5rem;
    }

    @media (max-width: 900px) {
        .desktop-only { display: none; }
        .nav-left { gap: 1rem; }
    }
</style>