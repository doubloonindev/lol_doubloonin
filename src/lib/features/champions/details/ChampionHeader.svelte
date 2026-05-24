<script lang="ts">
    let { champ }: { champ: any } = $props();
</script>

<div class="header">
    <img src={champ.icon} alt={champ.name} class="avatar" />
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

    .avatar {
        width: 120px;
        height: 120px;
        border-radius: 50%;
        border: 4px solid #d4af37;
        box-shadow: 0 0 30px rgba(212, 175, 55, 0.3);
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
