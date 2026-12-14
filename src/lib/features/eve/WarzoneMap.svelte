<script lang="ts">
    interface SystemNode {
        system_id: number;
        owner_faction_id: number | null;
        occupier_faction_id: number | null;
        corruption_state: number | null;
        suppression_state: number | null;
    }

   interface CampaignEscrow {
        campaign_id: number;
        pirate_faction_id: number;
        status: string;
        accumulated_dbln: number;
        victim_breakdown: unknown;
        started_at?: string | null;
        created_at?: string | null;
    }

    interface FactionPayout {
        faction_id: number | null;
        daily_payout: number | null;
    }

    let {
        systems = [],
        escrows = [],
        payouts = []
    }: {
        systems: SystemNode[];
        escrows?: CampaignEscrow[];
        payouts?: FactionPayout[];
    } = $props();

    const FACTIONS = {
        CALDARI: 500001,
        MINMATAR: 500002,
        AMARR: 500003,
        GALLENTE: 500004,
        GURISTAS: 500010,
        ANGEL: 500011
    };

    // --- Layout & Positioning Controls ---
    const HALF_VIEW_WIDTH = 800;
    const Y_MID = 500;
    const EMPIRE_INSET_X = 200;    // Distance inward from screen edge (0 = 50% half-circle, 160 = ~70-75% visible)
    const EMPIRE_BASE_SCALE = 460; // Overall empire radius scale
    const OVERLAP_FACTOR = 0.84;   // Vertical distance multiplier between top & bottom empires
    const FORECAST_X = 560;        // Distance from outer edge for a Forecast pirate circle (closer to 800 = closer to center)

    const leftBaseX = EMPIRE_INSET_X;
    const rightBaseX = HALF_VIEW_WIDTH - EMPIRE_INSET_X;

    const isPirate = (id: number | null) =>
        id === FACTIONS.GURISTAS || id === FACTIONS.ANGEL;

    // Active empire holding the system before stage-5 pirate takeover
    const getActiveEmpire = (ownerId: number | null, occupierId: number | null) =>
        occupierId && occupierId !== 0 && !isPirate(occupierId) ? occupierId : ownerId;

       const FORECAST_HOURS = 16; // Swap to 24 if Campaign #184 flips at 7:30 PM HKT tomorrow
    let now = $state(Date.now());

    $effect(() => {
        const interval = setInterval(() => {
            now = Date.now();
        }, 30_000);
        return () => clearInterval(interval);
    });

    function formatForecastRemaining(
        startedAt: string | null | undefined,
        currentNow = Date.now()
    ): string {
        if (!startedAt) return 'Forecast';
        const endMs = new Date(startedAt).getTime() + FORECAST_HOURS * 60 * 60 * 1000;
        const diffMs = Math.max(endMs - currentNow, 0);
        if (diffMs === 0) return 'Forecast • Imminent';

        const totalMins = Math.floor(diffMs / 60_000);
        const hrs = Math.floor(totalMins / 60);
        const mins = totalMins % 60;
        return `Forecast • ${hrs}h ${mins}m`;
    }

    function getLatestCampaign(pirateId: number): CampaignEscrow | null {
        const matching = escrows
            .filter((e) => Number(e.pirate_faction_id) === pirateId)
            .sort((a, b) => {
                const aTime = a.created_at ? new Date(a.created_at).getTime() : 0;
                const bTime = b.created_at ? new Date(b.created_at).getTime() : 0;
                return bTime - aTime || Number(b.campaign_id) - Number(a.campaign_id);
            });

        return matching[0] ?? null;
    }

    function parseBreakdown(raw: unknown): Record<string, number> {
        return raw && typeof raw === 'object' && !Array.isArray(raw)
            ? (raw as Record<string, number>)
            : {};
    }

    let payoutByFaction = $derived.by(() => {
        const map = new Map<number, number>();
        for (const p of payouts) {
            if (p.faction_id !== null && p.faction_id !== undefined) {
                map.set(Number(p.faction_id), Number(p.daily_payout ?? 0));
            }
        }
        return map;
    });

    let gallenteDailyPayout = $derived(payoutByFaction.get(FACTIONS.GALLENTE) ?? 0);
    let caldariDailyPayout = $derived(payoutByFaction.get(FACTIONS.CALDARI) ?? 0);
    let minmatarDailyPayout = $derived(payoutByFaction.get(FACTIONS.MINMATAR) ?? 0);
    let amarrDailyPayout = $derived(payoutByFaction.get(FACTIONS.AMARR) ?? 0);

    let mapData = $derived.by(() => {
        const data = {
            gallente_systems: 0,
            caldari_systems: 0,
            amarr_systems: 0,
            minmatar_systems: 0,
            guristas_corruption: 0,
            guristas_stolen: 0,
            guristas_status: 'NONE',
            guristas_started_at: null as string | null,
            angel_corruption: 0,
            angel_stolen: 0,
            angel_status: 'NONE',
            angel_started_at: null as string | null,
            gallente_victims: 0,
            caldari_victims: 0,
            amarr_victims: 0,
            minmatar_victims: 0
        };

        // 1. FW Empire Control from warzone_systems
        systems.forEach((sys) => {
            const activeEmpire = getActiveEmpire(sys.owner_faction_id, sys.occupier_faction_id);

            if (activeEmpire === FACTIONS.GALLENTE) data.gallente_systems++;
            if (activeEmpire === FACTIONS.CALDARI) data.caldari_systems++;
            if (activeEmpire === FACTIONS.AMARR) data.amarr_systems++;
            if (activeEmpire === FACTIONS.MINMATAR) data.minmatar_systems++;
        });

        // 2. Latest campaign per pirate faction: display ACTIVE or PIRATE_VICTORY
        //    until a newer FORECAST campaign replaces it
        // 2. Latest campaign per pirate faction: display ACTIVE or PIRATE_VICTORY
        //    until a newer FORECAST campaign replaces it
        const latestGuristas = getLatestCampaign(FACTIONS.GURISTAS);
        if (latestGuristas) {
            data.guristas_status = latestGuristas.status;
            data.guristas_started_at =
                latestGuristas.started_at ?? latestGuristas.created_at ?? null;
            if (latestGuristas.status === 'ACTIVE' || latestGuristas.status === 'PIRATE_VICTORY') {
                const breakdown = parseBreakdown(latestGuristas.victim_breakdown);
                data.guristas_corruption = Object.values(breakdown).reduce(
                    (sum, count) => sum + Number(count || 0),
                    0
                );
                data.gallente_victims = Number(breakdown[String(FACTIONS.GALLENTE)] ?? 0);
                data.caldari_victims = Number(breakdown[String(FACTIONS.CALDARI)] ?? 0);
                data.guristas_stolen = Number(latestGuristas.accumulated_dbln ?? 0);
            }
        }

        const latestAngel = getLatestCampaign(FACTIONS.ANGEL);
        if (latestAngel) {
            data.angel_status = latestAngel.status;
            data.angel_started_at =
                latestAngel.started_at ?? latestAngel.created_at ?? null;
            if (latestAngel.status === 'ACTIVE' || latestAngel.status === 'PIRATE_VICTORY') {
                const breakdown = parseBreakdown(latestAngel.victim_breakdown);
                data.angel_corruption = Object.values(breakdown).reduce(
                    (sum, count) => sum + Number(count || 0),
                    0
                );
                data.amarr_victims = Number(breakdown[String(FACTIONS.AMARR)] ?? 0);
                data.minmatar_victims = Number(breakdown[String(FACTIONS.MINMATAR)] ?? 0);
                data.angel_stolen = Number(latestAngel.accumulated_dbln ?? 0);
            }
        }

        return data;
    });

    const formatPrice = (rawPrice: unknown) => {
        const safeNumber = Number(rawPrice);
        return new Intl.NumberFormat('en-US', {
            minimumFractionDigits: 0,
            maximumFractionDigits: 0
        }).format(isNaN(safeNumber) ? 0 : safeNumber);
    };

    const formatDailyPayout = (val: number) => {
        const normalized = Math.abs(val) < 0.005 ? 0 : val;
        const sign = normalized > 0 ? '+' : normalized < 0 ? '-' : '';
        const formatted = new Intl.NumberFormat('en-US', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        }).format(Math.abs(normalized));
        return `${sign}${formatted} doubs / day`;
    };

    // Warzone percentage shares so circle areas accurately reflect territorial control
    let leftTotal = $derived(Math.max(mapData.gallente_systems + mapData.caldari_systems, 1));
    let rightTotal = $derived(Math.max(mapData.minmatar_systems + mapData.amarr_systems, 1));

    let gallenteShare = $derived(mapData.gallente_systems / leftTotal);
    let caldariShare = $derived(mapData.caldari_systems / leftTotal);
    let minmatarShare = $derived(mapData.minmatar_systems / rightTotal);
    let amarrShare = $derived(mapData.amarr_systems / rightTotal);

    const getShareRadius = (share: number) =>
        Math.sqrt(Math.max(share, 0.04)) * EMPIRE_BASE_SCALE;

    let rGallente = $derived(getShareRadius(gallenteShare));
    let rCaldari = $derived(getShareRadius(caldariShare));
    let rMinmatar = $derived(getShareRadius(minmatarShare));
    let rAmarr = $derived(getShareRadius(amarrShare));

    // Position opposing empires with a gentle frontline overlap so neither hides the other
    let leftDistance = $derived((rGallente + rCaldari) * OVERLAP_FACTOR);
    let yGallente = $derived(Y_MID - leftDistance / 2);
    let yCaldari = $derived(Y_MID + leftDistance / 2);

    let rightDistance = $derived((rMinmatar + rAmarr) * OVERLAP_FACTOR);
    let yMinmatar = $derived(Y_MID - rightDistance / 2);
    let yAmarr = $derived(Y_MID + rightDistance / 2);

    // Pirate stronghold radius (74 in Forecast -> 178 at 12/12 victory)
    const getPirateRadius = (corruptedCount: number) =>
        corruptedCount <= 0 ? 74 : 80 + Math.sqrt(Math.min(corruptedCount, 12)) * 28;

    // MATH: Dynamic Orbital Intersection Logic (supports inset empire centers)
    const getPiratePos = (
        rTop: number,
        rBot: number,
        yTop: number,
        yBot: number,
        corruptedCount: number,
        topVictims: number,
        bottomVictims: number,
        baseX: number,
        isLeft: boolean
    ) => {
        const getVoidPos = () => ({
            x: isLeft ? FORECAST_X : HALF_VIEW_WIDTH - FORECAST_X,
            y: (yTop + yBot) / 2
        });

        const totalVictims = topVictims + bottomVictims;
        if (totalVictims === 0) return getVoidPos();

        const d = yBot - yTop;
        const rPirate = getPirateRadius(corruptedCount);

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

        // Gentle inward pull (1.0 -> 0.68 at 12 corruption) so the pirate stronghold nestles on the border
        const clampedCorruption = Math.min(Math.max(corruptedCount, 1), 12);
        const pullProgress = (clampedCorruption - 1) / 11;
        const distanceMultiplier = 1.0 - pullProgress * 0.32;
        const currentRadiusDistance = mainR * distanceMultiplier;

        return {
            x: baseX + currentRadiusDistance * Math.cos(finalAngle),
            y: mainCy + currentRadiusDistance * Math.sin(finalAngle)
        };
    };

    let guristasPos = $derived(
        getPiratePos(
            rGallente,
            rCaldari,
            yGallente,
            yCaldari,
            mapData.guristas_corruption,
            mapData.gallente_victims,
            mapData.caldari_victims,
            leftBaseX,
            true
        )
    );

    let angelPos = $derived(
        getPiratePos(
            rMinmatar,
            rAmarr,
            yMinmatar,
            yAmarr,
            mapData.angel_corruption,
            mapData.minmatar_victims,
            mapData.amarr_victims,
            rightBaseX,
            false
        )
    );

    // Keep pirate text centered inside the visible portion of its circle
    let guristasLabelX = $derived(Math.max(150 - guristasPos.x, 0));
    let angelLabelX = $derived(Math.min(HALF_VIEW_WIDTH - 150 - angelPos.x, 0));
