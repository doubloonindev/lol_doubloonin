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
    <div class="header-row">
        <ProfileHeader email={profile.email || "Guest Captain"} />
        
        <form method="POST" action="?/logout" use:enhance>
            <button class="logout-btn">Abandon Ship (Logout)</button>
        </form>
    </div>

    <FinancialOverview
        netWorth={profile.netWorth}
        balance={profile.balance}
        dailyYield={profile.dailyYield}
        pendingPayout={profile.pendingPayout}
    />

    <PortfolioList portfolio={profile.portfolio} />

    <TransactionHistory transactions={profile.transactions} />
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
        padding: 60px 20px;
    }

    /* ✨ NEW: Styles for the header row and button */
    .header-row {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 20px;
    }

    .logout-btn {
        background: transparent;
        border: 1px solid #ef4444;
        color: #ef4444;
        padding: 8px 16px;
        border-radius: 8px;
        cursor: pointer;
        font-weight: 600;
        font-family: inherit;
        transition: all 0.2s ease;
    }

    .logout-btn:hover {
        background: rgba(239, 68, 68, 0.1);
        transform: translateY(-1px);
        box-shadow: 0 4px 12px rgba(239, 68, 68, 0.15);
    }
</style>