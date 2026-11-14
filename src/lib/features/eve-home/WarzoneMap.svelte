<script lang="ts">
    interface SystemNode {
        system_id: number;
        name: string;
        x: number;
        y: number;
        z: number;
        owner_faction_id: number;
        occupier_faction_id: number;
        corruption_state: number;
        suppression_state: number;
    }

    let { systems = [] }: { systems: SystemNode[] } = $props();

    const FACTIONS = {
        CALDARI: 500001,
        MINMATAR: 500002,
        AMARR: 500003,
        GALLENTE: 500004,
        GURISTAS: 500010,
        ANGEL: 500011
    };

    // Add this new mapping dictionary
    const FACTION_SLUGS: Record<number, string> = {
        [FACTIONS.CALDARI]: 'caldari',
        [FACTIONS.MINMATAR]: 'minmatar',
        [FACTIONS.AMARR]: 'amarr',
        [FACTIONS.GALLENTE]: 'gallente',
        [FACTIONS.GURISTAS]: 'guristas',
        [FACTIONS.ANGEL]: 'angel'
    };

    const FACTION_NAMES: Record<number, string> = {
        [FACTIONS.CALDARI]: 'Caldari State',
        [FACTIONS.MINMATAR]: 'Minmatar Republic',
        [FACTIONS.AMARR]: 'Amarr Empire',
        [FACTIONS.GALLENTE]: 'Gallente Federation'
    };

    // Track which faction the user's mouse is currently resting on
    let hoveredFaction = $state<number | null>(null);

    // Calculate the geographical center (centroid) for each faction's label
    let groupedSystemsArray = $derived(
        Object.entries(
            systems.reduce((acc, sys) => {
                const owner = sys.owner_faction_id;
                if (!acc[owner]) acc[owner] = { systems: [], sumX: 0, sumZ: 0 };
                
                acc[owner].systems.push(sys);
                acc[owner].sumX += sys.x;
                acc[owner].sumZ += sys.z;
                
                return acc;
            }, {} as Record<number, { systems: SystemNode[], sumX: number, sumZ: number }>)
        ).map(([id, data]) => {
            return {
                factionId: Number(id),
                systems: data.systems,
                // Average the coordinates to find the exact center of the clump
                centerX: data.sumX / data.systems.length,
                centerZ: data.sumZ / data.systems.length 
            };
        })
    );

    // Helper to determine who actually controls the system right now
    const getCurrentController = (ownerId: number, occupierId: number, corrState: number) => {
        if (corrState === 5) {
            if (ownerId === FACTIONS.CALDARI || ownerId === FACTIONS.GALLENTE) return FACTIONS.GURISTAS;
            if (ownerId === FACTIONS.AMARR || ownerId === FACTIONS.MINMATAR) return FACTIONS.ANGEL;
        }
        return (occupierId && occupierId !== 0) ? occupierId : ownerId;
    };

    const getNodeColor = (ownerId: number, occupierId: number, corrState: number) => {
        const currentController = getCurrentController(ownerId, occupierId, corrState);

        switch (currentController) {
            case FACTIONS.AMARR: return '#d4af37';   
            case FACTIONS.MINMATAR: return '#ef4444'; 
            case FACTIONS.CALDARI: return '#3b82f6';  
            case FACTIONS.GALLENTE: return '#10b981'; 
            case FACTIONS.GURISTAS: return '#8C6A3E'; 
            case FACTIONS.ANGEL: return '#f8fafc'; 
            default: return '#6b7280';                
        }
    };

    // Helper to determine the stroke outline color for active insurgencies
    const getInsurgencyStroke = (ownerId: number, corrState: number) => {
        // If the system is inactive (-1), hide the outline
        if (corrState === -1) return 'transparent';

        // If it is 0 or higher, it is an active or forecast insurgency target
        if (ownerId === FACTIONS.CALDARI || ownerId === FACTIONS.GALLENTE) {
            return '#8C6A3E'; // Guristas Orange
        }
        if (ownerId === FACTIONS.AMARR || ownerId === FACTIONS.MINMATAR) {
            return '#f8fafc'; // Angel Cartel White
        }
        
        return 'transparent';
    };
</script>

<!-- Clear the hover state if the mouse leaves the map entirely -->
<div class="map-container" onmouseleave={() => hoveredFaction = null}>
    <svg viewBox="-110 -110 220 220" class="warzone-svg">
        {#each groupedSystemsArray as group}
            <!-- Set the hover state to this faction when entering their territory -->
            <a href="/eve/{FACTION_SLUGS[group.factionId]}"
               class="faction-group"
               onmouseenter={() => hoveredFaction = group.factionId}
            >
                
                <!-- Render the solar systems -->
                {#each group.systems as sys}
                    {@const controller = getCurrentController(sys.owner_faction_id, sys.occupier_faction_id, sys.corruption_state)}
                    {@const isDimmed = hoveredFaction !== null && controller !== hoveredFaction}
                    
                    <g transform="translate({sys.x}, {-sys.z})">
                        <circle 
                            r="1.75" 
                            fill={getNodeColor(sys.owner_faction_id, sys.occupier_faction_id, sys.corruption_state)} 
                            stroke={getInsurgencyStroke(sys.owner_faction_id, sys.corruption_state)}
                            stroke-width={sys.corruption_state > -1 ? "0.75" : "0"}
                            class="node-circle"
                            class:dimmed={isDimmed}
                        />
                    </g>
                {/each}
                
                <!-- Render the dynamically centered faction label -->
                {#if FACTION_NAMES[group.factionId]}
                    {@const isLabelDimmed = hoveredFaction !== null && hoveredFaction !== group.factionId}
                    <text 
                        x={group.centerX} 
                        y={-group.centerZ} 
                        class="faction-label"
                        class:dimmed={isLabelDimmed}
                        class:highlighted={hoveredFaction === group.factionId}
                    >
                        {FACTION_NAMES[group.factionId]}
                    </text>
                {/if}
                
            </a>
        {/each}
    </svg>
</div>

<style>
    .map-container {
        width: 100%;
        /* Prevents the 1:1 map from becoming monstrously tall on large screens */
        max-height: 75vh; 
        margin: 0 auto;
        overflow: visible; /* Lets the nodes breathe */
    }

    .warzone-svg {
        width: 100%;
        height: 100%;
        display: block;
    }

    .faction-group {
        cursor: pointer;
    }

    .node-circle {
        transition: opacity 0.3s ease;
    }

    .faction-label {
        fill: rgba(255, 255, 255, 0.5);
        font-size: 7px;
        font-weight: 600;
        text-anchor: middle;
        text-transform: uppercase;
        letter-spacing: 1.5px;
        transition: fill 0.3s ease, opacity 0.3s ease;
        text-shadow: 0px 1px 2px rgba(0, 0, 0, 0.9), 0px -1px 2px rgba(0, 0, 0, 0.9);
        cursor: pointer; /* Ensures the mouse turns into a hand when over the text */
    }

    /* Shared class to dim both enemy circles and enemy text labels */
    .dimmed {
        opacity: 0.15;
    }

    /* Highlight the text of the faction currently being hovered */
    .faction-label.highlighted {
        fill: rgba(255, 255, 255, 0.95);
    }
</style>