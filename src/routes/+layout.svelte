<script lang="ts">
    import { invalidate } from "$app/navigation";
    import { onMount, type Snippet } from "svelte";
    import type { LayoutData } from "./$types";
    
    // ✨ IMPORT THE GLOBAL STATE
    import { uiState } from "$lib/state/ui.svelte";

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

<div class="app-container">
    <!-- ✨ The header is now always visible -->
    <header class="top-navbar">
        <div class="logo-section">
            <span class="logo-icon">🌕</span>
            <span class="logo-text">doubloon.in</span>
        </div>

        <div class="mode-toggle">
            <button 
                class="toggle-btn" 
                class:active={uiState.displayMode === 'payout'}
                onclick={() => uiState.displayMode = 'payout'}
            >
                💰 Payout
            </button>
            <button 
                class="toggle-btn" 
                class:active={uiState.displayMode === 'price'}
                onclick={() => uiState.displayMode = 'price'}
            >
                📈 Price
            </button>
        </div>

        <!-- ✨ Move the conditional check here, so only the private data hides on logout -->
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

    .logo-section {
        display: flex;
        align-items: center;
        gap: 0.5rem;
        font-weight: 700;
        font-size: 1.15rem;
    }

    /* ✨ NEW: Toggle CSS */
    .mode-toggle {
        display: flex;
        background: rgba(10, 10, 15, 0.8);
        border-radius: 20px;
        border: 1px solid rgba(255, 255, 255, 0.1);
        padding: 4px;
        gap: 4px;
    }

    .toggle-btn {
        background: transparent;
        border: none;
        color: #8b949e;
        font-size: 0.85rem;
        font-weight: 600;
        padding: 6px 14px;
        border-radius: 16px;
        cursor: pointer;
        transition: all 0.2s ease;
        font-family: inherit;
    }

    .toggle-btn:hover {
        color: #c9d1d9;
    }

    .toggle-btn.active {
        background: rgba(212, 175, 55, 0.15);
        color: #d4af37;
        border: 1px solid rgba(212, 175, 55, 0.3);
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.2);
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
        padding: 0.25rem 0.6rem;
        border-radius: 12px;
        font-weight: 500;
        text-decoration: none;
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

    .main-content {
        flex: 1;
        padding: 1.5rem;
    }

    @media (max-width: 900px) {
        .desktop-only { display: none; }
    }
</style>