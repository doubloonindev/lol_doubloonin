<!-- src/routes/test/[name]/+page.svelte -->
<script lang="ts">
    import type { PageData } from './$types';

    let { data }: { data: PageData } = $props();
</script>

<div class="test-container">
    <h1>Testing DB Search For: <span class="highlight">{data.searchParam}</span></h1>

    <div class="test-block">
        <h2>Test 1: Search <code>champion_name</code> only</h2>
        <p>Using standard <code>.ilike('champion_name', param)</code></p>
        <pre>{JSON.stringify(data.results.test1_NameOnly, null, 2)}</pre>
    </div>

    <div class="test-block">
        <h2>Test 2: Search <code>champion_alias</code> only</h2>
        <p>Using standard <code>.ilike('champion_alias', param)</code></p>
        <pre>{JSON.stringify(data.results.test2_AliasOnly, null, 2)}</pre>
    </div>

    <div class="test-block">
        <h2>Test 3: The <code>.or()</code> syntax</h2>
        <p>Using <code>.or('champion_alias.ilike.param, champion_name.ilike.param')</code></p>
        <pre>{JSON.stringify(data.results.test3_OrSyntax, null, 2)}</pre>
    </div>
</div>

<style>
    .test-container {
        max-width: 800px;
        margin: 40px auto;
        padding: 20px;
        background: #111;
        color: #eee;
        border-radius: 8px;
    }
    
    .highlight {
        color: #d4af37;
    }

    .test-block {
        margin-top: 30px;
        padding: 15px;
        background: #222;
        border: 1px solid #444;
        border-radius: 6px;
    }

    pre {
        background: #000;
        padding: 15px;
        border-radius: 4px;
        overflow-x: auto;
        color: #4caf50;
    }
</style>