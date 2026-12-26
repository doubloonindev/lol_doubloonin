<script lang="ts">
    import { invalidate } from "$app/navigation";
    import { page } from "$app/stores";
    import { onMount, type Snippet } from "svelte";
    import type { LayoutData } from "./$types";
    import '@fontsource/pirata-one';
    import '@fontsource/im-fell-english/400.css';
    import '@fontsource/im-fell-english/400-italic.css';

    import '@fontsource/im-fell-english/400.css';
import '@fontsource/im-fell-english/400-italic.css';
import '@fontsource/cinzel/700.css';
    
    let { data, children }: { data: LayoutData; children: Snippet } = $props();

    let { supabase, session, wallet, dailyIncome } = $derived(data);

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
<!-- Hidden SVG filters for torn deckled parchment edges -->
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
                    <span class="stat-label">Liquid Balance</span>
                    <span class="stat-value text-gold">
                        {wallet.balance.toLocaleString()} <span class="currency-ticker">doubs</span>
                    </span>
                </div>

                <div class="stat-card desktop-only">
                    <span class="stat-label">Daily Yield</span>
                    <span 
                        class="stat-value"
                        class:text-green={dailyIncome > 0}
                        class:text-red={dailyIncome < 0}
                        class:text-neutral={dailyIncome === 0}
                    >
                        {dailyIncome > 0 ? "+" : ""}{dailyIncome.toLocaleString()} <span class="currency-ticker">doubs/day</span>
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