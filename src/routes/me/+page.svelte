<script lang="ts">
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
        netWorth={profile.netWorth}
        balance={profile.balance}
        dailyYield={profile.dailyYield}
        pendingPayout={profile.pendingPayout}
    />

    <PortfolioList portfolio={profile.portfolio} />

    <TransactionHistory transactions={profile.transactions} />
</div>

<style>
    /* We only keep the absolute highest-level layout styles here */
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
</style>
