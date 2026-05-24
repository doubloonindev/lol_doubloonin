<script lang="ts">
    let scrollY = $state(0);
    let panX = $derived(scrollY * 0.3);
</script>

<svelte:window bind:scrollY />

<div class="horizon-container">
    <svg
        class="island-silhouette"
        viewBox="0 0 3000 400"
        preserveAspectRatio="none"
        style="transform: translateX({panX}px);"
    >
        <rect x="-1000" y="320" width="5000" height="80" fill="#0f172a" />

        <path d="M 100 320 Q 500 50 900 320 Z" fill="#020617" />

        <g stroke="#020617" stroke-linecap="round">
            <path
                d="M 500 320 Q 480 180 520 120"
                fill="none"
                stroke-width="8"
            />
            <path
                d="M 520 120 Q 450 100 440 160"
                fill="none"
                stroke-width="6"
            />
            <path d="M 520 120 Q 480 50 540 80" fill="none" stroke-width="6" />
            <path
                d="M 520 120 Q 570 100 600 150"
                fill="none"
                stroke-width="6"
            />
            <path d="M 520 120 Q 560 60 620 90" fill="none" stroke-width="6" />
        </g>

        <path d="M 1100 320 Q 1500 150 1900 320 Z" fill="#020617" />

        <path
            d="M 2000 320 L 2250 100 L 2400 200 L 2550 150 L 2800 320 Z"
            fill="#020617"
        />

        <g stroke="#020617" stroke-linecap="round">
            <path
                d="M 2600 320 Q 2620 250 2580 200"
                fill="none"
                stroke-width="5"
            />
            <path
                d="M 2580 200 Q 2540 180 2530 220"
                fill="none"
                stroke-width="3"
            />
            <path
                d="M 2580 200 Q 2560 150 2600 160"
                fill="none"
                stroke-width="3"
            />
            <path
                d="M 2580 200 Q 2620 180 2640 220"
                fill="none"
                stroke-width="3"
            />
        </g>
    </svg>
</div>

<style>
    .horizon-container {
        position: fixed;
        top: 0;
        left: 0;
        width: 100vw;
        /* Increase height to give the islands more room to stretch up */
        height: 50vh;
        z-index: 0;
        overflow: hidden;
        pointer-events: none;
        opacity: 0.8;
    }

    .island-silhouette {
        width: 200vw; /* Made even wider for a longer scrolling runway */
        height: 100%;
        margin-left: -50vw; /* Center the wider SVG */
        will-change: transform;
    }
</style>
