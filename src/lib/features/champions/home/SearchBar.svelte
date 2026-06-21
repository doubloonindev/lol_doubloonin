<script lang="ts">
    // ✨ $bindable() tells Svelte to two-way sync this variable with the parent page
    let { searchQuery = $bindable() }: { searchQuery: string } = $props();
</script>

<input
    type="text"
    placeholder="Search the crew..."
    bind:value={searchQuery}
    class="search-bar"
/>

<style>
    .search-bar {
        width: 100%;
        padding: 18px 24px;
        font-size: 1.2rem;
        border-radius: 8px;
        border: 3px solid #5d4037;
        background-color: #1e1b18; 
        color: #f1e0c6;
        outline: none;
        box-shadow: inset 0 0 10px rgba(0,0,0,0.5), 0 6px 15px rgba(0,0,0,0.4);
        box-sizing: border-box;
        transition: all 0.3s ease;
        position: relative;
        z-index: 20; 
    }

    .search-bar::placeholder { color: #8d7b68; }

    .search-bar:focus {
        border-color: #d4af37;
        box-shadow: inset 0 0 10px rgba(0,0,0,0.5), 0 0 25px rgba(212, 175, 55, 0.2);
        transform: translateY(-2px);
    }
</style>