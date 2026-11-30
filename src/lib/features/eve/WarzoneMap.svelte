<script lang="ts">
    interface SystemNode {
        system_id: number;
        owner_faction_id: number;
        occupier_faction_id: number | null;
        corruption_state: number | null;
        suppression_state: number | null;
    }

    let { systems = [], escrows = [] }: { systems: SystemNode[]; escrows?: any[] } = $props();

    const FACTIONS = {
        CALDARI: 500001,
        MINMATAR: 500002,
        AMARR: 500003,
        GALLENTE: 500004,
        GURISTAS: 500010,
        ANGEL: 500011
    };

    const isPirate = (id: number | null) =>
        id === FACTIONS.GURISTAS || id === FACTIONS.ANGEL;

    // Active empire holding the system before stage-5 pirate takeover
    const getActiveEmpire = (ownerId: number, occupierId: number | null) =>
        occupierId && occupierId !== 0 && !isPirate(occupierId) ? occupierId : ownerId;

    // Determine who actually controls the system right now
    const getCurrentController = (
        ownerId: number,
        occupierId: number | null,
        corrState: number | null
    ) => {
        const activeEmpire = getActiveEmpire(ownerId, occupierId);
        if (corrState === 5) {
            if (activeEmpire === FACTIONS.CALDARI || activeEmpire === FACTIONS.GALLENTE) {
                return FACTIONS.GURISTAS;
            }
            if (activeEmpire === FACTIONS.AMARR || activeEmpire === FACTIONS.MINMATAR) {
                return FACTIONS.ANGEL;
            }
        }
        return activeEmpire;
    };

