<!-- src/routes/me/+page.svelte -->
<script lang="ts">
    import { enhance } from "$app/forms";
    import type { PageData } from "./$types";

    import Parchment from "$lib/components/pirate/Parchment.svelte";
    import ProfileHeader from "$lib/features/profile/ProfileHeader.svelte";
    import FinancialOverview from "$lib/features/profile/FinancialOverview.svelte";
    import PortfolioList from "$lib/features/profile/PortfolioList.svelte";
    import TransactionHistory from "$lib/features/profile/TransactionHistory.svelte";

    let { data }: { data: PageData } = $props();
    let profile = $derived(data.profile);
</script>

<div class="profile-container">
    <Parchment padding="sm" variant={1} class="section-parchment">
        <ProfileHeader email={profile.email || "Guest Captain"} />
    </Parchment>

    <FinancialOverview
        bind:netWorth={data.profile.netWorth}
        bind:balance={data.profile.balance}
        dailyYield={data.profile.dailyYield}
        bind:pendingPayout={data.profile.pendingPayout}
        engagement={data.engagement}
        hasTradedToday={data.hasTradedToday}
        hasUnclaimedTradeSinceClaim={data.hasUnclaimedTradeSinceClaim}
        chestContributors={data.chestContributors}
        ownedCategories={data.ownedCategories}
    />

    <section class="ledger-section">
        <PortfolioList portfolio={profile.portfolio} />
    </section>

    <section class="ledger-section">
    
            <TransactionHistory transactions={profile.transactions} />
        
    </section>

    <div class="bottom-actions">
        <form method="POST" action="?/logout" use:enhance>
            <button class="logout-btn">Abandon Ship (Logout)</button>
        </form>
    </div>
</div>

<style>
    :global(body) {
        background-color: #030712;
        margin: 0;
        color: #e5e7eb;
        font-family: 'IM Fell English', Georgia, serif;
    }

    .profile-container {
        max-width: 1200px;
        margin: 0 auto;
        padding: 40px 20px 80px 20px;
        display: flex;
        flex-direction: column;
        gap: 2rem;
    }

    .ledger-section {
        width: 100%;
    }

    /* High-contrast ironwood backing for tables/lists inside parchment */
    :global(.dark-ledger-surface .parchment-content) {
        background: rgba(24, 15, 9, 0.88);
        border: 1.5px solid rgba(212, 175, 55, 0.35);
        border-radius: 8px;
        color: #f8ead2;
        box-shadow: inset 0 1px 0 rgba(248, 234, 206, 0.08);
    }

    .bottom-actions {
        margin-top: 1.5rem;
        display: flex;
        justify-content: center;
        padding-top: 1.5rem;
        border-top: 1px solid rgba(212, 175, 55, 0.22);
    }

    .logout-btn {
        background: linear-gradient(180deg, #8b1d18 0%, #5c110e 100%);
        border: 2px solid #2b180a;
        color: #f8ead2;
        padding: 0.8rem 1.6rem;
        border-radius: 6px;
        cursor: pointer;
        font-family: 'Cinzel', 'IM Fell English', Georgia, serif;
        font-weight: 700;
        letter-spacing: 0.06em;
        text-transform: uppercase;
        box-shadow:
            inset 0 1px 0 rgba(255, 220, 200, 0.2),
            0 4px 12px rgba(0, 0, 0, 0.45);
        transition: transform 0.15s ease, filter 0.15s ease;
    }

    .logout-btn:hover {
        filter: brightness(1.1);
        transform: translateY(-2px);
    }
</style>