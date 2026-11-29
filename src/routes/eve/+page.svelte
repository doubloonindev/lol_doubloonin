<!-- src/routes/eve/+page.svelte -->
<script lang="ts">
    import WarzoneMap from '$lib/features/eve/WarzoneMap.svelte';


    // Accept data from a +page.server.ts file (which we will wire up next)
    let { data } = $props();
    let escrows = $derived(data.escrows ?? []);

    // Fallback to an empty array so the page doesn't crash before the server file is ready
    let systems = $derived(data?.warzoneSystems || []);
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

    <div class="map-section">
        <h2>Live Warzone Map</h2>
        {#if systems.length > 0}
            <WarzoneMap {systems} {escrows} />
        {:else}
            <p class="placeholder-text">Loading warzone topology...</p>
        {/if}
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
        margin-bottom: 1.5rem;
    }

    .card {
        background: rgba(31, 41, 55, 0.4);
        border: 1px solid rgba(255, 255, 255, 0.05);
        border-radius: 12px;
        padding: 1.5rem;
        backdrop-filter: blur(12px);
    }

    .map-section {
        margin-top: 2rem;
        display: flex;
        flex-direction: column;
        align-items: center;
        width: 100%;
    }

    .map-section h2 {
        margin: 0 0 1.5rem 0;
        font-size: 1.1rem;
        color: #d4af37;
        text-transform: uppercase;
        letter-spacing: 1px;
        align-self: flex-start;
    }

    .card h2 {
        margin: 0 0 1rem 0;
        font-size: 1.1rem;
        color: #d4af37;
        text-transform: uppercase;
        letter-spacing: 1px;
        align-self: flex-start;
    }

    .placeholder-text {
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