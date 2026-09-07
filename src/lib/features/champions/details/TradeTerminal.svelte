<script lang="ts">
    import { enhance } from "$app/forms";

    let {
        championId,
        price = $bindable(),
        userBalance = $bindable(),
        sharesOwned = $bindable(),
        isLoggedIn,
        form,
    }: {
        championId: string;
        price: number;
        userBalance: number;
        sharesOwned: number;
        isLoggedIn: boolean;
        form: any;
    } = $props();

    let tradeAmount = $state(1);
    let isProcessing = $state(false);
    let tradeMessage = $state("");
    
    // ✨ NEW: Reference to hold our timeout function
    let messageTimer: ReturnType<typeof setTimeout>; 

    $effect(() => {
        if (form && !isProcessing) { 
            if (form.error) {
                tradeMessage = `❌ Trade Failed: ${form.error}`;
            } else if (form.success) {
                const actionStr = form.isBuy ? "Bought" : "Sold";
                tradeMessage = `✅ ${actionStr} ${form.shares} shares for ${form.transactionValue} DBL!`;

                price = form.newPrice;
                userBalance = form.newBalance;
                sharesOwned = form.newShares;
            }

            // ✨ NEW: Clear any old timers, then set a fresh 10-second countdown
            clearTimeout(messageTimer);
            messageTimer = setTimeout(() => {
                tradeMessage = "";
            }, 10000);
        }
    });
</script>