let mapData = $derived.by(() => {
        const data = {
            gallente_systems: 0,
            caldari_systems: 0,
            amarr_systems: 0,
            minmatar_systems: 0,
            guristas_corruption: 0,
            angel_corruption: 0,
            gallente_victims: 0,
            caldari_victims: 0,
            amarr_victims: 0,
            minmatar_victims: 0
        };

        systems.forEach((sys) => {
            const activeEmpire = getActiveEmpire(sys.owner_faction_id, sys.occupier_faction_id);

            // 1. FW Empire Control (matches EVE Frontlines 26 / 64)
            // Swap activeEmpire for getCurrentController(...) if you want net uncorrupted (22 / 61)
            if (activeEmpire === FACTIONS.GALLENTE) data.gallente_systems++;
            if (activeEmpire === FACTIONS.CALDARI) data.caldari_systems++;
            if (activeEmpire === FACTIONS.AMARR) data.amarr_systems++;
            if (activeEmpire === FACTIONS.MINMATAR) data.minmatar_systems++;

            // 2. Stage-5 Corrupted Systems (matches EVE Frontlines 7)
            if (sys.corruption_state === 5) {
                if (activeEmpire === FACTIONS.GALLENTE) {
                    data.guristas_corruption++;
                    data.gallente_victims++;
                } else if (activeEmpire === FACTIONS.CALDARI) {
                    data.guristas_corruption++;
                    data.caldari_victims++;
                } else if (activeEmpire === FACTIONS.AMARR) {
                    data.angel_corruption++;
                    data.amarr_victims++;
                } else if (activeEmpire === FACTIONS.MINMATAR) {
                    data.angel_corruption++;
                    data.minmatar_victims++;
                }
            }
        });

        return data;
    });

    const formatPrice = (rawPrice: any) => {
        const safeNumber = Number(rawPrice);
        return new Intl.NumberFormat('en-US', {
            minimumFractionDigits: 0,
            maximumFractionDigits: 0
        }).format(isNaN(safeNumber) ? 0 : safeNumber);
    };

    const getStolenDbl = (pirateId: number) => {
        const total = escrows
            .filter((e: any) => Number(e.pirate_faction_id ?? e.faction_id) === pirateId)
            .reduce((sum: number, e: any) => sum + Number(e.accumulated_dbln ?? 0), 0);
        return formatPrice(total);
    };

    const getRadius = (systemsCount: number) => Math.sqrt(Math.max(systemsCount, 1)) * 50;

    // MATH: Dynamic Orbital Intersection Logic
    const getPiratePos = (
        topSystems: number,
        bottomSystems: number,
        pirateSystems: number,
        topVictims: number,
        bottomVictims: number,
        baseX: number
    ) => {
        const isLeft = baseX === 0;
        const getVoidPos = () => ({ x: isLeft ? 400 - 60 : 0 + 60, y: 450 });

        const totalVictims = topVictims + bottomVictims;
        if (totalVictims === 0) return getVoidPos();

        const yTop = 250;
        const yBot = 650;
        const d = yBot - yTop;

        const rTop = getRadius(topSystems);
        const rBot = getRadius(bottomSystems);
        const rPirate = getRadius(pirateSystems);

        let intX: number;
        let intY: number;
        if (rTop + rBot < d) {
            intY = yTop + rTop + (d - rTop - rBot) / 2;
            intX = baseX;
        } else {
            intY =
                (Math.pow(rTop, 2) - Math.pow(rBot, 2) - Math.pow(yTop, 2) + Math.pow(yBot, 2)) /
                (2 * d);
            const xSq = Math.pow(rTop, 2) - Math.pow(intY - yTop, 2);
            const xOff = xSq > 0 ? Math.sqrt(xSq) : 0;
            intX = isLeft ? baseX + xOff : baseX - xOff;
        }

        const isTopMain = topVictims >= bottomVictims;
        const mainCy = isTopMain ? yTop : yBot;
        const mainR = isTopMain ? rTop : rBot;
        const minorVictims = isTopMain ? bottomVictims : topVictims;

        const rTopTouch = isTopMain ? rTop : rTop + rPirate;
        const rBotTouch = isTopMain ? rBot + rPirate : rBot;

        let touchX: number;
        let touchY: number;
        if (rTopTouch + rBotTouch < d) {
            touchY = mainCy;
            touchX = isLeft ? baseX + mainR : baseX - mainR;
        } else {
            touchY =
                (Math.pow(rTopTouch, 2) -
                    Math.pow(rBotTouch, 2) -
                    Math.pow(yTop, 2) +
                    Math.pow(yBot, 2)) /
                (2 * d);
            const xSqTouch = Math.pow(mainR, 2) - Math.pow(touchY - mainCy, 2);
            const xOffTouch = xSqTouch > 0 ? Math.sqrt(xSqTouch) : 0;
            touchX = isLeft ? baseX + xOffTouch : baseX - xOffTouch;
        }

        const targetAngle = Math.atan2(intY - mainCy, intX - baseX);
        const startAngle = Math.atan2(touchY - mainCy, touchX - baseX);
        const ratio = minorVictims / totalVictims;
        const progress = ratio / 0.5;

        let angleDiff = targetAngle - startAngle;
        while (angleDiff > Math.PI) angleDiff -= 2 * Math.PI;
        while (angleDiff < -Math.PI) angleDiff += 2 * Math.PI;

        const finalAngle = startAngle + angleDiff * progress;

        const actualCorruption = pirateSystems / 3;
        const clampedCorruption = Math.min(Math.max(actualCorruption, 1), 25);
        const pullProgress = (clampedCorruption - 1) / 24;
        const distanceMultiplier = 1.0 - pullProgress * 0.8;
        const currentRadiusDistance = mainR * distanceMultiplier;

        return {
            x: baseX + currentRadiusDistance * Math.cos(finalAngle),
            y: mainCy + currentRadiusDistance * Math.sin(finalAngle)
        };
    };

    let guristasPos = $derived(
        getPiratePos(
            mapData.gallente_systems,
            mapData.caldari_systems,
            mapData.guristas_corruption * 3,
            mapData.gallente_victims,
            mapData.caldari_victims,
            0
        )
    );

    let angelPos = $derived(
        getPiratePos(
            mapData.minmatar_systems,
            mapData.amarr_systems,
            mapData.angel_corruption * 3,
            mapData.minmatar_victims,
            mapData.amarr_victims,
            400
        )
    );
</script>

