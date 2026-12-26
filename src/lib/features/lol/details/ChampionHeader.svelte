<!-- src/lib/features/lol/details/ChampionHeader.svelte -->
<script lang="ts">
    import ChampionAvatar from '$lib/components/lol/ChampionAvatar.svelte';

    let { champ }: { champ: any } = $props();

    
</script>

<div class="header">
    <ChampionAvatar
        champion={{
            displayName: champ.apiName || champ.name,
            alias: champ.name,
            id: champ.id,
            image: champ.icon
        }}
        alt={champ.name}
        size={120}
        surface="header"
        eager={true}
    />
    <div>
        <h1>{champ.name}</h1>
        <p
            class="payout-tag"
            class:positive={champ.payout > 0}
            class:negative={champ.payout < 0}
        >
            {champ.payout > 0 ? "+" : ""}{champ.payout} DBL Payout
        </p>
    </div>
</div>

<style>
    .header {
        display: flex;
        align-items: center;
        gap: 30px;
        margin-bottom: 50px;
    }

    h1 {
        font-size: 4rem;
        margin: 0 0 10px 0;
        color: white;
        text-shadow: 0 4px 20px rgba(0, 0, 0, 0.8);
    }

    .payout-tag {
        font-size: 1.5rem;
        font-weight: bold;
        margin: 0;
    }

    .payout-tag.positive {
        color: #10b981;
    }
    .payout-tag.negative {
        color: #ef4444;
    }
</style>