<div class="trade-console">
    <div class="terminal-header">
        <h3>Trade Terminal</h3>
        <div class="live-price">
            Current Price: <strong>{price} DBL</strong>
        </div>
    </div>

    {#if isLoggedIn}
        <div class="portfolio-status">
            <div class="status-item">
                <span>Available Funds:</span>
                <strong>{userBalance} DBL</strong>
            </div>
            <div class="status-item">
                <span>Your Position:</span>
                <strong>{sharesOwned} Shares</strong>
            </div>
        </div>
    {:else}
        <div class="login-warning">
            You must be logged in to trade on the market.
        </div>
    {/if}

    <fieldset
        disabled={!isLoggedIn || isProcessing}
        style="border: none; padding: 0; margin: 0;"
    >
        <form
            method="POST"
            action="?/trade"
            use:enhance={({ submitter }) => {
                isProcessing = true;
                
                // ✨ NEW: Stop the 10-second clock immediately so it doesn't erase our loading state
                clearTimeout(messageTimer);
                
                const actionType = submitter?.getAttribute('value');
                const actionText = actionType === 'buy' ? 'Buying' : 'Selling';
                
                tradeMessage = `⏳ ${actionText} ${tradeAmount} shares...`;

                return async ({ update }) => {
                    isProcessing = false;
                    await update({ reset: false });
                };
            }}
        >
            <input type="hidden" name="champion_id" value={championId} />

            <div class="controls">
                <div class="input-group">
                    <label for="shares">Shares to Trade:</label>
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
                        class="buy-btn">
                        {isProcessing && tradeMessage.includes('Buying') ? 'PROCESSING...' : 'BUY'}
                    </button>
                    <button
                        type="submit"
                        name="action_type"
                        value="sell"
                        class="sell-btn">
                        {isProcessing && tradeMessage.includes('Selling') ? 'PROCESSING...' : 'SELL'}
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
</div>

<style>
    .trade-console {
        margin-top: 40px;
        background: rgba(31, 41, 55, 0.6);
        backdrop-filter: blur(12px);
        border: 1px solid rgba(255, 255, 255, 0.1);
        padding: 30px;
        border-radius: 16px;
    }

    .terminal-header {
        display: flex;
        justify-content: space-between;
        align-items: flex-end;
        border-bottom: 1px solid rgba(212, 175, 55, 0.2);
        padding-bottom: 15px;
        margin-bottom: 20px;
    }

    .terminal-header h3 {
        margin: 0;
        color: #d4af37;
        text-transform: uppercase;
        letter-spacing: 2px;
    }
    .live-price {
        font-size: 1.2rem;
        color: #e5e7eb;
    }
    .live-price strong {
        color: #10b981;
        font-size: 1.4rem;
    }

    .portfolio-status {
        display: flex;
        justify-content: space-between;
        background: rgba(17, 24, 39, 0.8);
        padding: 15px 20px;
        border-radius: 8px;
        margin-bottom: 20px;
        border: 1px solid rgba(255, 255, 255, 0.05);
    }

    .status-item {
        display: flex;
        flex-direction: column;
        gap: 5px;
    }
    .status-item span {
        font-size: 0.85rem;
        color: #9ca3af;
        text-transform: uppercase;
        letter-spacing: 1px;
    }
    .status-item strong {
        font-size: 1.2rem;
        color: #f3f4f6;
    }

    .login-warning {
        background: rgba(239, 68, 68, 0.1);
        border: 1px solid rgba(239, 68, 68, 0.3);
        color: #f87171;
        padding: 15px;
        border-radius: 8px;
        text-align: center;
        margin-bottom: 20px;
    }

    .controls {
        display: flex;
        gap: 20px;
        align-items: flex-end;
        margin-top: 20px;
    }
    .input-group {
        display: flex;
        flex-direction: column;
        flex: 1;
    }
    .input-group label {
        color: #9ca3af;
        margin-bottom: 8px;
        font-size: 0.9rem;
    }
    .input-group input {
        padding: 12px 15px;
        background: #111827;
        border: 1px solid #374151;
        border-radius: 8px;
        color: white;
        font-size: 1.2rem;
        outline: none;
        transition: border-color 0.2s;
    }
    .input-group input:focus {
        border-color: #d4af37;
    }
    .input-group input:disabled {
        opacity: 0.5;
        cursor: not-allowed;
    }

    .action-buttons {
        display: flex;
        gap: 15px;
        flex: 2;
    }
    button {
        flex: 1;
        padding: 15px;
        font-size: 1.1rem;
        font-weight: bold;
        border: none;
        border-radius: 8px;
        cursor: pointer;
        transition:
            transform 0.1s,
            opacity 0.2s;
        text-transform: uppercase;
        letter-spacing: 1px;
    }
    fieldset:disabled button {
        opacity: 0.5;
        cursor: not-allowed;
    }
    button:not(:disabled):active {
        transform: scale(0.98);
    }

    .buy-btn {
        background: #10b981;
        color: #064e3b;
        box-shadow: 0 4px 15px rgba(16, 185, 129, 0.2);
    }
    .sell-btn {
        background: #ef4444;
        color: #450a0a;
        box-shadow: 0 4px 15px rgba(239, 68, 68, 0.2);
    }

    .trade-feedback {
        margin-top: 20px;
        padding: 15px;
        background: rgba(16, 185, 129, 0.1);
        border: 1px solid rgba(16, 185, 129, 0.3);
        border-radius: 8px;
        color: #34d399;
        text-align: center;
    }
    .trade-feedback.error {
        background: rgba(239, 68, 68, 0.1);
        border-color: rgba(239, 68, 68, 0.3);
        color: #f87171;
    }

    @media (max-width: 600px) {
        .controls {
            flex-direction: column;
            align-items: stretch;
        }
    }

    .trade-feedback {
        margin-top: 20px;
        padding: 15px;
        background: rgba(16, 185, 129, 0.1);
        border: 1px solid rgba(16, 185, 129, 0.3);
        border-radius: 8px;
        color: #34d399;
        text-align: center;
        transition: all 0.3s ease;
    }
    
    .trade-feedback.error {
        background: rgba(239, 68, 68, 0.1);
        border-color: rgba(239, 68, 68, 0.3);
        color: #f87171;
    }

    /* ✨ NEW: Processing Animation */
    .trade-feedback.processing {
        background: rgba(212, 175, 55, 0.1);
        border-color: rgba(212, 175, 55, 0.3);
        color: #d4af37;
        animation: pulse 1.5s infinite ease-in-out;
    }

    @keyframes pulse {
        0% { opacity: 0.6; box-shadow: 0 0 0 rgba(212, 175, 55, 0); }
        50% { opacity: 1; box-shadow: 0 0 10px rgba(212, 175, 55, 0.2); }
        100% { opacity: 0.6; box-shadow: 0 0 0 rgba(212, 175, 55, 0); }
    }

    @media (max-width: 600px) {
        .controls {
            flex-direction: column;
            align-items: stretch;
        }
    }
</style>
