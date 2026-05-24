<script lang="ts">
    let { champ }: { champ: any } = $props();
</script>

<div class="stats-grid">
    <div class="stat-card">
        <h3>Ladder Score</h3>
        <span class="score">{champ.ladderScore}</span>
    </div>
    <div class="stat-card">
        <h3>Pro Score</h3>
        <span class="score">{champ.proScore}</span>
    </div>
    <div class="stat-card">
        <h3>Global Win Rate</h3>
        <span class="score">
            {champ.wins + champ.losses > 0
                ? Math.round((champ.wins / (champ.wins + champ.losses)) * 100)
                : 0}%
        </span>
        <p class="subtext">{champ.wins}W / {champ.losses}L</p>
    </div>
    <div class="stat-card">
        <h3>Total Picks & Bans</h3>
        <span class="score">{champ.picks + champ.bans}</span>
        <p class="subtext">{champ.picks} Picks / {champ.bans} Bans</p>
    </div>
</div>

<style>
    .stats-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
        gap: 20px;
    }

    .stat-card {
        background: rgba(31, 41, 55, 0.6);
        backdrop-filter: blur(12px);
        border: 1px solid rgba(255, 255, 255, 0.1);
        padding: 30px;
        border-radius: 16px;
        text-align: center;
    }

    .stat-card h3 {
        color: #9ca3af;
        text-transform: uppercase;
        font-size: 0.9rem;
        letter-spacing: 2px;
        margin-top: 0;
        margin-bottom: 15px;
    }

    .score {
        display: block;
        font-size: 2.5rem;
        font-weight: bold;
        color: #d4af37;
    }

    .subtext {
        color: #6b7280;
        margin-top: 10px;
        margin-bottom: 0;
        font-size: 0.9rem;
    }
</style>
