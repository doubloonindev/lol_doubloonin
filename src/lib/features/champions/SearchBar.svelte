<script lang="ts">
    // ✨ NEW: $bindable() tells Svelte this prop can be updated by the child AND parent
    let {
        value = $bindable(),
    }: {
        value: string;
    } = $props();
</script>

<input
    type="text"
    placeholder="Search champions..."
    bind:value
    class="search-bar"
/>

<style>
    .search-bar {
        width: 100%;
        padding: 15px 20px;
        font-size: 1.1rem;
        border-radius: 30px;
        border: 2px solid #3b82f6;
        background-color: #1f2937;
        color: white;
        outline: none;
        /* Using box-sizing helps prevent padding from breaking widths */
        box-sizing: border-box;
    }

    .search-bar:focus {
        border-color: #60a5fa;
        box-shadow: 0 0 20px rgba(59, 130, 246, 0.3);
    }
</style>
