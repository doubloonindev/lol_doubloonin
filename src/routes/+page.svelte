<!-- src/routes/+page.svelte -->
<script lang="ts">
</script>

<div class="landing-container">
    <div class="hero">
        <h1>Welcome to <span class="text-gold">doubloon.in</span></h1>
        <p>Select a market dashboard to begin trading and tracking.</p>
    </div>

    <div class="portal-grid">
        <a href="/lol" class="portal-card lol-card">
            <div class="portal-icon">⚔️</div>
            <h2>League of Legends</h2>
            <p>Live esports market, champion payouts, and match predictions.</p>
        </a>
        
        <a href="/eve" class="portal-card eve-card">
            <div class="portal-icon">🚀</div>
            <h2>EVE Online</h2>
            <p>Warzone control, pirate insurgencies, and campaign escrows.</p>
        </a>
    </div>
</div>

<style>
    .landing-container {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        min-height: 70vh;
        text-align: center;
        animation: fadeIn 0.4s ease-out;
    }

    .hero {
        margin-bottom: 4rem;
    }

    .hero h1 {
        font-size: 3rem;
        margin: 0 0 1rem 0;
        color: #e5e7eb;
    }

    .text-gold {
        color: #d4af37;
    }

    .hero p {
        font-size: 1.2rem;
        color: #8b949e;
        max-width: 500px;
        margin: 0 auto;
    }

    .portal-grid {
        display: flex;
        gap: 2rem;
        flex-wrap: wrap;
        justify-content: center;
    }

    .portal-card {
        display: flex;
        flex-direction: column;
        align-items: center;
        width: 300px;
        padding: 3rem 2rem;
        background: rgba(31, 41, 55, 0.4);
        border: 1px solid rgba(255, 255, 255, 0.05);
        border-radius: 16px;
        text-decoration: none;
        color: inherit;
        transition: all 0.3s ease;
        backdrop-filter: blur(12px);
    }

    .portal-card:hover {
        transform: translateY(-5px);
        background: rgba(45, 55, 72, 0.6);
        border-color: rgba(212, 175, 55, 0.4);
        box-shadow: 0 10px 25px rgba(0, 0, 0, 0.3);
    }

    .portal-icon {
        font-size: 4rem;
        margin-bottom: 1.5rem;
        transition: transform 0.3s ease;
    }

    .portal-card:hover .portal-icon {
        transform: scale(1.1);
    }

    .portal-card h2 {
        margin: 0 0 1rem 0;
        font-size: 1.5rem;
        color: #e5e7eb;
        transition: color 0.3s ease;
    }

    .portal-card p {
        margin: 0;
        color: #8b949e;
        line-height: 1.6;
    }

    /* Game-specific hover colors */
    .lol-card:hover h2 {
        color: #0bc6e3; /* Hextech Blue */
    }

    .eve-card:hover h2 {
        color: #f08c00; /* Minmatar Rust/Gold */
    }

    @keyframes fadeIn {
        from { opacity: 0; transform: translateY(10px); }
        to { opacity: 1; transform: translateY(0); }
    }
</style>