</script>

<svelte:head>
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin="anonymous" />
    <link
        href="https://fonts.googleapis.com/css2?family=IM+Fell+English&family=Pirata+One&display=swap"
        rel="stylesheet"
    />
</svelte:head>

<section class="warzone-bleed py-12 relative bg-[#0A1118]">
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

            <!-- Gallente Federation: Emerald Teal -->
            <radialGradient id="territory-gallente" cx="40%" cy="50%" r="65%">
                <stop offset="0%" stop-color="#297A6D" />
                <stop offset="70%" stop-color="#1E5E53" />
                <stop offset="100%" stop-color="#14423A" />
            </radialGradient>

            <!-- Caldari State: Steel Blue -->
            <radialGradient id="territory-caldari" cx="40%" cy="50%" r="65%">
                <stop offset="0%" stop-color="#2A629C" />
                <stop offset="70%" stop-color="#1D4773" />
                <stop offset="100%" stop-color="#133152" />
            </radialGradient>

            <!-- Minmatar Republic: Tribal Crimson -->
            <radialGradient id="territory-minmatar" cx="60%" cy="50%" r="65%">
                <stop offset="0%" stop-color="#99322C" />
                <stop offset="70%" stop-color="#75231E" />
                <stop offset="100%" stop-color="#521613" />
            </radialGradient>

            <!-- Amarr Empire: Imperial Gold -->
            <radialGradient id="territory-amarr" cx="60%" cy="50%" r="65%">
                <stop offset="0%" stop-color="#BD862A" />
                <stop offset="70%" stop-color="#94661C" />
                <stop offset="100%" stop-color="#6B4811" />
            </radialGradient>

            <!-- Guristas Pirates: Outlaw Bronze / Amber -->
            <radialGradient id="territory-guristas" cx="50%" cy="50%" r="65%">
                <stop offset="0%" stop-color="#785E33" />
                <stop offset="75%" stop-color="#594524" />
                <stop offset="100%" stop-color="#3D2F17" />
            </radialGradient>

            <!-- Angel Cartel: Gunmetal Slate -->
            <radialGradient id="territory-angel" cx="50%" cy="50%" r="65%">
                <stop offset="0%" stop-color="#566070" />
                <stop offset="75%" stop-color="#3D4452" />
                <stop offset="100%" stop-color="#282D36" />
            </radialGradient>
        </defs>
    </svg>

    <div class="max-w-7xl mx-auto px-6 relative z-10 mb-8 text-center">
        <h2
            class="pirate-heading text-4xl sm:text-6xl text-[#e0cfa1] mb-4 tracking-wide drop-shadow-[0_4px_6px_rgba(0,0,0,0.8)]"
        >
            Live Warzone Control
        </h2>
        <p class="text-[#b39e72] max-w-2xl mx-auto text-lg font-serif">
            Territory size reflects warzone control share, displaying live daily Doubloon yield
            per share. Pirate insurgencies anchor to their primary victim and slide toward
            secondary targets.
        </p>
    </div>

    <div class="warzone-split">
        <!-- LEFT EDGE: Gallente / Caldari / Guristas -->
        <div class="warzone-half">
            <svg
                viewBox="0 -140 800 1280"
                preserveAspectRatio="xMinYMid meet"
                class="warzone-svg overflow-visible"
            >
                <!-- LAYER 1: Territory Circles -->
                <a href="/eve/gallente" class="faction-link" aria-label="View Gallente Federation details">
                    <circle
                        cx={leftBaseX}
                        cy={yGallente}
                        r={rGallente}
                        fill="url(#territory-gallente)"
                        stroke="#0B2420"
                        stroke-width="8"
                        class="transition-all duration-1000 main-faction"
                    />
                </a>

                <a href="/eve/caldari" class="faction-link" aria-label="View Caldari State details">
                    <circle
                        cx={leftBaseX}
                        cy={yCaldari}
                        r={rCaldari}
                        fill="url(#territory-caldari)"
                        stroke="#0A1B2E"
                        stroke-width="8"
                        class="transition-all duration-1000 main-faction"
                    />
                </a>

                <a href="/eve/guristas" class="faction-link" aria-label="View Guristas Pirates details">
                    <circle
                        cx={guristasPos.x}
                        cy={guristasPos.y}
                        r={getPirateRadius(mapData.guristas_corruption)}
                        fill="url(#territory-guristas)"
                        stroke="#1A1308"
                        stroke-width="8"
                        class="transition-all duration-1000 main-faction"
                    />
                </a>

                <!-- LAYER 2: Labels rendered above all territories -->
                <a href="/eve/gallente" class="faction-link" aria-label="View Gallente Federation details">
                    <g transform="translate({leftBaseX}, {yGallente})">
                        <text
                            x={rGallente * 0.14}
                            y={-rGallente * 0.16}
                            text-anchor="middle"
                            fill="#6EE7B7"
                            dominant-baseline="auto"
                            class="map-text faction-name transition-all duration-1000"
                        >
                            Gallente
                        </text>
                        <text
                            x={rGallente * 0.14}
                            y={-rGallente * 0.16 + 48}
                            text-anchor="middle"
                            fill={gallenteDailyPayout < 0 ? '#FCA5A5' : '#FAF3E0'}
                            dominant-baseline="auto"
                            class="map-text faction-sub transition-all duration-1000"
                        >
                            {formatDailyPayout(gallenteDailyPayout)}
                        </text>
                    </g>
                </a>

                <a href="/eve/caldari" class="faction-link" aria-label="View Caldari State details">
                    <g transform="translate({leftBaseX}, {yCaldari})">
                        <text
                            x={rCaldari * 0.16}
                            y={rCaldari * 0.18}
                            text-anchor="middle"
                            fill="#7DD3FC"
                            dominant-baseline="auto"
                            class="map-text faction-name transition-all duration-1000"
                        >
                            Caldari
                        </text>
                        <text
                            x={rCaldari * 0.16}
                            y={rCaldari * 0.18 + 48}
                            text-anchor="middle"
                            fill={caldariDailyPayout < 0 ? '#FCA5A5' : '#FAF3E0'}
                            dominant-baseline="auto"
                            class="map-text faction-sub transition-all duration-1000"
                        >
                            {formatDailyPayout(caldariDailyPayout)}
                        </text>
                    </g>
                </a>

                <a href="/eve/guristas" class="faction-link" aria-label="View Guristas Pirates details">
                    <g transform="translate({guristasPos.x}, {guristasPos.y})">
                        <text
                            x={guristasLabelX}
                            y="-20"
                            text-anchor="middle"
                            fill="#FCD34D"
                            dominant-baseline="bottom"
                            class="map-text pirate-name transition-all duration-1000"
                        >
                            Guristas
                        </text>
                        <!-- Guristas status line -->
                        <text
                            x={guristasLabelX}
                            y="14"
                            text-anchor="middle"
                            fill="#FDE68A"
                            dominant-baseline="top"
                            class="map-text pirate-sub transition-all duration-1000"
                        >
                            {mapData.guristas_status === 'PIRATE_VICTORY'
                                ? `Victory • ${mapData.guristas_corruption} Corrupted`
                                : mapData.guristas_status === 'FORECAST'
                                  ? formatForecastRemaining(mapData.guristas_started_at, now)
                                  : `${mapData.guristas_corruption} Corrupted`}
                        </text>
                        <text
                            x={guristasLabelX}
                            y="50"
                            text-anchor="middle"
                            fill="#FAF3E0"
                            dominant-baseline="top"
                            class="map-text pirate-amount transition-all duration-1000"
                        >
                            {formatPrice(mapData.guristas_stolen)} doubs {mapData.guristas_status === 'PIRATE_VICTORY' ? 'won' : 'stolen'}
                        </text>
                    </g>
                </a>
            </svg>
        </div>

        <!-- RIGHT EDGE: Minmatar / Amarr / Angel Cartel -->
        <div class="warzone-half">
            <svg
                viewBox="0 -140 800 1280"
                preserveAspectRatio="xMaxYMid meet"
                class="warzone-svg overflow-visible"
            >
                <!-- LAYER 1: Territory Circles -->
                <a href="/eve/minmatar" class="faction-link" aria-label="View Minmatar Republic details">
                    <circle
                        cx={rightBaseX}
                        cy={yMinmatar}
                        r={rMinmatar}
                        fill="url(#territory-minmatar)"
                        stroke="#290A09"
                        stroke-width="8"
                        class="transition-all duration-1000 main-faction"
                    />
                </a>

                <a href="/eve/amarr" class="faction-link" aria-label="View Amarr Empire details">
                    <circle
                        cx={rightBaseX}
                        cy={yAmarr}
                        r={rAmarr}
                        fill="url(#territory-amarr)"
                        stroke="#291A05"
                        stroke-width="8"
                        class="transition-all duration-1000 main-faction"
                    />
                </a>

                <a href="/eve/angel" class="faction-link" aria-label="View Angel Cartel details">
                    <circle
                        cx={angelPos.x}
                        cy={angelPos.y}
                        r={getPirateRadius(mapData.angel_corruption)}
                        fill="url(#territory-angel)"
                        stroke="#11141A"
                        stroke-width="8"
                        class="transition-all duration-1000 main-faction"
                    />
                </a>

                <!-- LAYER 2: Labels rendered above all territories -->
                <a href="/eve/minmatar" class="faction-link" aria-label="View Minmatar Republic details">
                    <g transform="translate({rightBaseX}, {yMinmatar})">
                        <text
                            x={-rMinmatar * 0.14}
                            y={-rMinmatar * 0.16}
                            text-anchor="middle"
                            fill="#FCA5A5"
                            dominant-baseline="auto"
                            class="map-text faction-name transition-all duration-1000"
                        >
                            Minmatar
                        </text>
                        <text
                            x={-rMinmatar * 0.14}
                            y={-rMinmatar * 0.16 + 48}
                            text-anchor="middle"
                            fill={minmatarDailyPayout < 0 ? '#FCA5A5' : '#FAF3E0'}
                            dominant-baseline="auto"
                            class="map-text faction-sub transition-all duration-1000"
                        >
                            {formatDailyPayout(minmatarDailyPayout)}
                        </text>
                    </g>
                </a>

                <a href="/eve/amarr" class="faction-link" aria-label="View Amarr Empire details">
                    <g transform="translate({rightBaseX}, {yAmarr})">
                        <text
                            x={-rAmarr * 0.16}
                            y={rAmarr * 0.18}
                            text-anchor="middle"
                            fill="#FDE68A"
                            dominant-baseline="auto"
                            class="map-text faction-name transition-all duration-1000"
                        >
                            Amarr
                        </text>
                        <text
                            x={-rAmarr * 0.16}
                            y={rAmarr * 0.18 + 48}
                            text-anchor="middle"
                            fill={amarrDailyPayout < 0 ? '#FCA5A5' : '#FAF3E0'}
                            dominant-baseline="auto"
                            class="map-text faction-sub transition-all duration-1000"
                        >
                            {formatDailyPayout(amarrDailyPayout)}
                        </text>
                    </g>
                </a>

                <a href="/eve/angel" class="faction-link" aria-label="View Angel Cartel details">
                    <g transform="translate({angelPos.x}, {angelPos.y})">
                        <text
                            x={angelLabelX}
                            y="-20"
                            text-anchor="middle"
                            fill="#FDBA74"
                            dominant-baseline="bottom"
                            class="map-text pirate-name transition-all duration-1000"
                        >
                            Angel Cartel
                        </text>
                        <!-- Angel Cartel status line -->
                        <text
                            x={angelLabelX}
                            y="14"
                            text-anchor="middle"
                            fill="#FED7AA"
                            dominant-baseline="top"
                            class="map-text pirate-sub transition-all duration-1000"
                        >
                            {mapData.angel_status === 'PIRATE_VICTORY'
                                ? `Victory • ${mapData.angel_corruption} Corrupted`
                                : mapData.angel_status === 'FORECAST'
                                  ? formatForecastRemaining(mapData.angel_started_at, now)
                                  : `${mapData.angel_corruption} Corrupted`}
                        </text>
                        <text
                            x={angelLabelX}
                            y="50"
                            text-anchor="middle"
                            fill="#FAF3E0"
                            dominant-baseline="top"
                            class="map-text pirate-amount transition-all duration-1000"
                        >
                            {formatPrice(mapData.angel_stolen)} doubs {mapData.angel_status === 'PIRATE_VICTORY' ? 'won' : 'stolen'}
                        </text>
                    </g>
                </a>
            </svg>
        </div>
    </div>
