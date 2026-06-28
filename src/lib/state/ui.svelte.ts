// src/lib/state/ui.svelte.ts
export const uiState = $state({
    displayMode: 'payout' as 'payout' | 'price'
});