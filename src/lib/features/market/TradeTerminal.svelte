<script lang="ts">
    import { enhance } from "$app/forms";
    import Doubloon from "$lib/components/pirate/Doubloon.svelte";
    import Parchment from "$lib/components/pirate/Parchment.svelte";
    import type { GameId } from "$lib/types/market";

    let {
        assetId,
        game = "lol",
        price = $bindable(),
        userBalance = $bindable(),
        sharesOwned = $bindable(),
        isLoggedIn,
        form,
    }: {
        assetId: string | number;
        game?: GameId;
        price: number;
        userBalance: number;
        sharesOwned: number;
        isLoggedIn: boolean;
        form: any;
    } = $props();

    let tradeAmount = $state(1);
    let isProcessing = $state(false);
    let tradeMessage = $state("");

    let messageTimer: ReturnType<typeof setTimeout>;

    $effect(() => {
        if (form && !isProcessing) {
            if (form.error) {
                tradeMessage = `❌ Trade Failed: ${form.error}`;
            } else if (form.success) {
                const actionStr = form.isBuy ? "Bought" : "Sold";
                tradeMessage = `✅ ${actionStr} ${form.shares} shares for ${form.transactionValue} doubs!`;

                price = form.newPrice;
                userBalance = form.newBalance;
                sharesOwned = form.newShares;
            }

            clearTimeout(messageTimer);
            messageTimer = setTimeout(() => {
                tradeMessage = "";
            }, 10000);
        }
    });
</script>