</section>

<style>
    :global(html) {
        scroll-behavior: smooth;
    }

    .pirate-heading {
        font-family: "Pirata One", Georgia, serif;
    }

    .warzone-bleed {
        width: 100vw;
        margin-left: calc(50% - 50vw);
        margin-right: calc(50% - 50vw);
        overflow-x: clip;
    }

    .warzone-split {
        display: grid;
        grid-template-columns: 1fr 1fr;
        width: 100%;
        position: relative;
        z-index: 10;
    }

    .warzone-half {
        width: 100%;
        min-width: 0;
    }

    .warzone-svg {
        display: block;
        width: 100%;
        height: clamp(680px, 72vw, 1020px);
    }

    .main-faction {
        filter: url(#weathered-ink);
    }

    .map-text {
        paint-order: stroke fill;
        stroke: #120D09;
        stroke-width: 10px;
        stroke-linejoin: round;
        font-family: "Pirata One", Georgia, serif;
        letter-spacing: 0.03em;
    }

    .faction-name {
        font-size: 68px;
    }

    .faction-sub {
        font-family: "IM Fell English", Georgia, serif;
        font-size: 31px;
        stroke-width: 8px;
        letter-spacing: 0.01em;
    }

    .pirate-name {
        font-size: 50px;
    }

    .pirate-sub {
        font-family: "IM Fell English", Georgia, serif;
        font-size: 27px;
        stroke-width: 8px;
        letter-spacing: 0.01em;
    }

    .pirate-amount {
        font-family: "IM Fell English", Georgia, serif;
        font-size: 27px;
        stroke-width: 8px;
        letter-spacing: 0.01em;
    }

    .faction-link {
        cursor: pointer;
    }

    .faction-link:focus-visible {
        outline: none;
    }

    .faction-link:hover .main-faction,
    .faction-link:focus-visible .main-faction {
        filter: url(#weathered-ink) brightness(1.16);
    }

    .faction-link:hover .faction-name,
    .faction-link:hover .pirate-name,
    .faction-link:focus-visible .faction-name,
    .faction-link:focus-visible .pirate-name {
        filter: brightness(1.15) drop-shadow(0 0 12px rgba(255, 255, 255, 0.4));
    }
</style>