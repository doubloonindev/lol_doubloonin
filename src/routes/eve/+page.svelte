<!-- src/routes/eve/+page.svelte -->
<script lang="ts">
    // We will wire this up to a +page.server.ts file later 
    // to fetch the faction_stats and campaign_escrows data.
</script>

<div class="eve-dashboard">
    <header class="dashboard-header">
        <h1>EVE Warzone & Insurgency</h1>
        <p>Tracking live factional warfare and pirate escrows.</p>
    </header>

    <div class="content-grid">
        <div class="card">
            <h2>Campaign Escrows</h2>
            <p>Escrow data will load here soon...</p>
        </div>
        
        <div class="card">
            <h2>System Control</h2>
            <p>Faction stats will load here soon...</p>
        </div>
    </div>
</div>

<style>
    .eve-dashboard {
        max-width: 1200px;
        margin: 0 auto;
        animation: fadeIn 0.3s ease-out;
    }

    .dashboard-header {
        margin-bottom: 2rem;
        border-bottom: 1px solid rgba(212, 175, 55, 0.2);
        padding-bottom: 1rem;
    }

    .dashboard-header h1 {
        color: #e5e7eb;
        font-size: 1.5rem;
        margin: 0 0 0.5rem 0;
        letter-spacing: 1.5px;
        text-transform: uppercase;
    }

    .dashboard-header p {
        color: #8b949e;
        margin: 0;
        font-size: 0.95rem;
    }

    .content-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
        gap: 1.5rem;
    }

    .card {
        background: rgba(31, 41, 55, 0.4);
        border: 1px solid rgba(255, 255, 255, 0.05);
        border-radius: 12px;
        padding: 1.5rem;
        backdrop-filter: blur(12px);
    }

    .card h2 {
        margin: 0 0 1rem 0;
        font-size: 1.1rem;
        color: #d4af37;
        text-transform: uppercase;
        letter-spacing: 1px;
    }

    .card p {
        color: #8d7b68;
        font-size: 0.9rem;
        margin: 0;
        font-style: italic;
    }

    @keyframes fadeIn {
        from { opacity: 0; transform: translateY(5px); }
        to { opacity: 1; transform: translateY(0); }
    }
</style>