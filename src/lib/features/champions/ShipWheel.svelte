<script lang="ts">
    // Bind to the window's vertical scroll position
    let scrollY = $state(0);

    // Calculate the rotation angle.
    // Multiply by a smaller number (like 0.2) so it doesn't spin too frantically.
    // Negative makes scrolling down turn the wheel right (starboard).
    let rotation = $derived(scrollY * -0.2);
</script>

<svelte:window bind:scrollY />

<div class="helm-container">
    <svg
        class="ship-wheel"
        viewBox="0 0 200 200"
        style="transform: rotate({rotation}deg);"
    >
        {#each Array(8) as _, i}
            <g transform="rotate({i * 45} 100 100)">
                <rect
                    x="96"
                    y="5"
                    width="8"
                    height="25"
                    fill="#4a3018"
                    rx="4"
                />
                <circle cx="100" cy="10" r="6" fill="#b8860b" />
            </g>
        {/each}

        <circle
            cx="100"
            cy="100"
            r="70"
            fill="none"
            stroke="#8b5a2b"
            stroke-width="16"
        />
        <circle
            cx="100"
            cy="100"
            r="62"
            fill="none"
            stroke="#3e2723"
            stroke-width="2"
        />
        <circle
            cx="100"
            cy="100"
            r="78"
            fill="none"
            stroke="#3e2723"
            stroke-width="2"
        />

        <circle
            cx="100"
            cy="100"
            r="40"
            fill="none"
            stroke="#8b5a2b"
            stroke-width="10"
        />
        <circle
            cx="100"
            cy="100"
            r="35"
            fill="none"
            stroke="#3e2723"
            stroke-width="1"
        />
        <circle
            cx="100"
            cy="100"
            r="45"
            fill="none"
            stroke="#3e2723"
            stroke-width="1"
        />

        {#each Array(8) as _, i}
            <g transform="rotate({i * 45} 100 100)">
                <rect x="96" y="45" width="8" height="25" fill="#5c3a21" />
                <rect
                    x="100"
                    y="45"
                    width="4"
                    height="25"
                    fill="#3e2723"
                    opacity="0.5"
                />
            </g>
        {/each}

        <circle cx="100" cy="100" r="18" fill="#b8860b" />
        <circle cx="100" cy="100" r="14" fill="#daa520" />
        <circle cx="100" cy="100" r="6" fill="#3e2723" opacity="0.8" />
    </svg>
</div>

<style>
    .helm-container {
        position: fixed;
        /* Pull it down so the bottom half is hidden, placing you "behind" the wheel */
        bottom: -150px;
        left: 50%;
        /* Center it horizontally */
        transform: translateX(-50%);
        z-index: 100; /* Keeps it on top of the scrolling cards */
        pointer-events: none; /* Ensures you can still click things behind it if necessary */
    }

    .ship-wheel {
        width: 350px;
        height: 350px;
        /* Adding a subtle drop shadow to ground it */
        filter: drop-shadow(0px -10px 20px rgba(0, 0, 0, 0.5));
        /* Will-change optimizes rendering during fast scrolling */
        will-change: transform;
    }

    /* Responsive sizing for mobile */
    @media (max-width: 768px) {
        .ship-wheel {
            width: 250px;
            height: 250px;
        }
        .helm-container {
            bottom: -100px;
        }
    }
</style>
