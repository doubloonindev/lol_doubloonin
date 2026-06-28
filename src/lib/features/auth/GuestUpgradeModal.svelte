<script lang="ts">
    // Using $bindable so the parent page can open/close it easily
    let { isOpen = $bindable(false) }: { isOpen: boolean } = $props();

    function close() {
        isOpen = false;
    }
</script>

{#if isOpen}
    <div class="modal-backdrop" onclick={close}>
        <div class="modal-content" onclick={(e) => e.stopPropagation()}>
            <div class="modal-header">
                <h3>📈 Trade Executed!</h3>
            </div>
            
            <div class="modal-body">
                <p class="highlight">Your purchase was successfully recorded on the ledger.</p>
                <p class="warning">
                    <strong>Notice:</strong> You are currently trading on a temporary Guest account. 
                    If you clear your browser cookies or switch devices, your doubloons and champion shares will be lost forever.
                </p>
            </div>

            <div class="modal-actions">
                <button class="btn-secondary" onclick={close}>Keep Trading as Guest</button>
                <a href="/login" class="btn-primary">Secure My Account</a>
            </div>
        </div>
    </div>
{/if}

<style>
    .modal-backdrop {
        position: fixed;
        top: 0; left: 0; width: 100vw; height: 100vh;
        background: rgba(5, 11, 20, 0.85);
        backdrop-filter: blur(4px);
        display: flex;
        justify-content: center;
        align-items: center;
        z-index: 1000;
    }

    .modal-content {
        background: #161b22;
        border: 2px solid #30363d;
        border-radius: 12px;
        width: 90%;
        max-width: 450px;
        box-shadow: 0 15px 35px rgba(0,0,0,0.5);
        overflow: hidden;
    }

    .modal-header {
        background: rgba(212, 175, 55, 0.1);
        border-bottom: 1px solid rgba(212, 175, 55, 0.3);
        padding: 16px 20px;
    }

    .modal-header h3 {
        margin: 0;
        color: #ffd700;
        font-family: Georgia, serif;
    }

    .modal-body {
        padding: 20px;
        color: #c9d1d9;
        font-size: 0.95rem;
        line-height: 1.5;
    }

    .highlight {
        color: #39d353;
        font-weight: 600;
        margin-top: 0;
    }

    .warning {
        background: rgba(240, 140, 0, 0.1);
        border-left: 4px solid #f08c00;
        padding: 12px;
        border-radius: 4px;
        color: #e5c07b;
    }

    .modal-actions {
        display: flex;
        gap: 12px;
        padding: 16px 20px;
        background: #0d1117;
        border-top: 1px solid #30363d;
    }

    .btn-secondary, .btn-primary {
        flex: 1;
        padding: 10px;
        border-radius: 6px;
        font-weight: 600;
        cursor: pointer;
        text-align: center;
        text-decoration: none;
        transition: all 0.2s;
    }

    .btn-secondary {
        background: transparent;
        border: 1px solid #8b949e;
        color: #8b949e;
    }

    .btn-secondary:hover {
        background: rgba(139, 148, 158, 0.1);
        color: #c9d1d9;
    }

    .btn-primary {
        background: #238636;
        border: 1px solid rgba(255,255,255,0.1);
        color: white;
    }

    .btn-primary:hover {
        background: #2ea043;
    }
</style>