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
        text-align: center; /* Centers the text over the compass */

        /* ✨ REMOVED: Background color and full borders */
        background: transparent;
        border: none;

        /* ✨ ADDED: A subtle gold/brass bottom line to anchor it */
        border-bottom: 2px solid rgba(184, 134, 11, 0.4);
        transition: all 0.3s ease;
    }

    .search-bar:focus {
        /* Brightens the brass line and adds a slight under-glow when typing */
        border-bottom-color: rgba(218, 165, 32, 1);
        box-shadow: 0 15px 20px -15px rgba(218, 165, 32, 0.4);
    }

    /* Styles the placeholder text to look a bit more nautical and clean */
    .search-bar::placeholder {
        color: rgba(255, 255, 255, 0.4);
        text-transform: uppercase;
        letter-spacing: 3px;
        font-size: 1rem;
    }
</style>
