<script lang="ts">
    let { data } = $props();

    const FACTION_NAMES: Record<number, string> = {
        500001: 'Caldari State',
        500002: 'Minmatar Republic',
        500003: 'Amarr Empire',
        500004: 'Gallente Federation',
        500010: 'Guristas Pirates',
        500011: 'Angel Cartel'
    };

    // Dictionary to translate the numeric ID back into the image filename slug
    const FACTION_SLUGS: Record<number, string> = {
        500001: 'caldari',
        500002: 'minmatar',
        500003: 'amarr',
        500004: 'gallente',
        500010: 'guristas',
        500011: 'angel'
    };

    let factionName = $derived(FACTION_NAMES[data.factionId] || 'Unknown Faction');
    let factionSlug = $derived(FACTION_SLUGS[data.factionId] || 'unknown');

    // Calculate how many systems they actually control right now, 
    // using the same control logic from the interactive map.
    let controlledSystemsCount = $derived(
        data.systems.filter((sys: any) => {
            // Pirates take absolute control at corruption level 5
            if (sys.corruption_state === 5) {
                if ((sys.owner_faction_id === 500001 || sys.owner_faction_id === 500004) && data.factionId === 500010) return true;
                if ((sys.owner_faction_id === 500003 || sys.owner_faction_id === 500002) && data.factionId === 500011) return true;
                return false; // If corrupted, empires lose control
            }
            // Otherwise, occupier overrides owner
            const currentController = (sys.occupier_faction_id && sys.occupier_faction_id !== 0) 
                ? sys.occupier_faction_id 
                : sys.owner_faction_id;
                
            return currentController === data.factionId;
        }).length
    );
</script>

<div class="faction-page">
    <header class="faction-header">
        <a href="/eve" class="back-link">← Back to Warzone</a>
        
        <div class="header-content">
            <!-- Dynamically load the image from the /static/images/factions folder -->
            <img src="/assets/images/eve/faction-detail-backgrounds/{factionSlug}.jpg" alt="{factionName} Background" class="faction-logo" />
            
            <div class="header-text">
                <h1>{factionName}</h1>
                <p>Live factional warfare metrics and system control.</p>
            </div>
        </div>
    </header>

    <div class="stats-grid">
        <div class="stat-card">
            <h2>Systems Controlled</h2>
            <div class="stat-value">{controlledSystemsCount}</div>
        </div>

        <div class="stat-card">
            <h2>Tier Payout Target</h2>
            <div class="stat-value">
                {#if data.latestPayout}
                    {data.latestPayout} <span class="unit">Systems</span>
                {:else}
                    <span class="placeholder-text">Pending update...</span>
                {/if}
            </div>
        </div>
    </div>
    
    <div class="details-section">
        <h2>System Roster</h2>
        <p class="placeholder-text">List of active frontline and command systems will go here...</p>
    </div>
</div>

<style>
    .faction-page {
        max-width: 1200px;
        margin: 0 auto;
        animation: fadeIn 0.3s ease-out;
    }

    .faction-header {
        margin-bottom: 2rem;
        border-bottom: 1px solid rgba(212, 175, 55, 0.2);
        padding-bottom: 1rem;
    }

    .header-content {
        display: flex;
        align-items: center;
        gap: 1.5rem;
    }

    .faction-logo {
        width: 80px;
        height: 80px;
        border-radius: 8px; /* Slight rounding for a clean look */
        object-fit: cover;
        border: 2px solid rgba(212, 175, 55, 0.3);
        background-color: rgba(15, 10, 5, 0.8);
    }

    .back-link {
        display: inline-block;
        color: #8b949e;
        text-decoration: none;
        margin-bottom: 1.5rem;
        font-size: 0.9rem;
        transition: color 0.2s ease;
    }

    .back-link:hover {
        color: #d4af37;
    }

    .header-text h1 {
        color: #e5e7eb;
        font-size: 2rem;
        margin: 0 0 0.5rem 0;
        letter-spacing: 1.5px;
        text-transform: uppercase;
    }

    .header-text p {
        color: #8b949e;
        margin: 0;
        font-size: 1rem;
    }

    .stats-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
        gap: 1.5rem;
        margin-bottom: 2rem;
    }

    .stat-card {
        background: rgba(31, 41, 55, 0.4);
        border: 1px solid rgba(255, 255, 255, 0.05);
        border-radius: 12px;
        padding: 1.5rem;
        backdrop-filter: blur(12px);
    }

    .stat-card h2 {
        margin: 0 0 0.5rem 0;
        font-size: 0.9rem;
        color: #8b949e;
        text-transform: uppercase;
        letter-spacing: 1px;
    }

    .stat-value {
        font-size: 2.5rem;
        font-weight: bold;
        color: #d4af37;
    }

    .unit {
        font-size: 1rem;
        color: #8b949e;
        font-weight: normal;
    }

    .details-section h2 {
        color: #e5e7eb;
        font-size: 1.25rem;
        margin-bottom: 1rem;
    }

    .placeholder-text {
        color: #8d7b68;
        font-style: italic;
        font-size: 0.9rem;
    }

    @keyframes fadeIn {
        from { opacity: 0; transform: translateY(5px); }
        to { opacity: 1; transform: translateY(0); }
    }
</style>