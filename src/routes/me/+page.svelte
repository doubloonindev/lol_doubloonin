<!-- src/routes/me/+page.svelte -->
<script lang="ts">
    import { enhance } from "$app/forms";
    import type { PageData } from "./$types";

    import ProfileHeader from "$lib/features/profile/ProfileHeader.svelte";
    import FinancialOverview from "$lib/features/profile/FinancialOverview.svelte";
    import PortfolioList from "$lib/features/profile/PortfolioList.svelte";
    import TransactionHistory from "$lib/features/profile/TransactionHistory.svelte";

    let { data }: { data: PageData } = $props();
    let profile = $derived(data.profile);
</script>

<div class="profile-container">
    <ProfileHeader email={profile.email || "Guest Captain"} />

    <FinancialOverview
        bind:netWorth={data.profile.netWorth}
        bind:balance={data.profile.balance}
        dailyYield={data.profile.dailyYield}
        bind:pendingPayout={data.profile.pendingPayout}
        engagement={data.engagement}
        hasTradedToday={data.hasTradedToday}
        chestContributors={data.chestContributors}
    />

    <PortfolioList portfolio={profile.portfolio} />

    <TransactionHistory transactions={profile.transactions} />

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
        font-family:
            system-ui,
            -apple-system,
            sans-serif;
    }

    .profile-container {
        max-width: 1200px;
        margin: 0 auto;
        padding: 40px 20px 80px 20px;
    }

    .bottom-actions {
        margin-top: 60px;
        display: flex;
        justify-content: center;
        padding-top: 30px;
        border-top: 1px solid rgba(255, 255, 255, 0.05);
    }

    .logout-btn {
        background: transparent;
        border: 1px solid #ef4444;
        color: #ef4444;
        padding: 12px 24px;
        border-radius: 8px;
        cursor: pointer;
        font-weight: 600;
        font-family: inherit;
        letter-spacing: 0.5px;
        transition: all 0.2s ease;
    }

    .logout-btn:hover {
        background: rgba(239, 68, 68, 0.1);
        transform: translateY(-2px);
        box-shadow: 0 4px 12px rgba(239, 68, 68, 0.15);
    }
</style>