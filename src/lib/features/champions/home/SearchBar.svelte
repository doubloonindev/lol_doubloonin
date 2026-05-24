<script lang="ts">
    let {
        value = $bindable(),
    }: {
        value: string;
    } = $props();
</script>

<input type="text" placeholder="Search..." bind:value class="search-bar" />

<style>
    .search-bar {
        width: 100%;
        padding: 15px 20px;
        font-size: 1.2rem;
        color: white;
        outline: none;
        box-sizing: border-box;
        text-align: center;

        background: transparent;
        border: none;
        border-bottom: 2px solid rgba(184, 134, 11, 0.4);
        transition: all 0.3s ease;
    }

    .search-bar:focus {
        border-bottom-color: rgba(218, 165, 32, 1);
        box-shadow: 0 15px 20px -15px rgba(218, 165, 32, 0.4);
    }

    .search-bar::placeholder {
        color: rgba(255, 255, 255, 0.4);
        text-transform: uppercase;
        letter-spacing: 3px;
        font-size: 1rem;
    }

    /* ✨ NEW: Mobile-specific styles */
    @media (max-width: 768px) {
        .search-bar {
            /* Add a dark, semi-transparent background */
            background: rgba(31, 41, 55, 0.85);

            /* Optional: Creates a frosted glass effect */
            backdrop-filter: blur(8px);

            /* Round the corners to make it a contained pill/box */
            border-radius: 12px;

            /* Swap the bottom border for a full, subtle border */
            border: 1px solid rgba(184, 134, 11, 0.3);

            /* Add a small drop shadow to lift it off the background */
            box-shadow: 0 4px 15px rgba(0, 0, 0, 0.3);
        }

        .search-bar:focus {
            /* Update focus state to match the new full border */
            border-color: rgba(218, 165, 32, 1);
            box-shadow: 0 0 20px rgba(218, 165, 32, 0.2);
        }
    }
</style>