<section class="py-24 relative overflow-hidden bg-[#0A1118]">
    <svg class="absolute w-0 h-0">
        <defs>
            <filter id="weathered-ink" x="-20%" y="-20%" width="140%" height="140%">
                <feTurbulence type="fractalNoise" baseFrequency="0.02" numOctaves="3" result="noise" />
                <feDisplacementMap
                    in="SourceGraphic"
                    in2="noise"
                    scale="150"
                    xChannelSelector="R"
                    yChannelSelector="G"
                />
            </filter>
        </defs>
    </svg>

    <div class="max-w-7xl mx-auto px-6 relative z-10 mb-16 text-center">
        <h2
            class="text-4xl sm:text-6xl font-pirate text-[#e0cfa1] mb-4 tracking-tight drop-shadow-[0_4px_6px_rgba(0,0,0,0.8)]"
        >
            Live Warzone Control
        </h2>
        <p class="text-[#b39e72] max-w-2xl mx-auto text-lg font-serif">
            Circle size represents active systems controlled. Pirate insurgencies physically anchor
            to their primary victim and slide toward secondary targets based on corruption spread.
        </p>
    </div>

    <div class="w-full grid lg:grid-cols-2 relative z-10">
        <div class="w-full">
            <svg width="100%" height="1000" viewBox="0 -250 400 1400" class="overflow-visible">
                <circle
                    cx="0"
                    cy="250"
                    r={getRadius(mapData.gallente_systems)}
                    fill="#D6C598"
                    stroke="#1C120C"
                    stroke-width="8"
                    class="transition-all duration-1000 main-faction"
                />
                <circle
                    cx="0"
                    cy="650"
                    r={getRadius(mapData.caldari_systems)}
                    fill="#E6D5A8"
                    stroke="#1C120C"
                    stroke-width="8"
                    class="transition-all duration-1000 main-faction"
                />
                <circle
                    cx={guristasPos.x}
                    cy={guristasPos.y}
                    r={getRadius(mapData.guristas_corruption * 3)}
                    fill="#B59960"
                    stroke="#1C120C"
                    stroke-width="8"
                    class="transition-all duration-1000 main-faction"
                />

                <g transform="translate(0, 250)">
                    <a href="/eve/gallente" class="faction-link" aria-label="View Gallente Federation details">
                        <text
                            x="80"
                            y={-getRadius(mapData.gallente_systems) + 35}
                            text-anchor="middle"
                            fill="#00695C"
                            dominant-baseline="hanging"
                            class="map-text faction-name font-serif font-bold text-[48px] transition-all duration-1000"
                        >
                            Gallente
                        </text>
                        <text
                            x="80"
                            y={-getRadius(mapData.gallente_systems) + 95}
                            text-anchor="middle"
                            fill="#3E2723"
                            dominant-baseline="hanging"
                            class="map-text font-serif text-[28px] transition-all duration-1000"
                        >
                            {mapData.gallente_systems} Controlled
                        </text>
                    </a>
                </g>

                <g transform="translate(0, 650)">
                    <a href="/eve/caldari" class="faction-link" aria-label="View Caldari State details">
                        <text
                            x="80"
                            y={getRadius(mapData.caldari_systems) - 95}
                            text-anchor="middle"
                            fill="#1565C0"
                            dominant-baseline="bottom"
                            class="map-text faction-name font-serif font-bold text-[48px] transition-all duration-1000"
                        >
                            Caldari
                        </text>
                        <text
                            x="80"
                            y={getRadius(mapData.caldari_systems) - 45}
                            text-anchor="middle"
                            fill="#3E2723"
                            dominant-baseline="bottom"
                            class="map-text font-serif text-[28px] transition-all duration-1000"
                        >
                            {mapData.caldari_systems} Controlled
                        </text>
                    </a>
                </g>

                <g transform="translate({guristasPos.x}, {guristasPos.y})">
                    <a href="/eve/guristas" class="faction-link" aria-label="View Guristas Pirates details">
                        <text
                            x="0"
                            y="-20"
                            text-anchor="middle"
                            fill="#864F22"
                            dominant-baseline="bottom"
                            class="map-text faction-name font-serif font-bold text-[36px] transition-all duration-1000"
                        >
                            Guristas
                        </text>
                        <text
                            x="0"
                            y="10"
                            text-anchor="middle"
                            fill="#864F22"
                            dominant-baseline="top"
                            class="map-text font-serif text-[24px] transition-all duration-1000"
                        >
                            {mapData.guristas_corruption} Corrupted
                        </text>
                        <text
                            x="0"
                            y="45"
                            text-anchor="middle"
                            fill="#3E2723"
                            opacity="0.9"
                            dominant-baseline="top"
                            class="map-text font-serif font-bold text-[24px] transition-all duration-1000"
                        >
                            {getStolenDbl(500010)} DBL Stolen
                        </text>
                    </a>
                </g>
            </svg>
        </div>

        <div class="w-full">
            <svg width="100%" height="1000" viewBox="0 -250 400 1400" class="overflow-visible">
                <circle
                    cx="400"
                    cy="250"
                    r={getRadius(mapData.minmatar_systems)}
                    fill="#D6C598"
                    stroke="#1C120C"
                    stroke-width="8"
                    class="transition-all duration-1000 main-faction"
                />
                <circle
                    cx="400"
                    cy="650"
                    r={getRadius(mapData.amarr_systems)}
                    fill="#E6D5A8"
                    stroke="#1C120C"
                    stroke-width="8"
                    class="transition-all duration-1000 main-faction"
                />
                <circle
                    cx={angelPos.x}
                    cy={angelPos.y}
                    r={getRadius(mapData.angel_corruption * 3)}
                    fill="#B59960"
                    stroke="#1C120C"
                    stroke-width="8"
                    class="transition-all duration-1000 main-faction"
                />

                <g transform="translate(400, 250)">
                    <a href="/eve/minmatar" class="faction-link" aria-label="View Minmatar Republic details">
                        <text
                            x="-80"
                            y={-getRadius(mapData.minmatar_systems) + 35}
                            text-anchor="middle"
                            fill="#C62828"
                            dominant-baseline="hanging"
                            class="map-text faction-name font-serif font-bold text-[48px] transition-all duration-1000"
                        >
                            Minmatar
                        </text>
                        <text
                            x="-80"
                            y={-getRadius(mapData.minmatar_systems) + 95}
                            text-anchor="middle"
                            fill="#3E2723"
                            dominant-baseline="hanging"
                            class="map-text font-serif text-[28px] transition-all duration-1000"
                        >
                            {mapData.minmatar_systems} Controlled
                        </text>
                    </a>
                </g>

                <g transform="translate(400, 650)">
                    <a href="/eve/amarr" class="faction-link" aria-label="View Amarr Empire details">
                        <text
                            x="-80"
                            y={getRadius(mapData.amarr_systems) - 95}
                            text-anchor="middle"
                            fill="#EF6C00"
                            dominant-baseline="bottom"
                            class="map-text faction-name font-serif font-bold text-[48px] transition-all duration-1000"
                        >
                            Amarr
                        </text>
                        <text
                            x="-80"
                            y={getRadius(mapData.amarr_systems) - 45}
                            text-anchor="middle"
                            fill="#3E2723"
                            dominant-baseline="bottom"
                            class="map-text font-serif text-[28px] transition-all duration-1000"
                        >
                            {mapData.amarr_systems} Controlled
                        </text>
                    </a>
                </g>

                <g transform="translate({angelPos.x}, {angelPos.y})">
                    <a href="/eve/angel" class="faction-link" aria-label="View Angel Cartel details">
                        <text
                            x="0"
                            y="-20"
                            text-anchor="middle"
                            fill="#616161"
                            dominant-baseline="bottom"
                            class="map-text faction-name font-serif font-bold text-[36px] transition-all duration-1000"
                        >
                            Angel Cartel
                        </text>
                        <text
                            x="0"
                            y="10"
                            text-anchor="middle"
                            fill="#3E2723"
                            dominant-baseline="top"
                            class="map-text font-serif text-[24px] transition-all duration-1000"
                        >
                            {mapData.angel_corruption} Corrupted
                        </text>
                        <text
                            x="0"
                            y="45"
                            text-anchor="middle"
                            fill="#3E2723"
                            opacity="0.9"
                            dominant-baseline="top"
                            class="map-text font-serif font-bold text-[24px] transition-all duration-1000"
                        >
                            {getStolenDbl(500011)} DBL Stolen
                        </text>
                    </a>
                </g>
            </svg>
        </div>
    </div>
</section>

<style>
    :global(html) {
        scroll-behavior: smooth;
    }
    .main-faction {
        filter: url(#weathered-ink);
    }
    .map-text {
        paint-order: stroke fill;
        stroke: #fcf4e0;
        stroke-width: 12px;
        stroke-linejoin: round;
        font-family: serif;
    }
    .faction-link {
        cursor: pointer;
    }
    .faction-link:focus-visible {
        outline: none;
    }
    .faction-link:hover .faction-name,
    .faction-link:focus-visible .faction-name {
        stroke: #ffffff;
        filter: brightness(1.2) drop-shadow(0 0 10px rgba(252, 244, 224, 0.9));
    }
</style>