<div class="trade-console">
    <Parchment padding="md" variant={2}>
        <div class="terminal-header">
            <div class="title-block">
                <h3 class="terminal-title">Trade Ledger</h3>
                <p class="terminal-subtitle">Settle yer shares in Doubloons</p>
            </div>

            <Doubloon
                value={price}
                label="Current Price"
                size="md"
                surface="parchment"
            />
        </div>

        <hr class="ink-divider" />

        {#if isLoggedIn}
            <div class="portfolio-status">
                <Doubloon
                    value={sharesOwned}
                    label="Shares Held"
                    size="sm"
                    surface="parchment"
                />
            </div>
        {:else}
            <div class="login-warning">
                You must be signed aboard to trade on the exchange.
            </div>
        {/if}

        <fieldset
            disabled={!isLoggedIn || isProcessing}
            class="trade-fieldset"
        >
            <form
                method="POST"
                action="?/trade"
                use:enhance={({ submitter }) => {
                    isProcessing = true;
                    clearTimeout(messageTimer);

                    const actionType = submitter?.getAttribute("value");
                    const actionText = actionType === "buy" ? "Buying" : "Selling";

                    tradeMessage = `⏳ ${actionText} ${tradeAmount} shares...`;

                    return async ({ update }) => {
                        isProcessing = false;
                        await update({ reset: false });
                    };
                }}
            >
                <input type="hidden" name="asset_id" value={assetId} />
                <input type="hidden" name="game" value={game} />
                {#if game === "lol"}
                    <!-- Keeps existing LoL +page.server.ts action working until migrated to asset_id -->
                    <input type="hidden" name="champion_id" value={assetId} />
                {/if}

                <div class="controls">
                    <div class="input-group">
                        <label for="shares">Shares to Trade</label>
                        <input
                            id="shares"
                            name="shares"
                            type="number"
                            min="1"
                            bind:value={tradeAmount}
                            disabled={!isLoggedIn || isProcessing}
                        />
                    </div>

                    <div class="action-buttons">
                        <button
                            type="submit"
                            name="action_type"
                            value="buy"
                            class="buy-btn"
                        >
                            {isProcessing && tradeMessage.includes("Buying")
                                ? "Settling..."
                                : "Buy"}
                        </button>
                        <button
                            type="submit"
                            name="action_type"
                            value="sell"
                            class="sell-btn"
                        >
                            {isProcessing && tradeMessage.includes("Selling")
                                ? "Settling..."
                                : "Sell"}
                        </button>
                    </div>
                </div>
            </form>
        </fieldset>

        {#if tradeMessage}
            <p
                class="trade-feedback"
                class:error={tradeMessage.includes("❌")}
                class:processing={isProcessing}
            >
                {tradeMessage}
            </p>
        {/if}
    </Parchment>
</div>

<style>
    .trade-console {
        margin-top: 2.5rem;
        --font-display: 'Cinzel Decorative', 'Pirata One', Georgia, serif;
        --font-numeral: 'Cinzel', 'Crimson Pro', 'IM Fell English', Georgia, serif;
    }

    .terminal-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 1.5rem;
    }

    .title-block {
        display: flex;
        flex-direction: column;
        gap: 0.25rem;
    }

    .terminal-title {
        margin: 0;
        font-family: var(--font-display);
        font-size: clamp(1.75rem, 3vw, 2.25rem);
        font-weight: 700;
        letter-spacing: 0.04em;
        line-height: 1.05;
        color: #2b180a;
    }

    .terminal-subtitle {
        margin: 0;
        font-family: 'IM Fell English', Georgia, serif;
        font-style: italic;
        font-size: 1.05rem;
        color: #543218;
    }

    .ink-divider {
        border: 0;
        height: 2px;
        margin: 1.25rem 0 1.4rem;
        background: linear-gradient(
            90deg,
            transparent,
            rgba(74, 42, 16, 0.55) 15%,
            rgba(74, 42, 16, 0.55) 85%,
            transparent
        );
    }

    .portfolio-status {
        display: flex;
        justify-content: flex-start;
        align-items: flex-start;
        flex-wrap: wrap;
        gap: 1.25rem;
        padding: 1rem 1.25rem;
        margin-bottom: 1.5rem;
        background: rgba(74, 42, 16, 0.09);
        border: 1.5px dashed rgba(74, 42, 16, 0.45);
        border-radius: 6px;
    }

    .trade-console :global(.doubloon) {
        font-family: var(--font-numeral);
        font-weight: 700;
        font-variant-numeric: tabular-nums;
    }

    .login-warning {
        background: rgba(139, 29, 24, 0.12);
        border: 1.5px solid rgba(139, 29, 24, 0.45);
        color: #6d1713;
        padding: 0.9rem 1.1rem;
        border-radius: 6px;
        text-align: center;
        margin-bottom: 1.4rem;
        font-family: 'IM Fell English', Georgia, serif;
        font-size: 1.05rem;
    }

    .trade-fieldset {
        border: none;
        padding: 0;
        margin: 0;
    }

    .controls {
        display: flex;
        gap: 1.25rem;
        align-items: flex-end;
    }

    .input-group {
        display: flex;
        flex-direction: column;
        flex: 1;
        min-width: 140px;
    }

    .input-group label {
        font-family: 'IM Fell English', Georgia, serif;
        color: #3a2210;
        margin-bottom: 0.45rem;
        font-size: 1rem;
        letter-spacing: 0.02em;
    }

    .input-group input {
        padding: 0.7rem 0.9rem;
        background: rgba(248, 234, 206, 0.78);
        border: 2px solid #5a3818;
        border-radius: 6px;
        color: #26160a;
        font-family: var(--font-numeral);
        font-weight: 700;
        font-size: 1.4rem;
        font-variant-numeric: tabular-nums;
        box-shadow: inset 0 2px 5px rgba(48, 25, 8, 0.25);
        outline: none;
        transition: border-color 0.2s, box-shadow 0.2s;
    }

    .input-group input:focus {
        border-color: #2b180a;
        box-shadow:
            inset 0 2px 5px rgba(48, 25, 8, 0.25),
            0 0 0 2px rgba(217, 155, 38, 0.45);
    }

    .input-group input:disabled {
        opacity: 0.5;
        cursor: not-allowed;
    }

    .action-buttons {
        display: flex;
        gap: 0.9rem;
        flex: 2;
    }

    button {
        flex: 1;
        padding: 0.85rem 1rem;
        font-family: var(--font-display);
        font-weight: 700;
        font-size: 1.2rem;
        letter-spacing: 0.04em;
        border: 2px solid #2b180a;
        border-radius: 6px;
        cursor: pointer;
        transition:
            transform 0.12s ease,
            filter 0.2s ease,
            opacity 0.2s ease;
    }

    button:not(:disabled):hover {
        filter: brightness(1.08);
        transform: translateY(-1px);
    }

    button:not(:disabled):active {
        transform: translateY(1px) scale(0.98);
    }

    fieldset:disabled button {
        opacity: 0.5;
        cursor: not-allowed;
    }

    .buy-btn {
        background: linear-gradient(180deg, #2d6f4e 0%, #1d4e35 100%);
        color: #f6ead2;
        box-shadow:
            inset 0 1px 0 rgba(255, 240, 200, 0.25),
            0 3px 0 #143624,
            0 6px 12px rgba(36, 18, 5, 0.35);
    }

    .sell-btn {
        background: linear-gradient(180deg, #9c2b24 0%, #731c17 100%);
        color: #f6ead2;
        box-shadow:
            inset 0 1px 0 rgba(255, 220, 200, 0.22),
            0 3px 0 #4a100c,
            0 6px 12px rgba(36, 18, 5, 0.35);
    }

    .trade-feedback {
        margin: 1.25rem 0 0;
        padding: 0.85rem 1rem;
        border-radius: 6px;
        text-align: center;
        font-family: 'IM Fell English', Georgia, serif;
        font-size: 1.05rem;
        background: rgba(29, 78, 53, 0.14);
        border: 1.5px solid rgba(29, 78, 53, 0.55);
        color: #163d29;
        transition: all 0.25s ease;
    }

    .trade-feedback.error {
        background: rgba(139, 29, 24, 0.14);
        border-color: rgba(139, 29, 24, 0.55);
        color: #6d1713;
    }

    .trade-feedback.processing {
        background: rgba(168, 112, 20, 0.16);
        border-color: rgba(130, 82, 12, 0.6);
        color: #4a2a08;
        animation: pulse 1.5s infinite ease-in-out;
    }

    @keyframes pulse {
        0% { opacity: 0.65; }
        50% { opacity: 1; }
        100% { opacity: 0.65; }
    }

    @media (max-width: 600px) {
        .terminal-header {
            flex-direction: column;
            align-items: flex-start;
        }

        .controls {
            flex-direction: column;
            align-items: stretch;
        }
    }
</style>