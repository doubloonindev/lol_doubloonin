<script lang="ts">
    let { email }: { email: string } = $props();
</script>

<div class="header">
    <h1>Captain's Ledger</h1>
    <p class="email-tag">{email}</p>
    <a href="/" class="back-button">← Back to Market</a>
</div>

<style>
    .header {
        margin-bottom: 40px;
        position: relative;
    }

    h1 {
        font-size: 3rem;
        margin: 0;
        color: white;
    }

    .email-tag {
        color: #9ca3af;
        margin-top: 5px;
        font-size: 1.1rem;
    }

    .back-button {
        position: absolute;
        top: 0;
        right: 0;
        color: #d4af37;
        text-decoration: none;
        font-weight: bold;
        letter-spacing: 1px;
        text-transform: uppercase;
        border: 1px solid rgba(212, 175, 55, 0.3);
        padding: 10px 20px;
        border-radius: 8px;
        background: rgba(3, 7, 18, 0.6);
        transition: all 0.2s ease;
    }

    .back-button:hover {
        background: rgba(212, 175, 55, 0.2);
        color: #fce68a;
    }
</style>
