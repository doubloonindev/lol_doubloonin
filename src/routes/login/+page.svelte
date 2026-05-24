<script lang="ts">
    import { enhance } from "$app/forms";
    import { goto } from "$app/navigation";
    import type { ActionData, PageData } from "./$types";

    let { data, form }: { data: PageData; form: ActionData } = $props();
    let { supabase } = $derived(data);

    let loading = $state(false);
    let actionType = $state("");
    let localError = $state("");

    const loginWithGoogle = async () => {
        await supabase.auth.signInWithOAuth({
            provider: "google",
            options: { redirectTo: `${window.location.origin}/auth/callback` },
        });
    };

    const loginWithDiscord = async () => {
        await supabase.auth.signInWithOAuth({
            provider: "discord",
            options: { redirectTo: `${window.location.origin}/auth/callback` },
        });
    };

    const loginAnonymously = async () => {
        loading = true;
        actionType = "guest";
        localError = "";

        const { error } = await supabase.auth.signInAnonymously();

        if (!error) {
            goto("/");
        } else {
            localError = error.message;
            loading = false;
            actionType = "";
        }
    };
</script>

<div style="max-width: 400px; margin: 50px auto; font-family: sans-serif;">
    <h2>Login / Sign Up</h2>

    <div
        style="display: flex; flex-direction: column; gap: 10px; margin-bottom: 20px;"
    >
        <button
            type="button"
            onclick={loginWithDiscord}
            style="width: 100%; padding: 10px; background: #5865F2; color: white; border: none; border-radius: 4px; cursor: pointer; display: flex; justify-content: center; align-items: center; gap: 10px; font-weight: bold;"
        >
            <svg width="20" height="20" viewBox="0 0 127.14 96.36" fill="white">
                <path
                    d="M107.7,8.07A105.15,105.15,0,0,0,81.47,0a72.06,72.06,0,0,0-3.36,6.83A97.68,97.68,0,0,0,49,6.83,72.37,72.37,0,0,0,45.64,0,105.89,105.89,0,0,0,19.39,8.09C2.79,32.65-1.71,56.6.54,80.21h0A105.73,105.73,0,0,0,32.71,96.36,77.7,77.7,0,0,0,39.6,85.25a68.42,68.42,0,0,1-10.85-5.18c.91-.66,1.8-1.34,2.66-2a75.57,75.57,0,0,0,64.32,0c.87.71,1.76,1.39,2.66,2a67.73,67.73,0,0,1-10.87,5.19,77,77,0,0,0,6.89,11.1A105.25,105.25,0,0,0,126.6,80.22h0C129.24,52.84,122.09,29.11,107.7,8.07ZM42.45,65.69C36.18,65.69,31,60,31,53s5-12.74,11.43-12.74S54,46,53.89,53,48.84,65.69,42.45,65.69Zm42.24,0C78.41,65.69,73.31,60,73.31,53s5-12.74,11.43-12.74S96.1,46,96,53,91,65.69,84.69,65.69Z"
                />
            </svg>
            Continue with Discord
        </button>

        <button
            type="button"
            onclick={loginWithGoogle}
            style="width: 100%; padding: 10px; background: white; border: 1px solid #ccc; border-radius: 4px; cursor: pointer; display: flex; justify-content: center; align-items: center; gap: 10px;"
        >
            <img
                src="https://www.svgrepo.com/show/475656/google-color.svg"
                alt="Google"
                style="width: 20px; height: 20px;"
            />
            Continue with Google
        </button>
    </div>

    <div style="display: flex; align-items: center; margin-bottom: 20px;">
        <hr style="flex: 1; border: none; border-top: 1px solid #ccc;" />
        <span style="padding: 0 10px; color: #666; font-size: 0.9em;">OR</span>
        <hr style="flex: 1; border: none; border-top: 1px solid #ccc;" />
    </div>

    <form
        method="POST"
        style="display: flex; flex-direction: column; gap: 15px;"
        use:enhance={({ submitter }) => {
            loading = true;
            const formaction = submitter?.getAttribute("formaction");
            actionType = formaction === "?/login" ? "login" : "signup";

            return async ({ update }) => {
                await update();
                loading = false;
                actionType = "";
            };
        }}
    >
        <div>
            <label for="email" style="display: block; margin-bottom: 5px;"
                >Email</label
            >
            <input
                id="email"
                name="email"
                type="email"
                required
                disabled={loading}
                style="width: 100%; padding: 8px; box-sizing: border-box;"
            />
        </div>

        <div>
            <label for="password" style="display: block; margin-bottom: 5px;"
                >Password</label
            >
            <input
                id="password"
                name="password"
                type="password"
                required
                disabled={loading}
                style="width: 100%; padding: 8px; box-sizing: border-box;"
            />
        </div>

        {#if form?.error || localError}
            <div
                style="color: #dc2626; background-color: #fee2e2; padding: 10px; border-radius: 4px; font-size: 0.9em;"
            >
                {form?.error || localError}
            </div>
        {/if}

        {#if form?.success}
            <div
                style="color: #16a34a; background-color: #dcfce3; padding: 10px; border-radius: 4px; font-size: 0.9em;"
            >
                {form.message}
            </div>
        {/if}

        <div style="display: flex; gap: 10px; margin-top: 10px;">
            <button
                formaction="?/login"
                disabled={loading}
                style="flex: 1; padding: 10px; border: 1px solid #ccc; border-radius: 4px; background: white; cursor: {loading
                    ? 'not-allowed'
                    : 'pointer'}; opacity: {loading ? 0.6 : 1};"
            >
                {loading && actionType === "login" ? "Logging in..." : "Log In"}
            </button>

            <button
                formaction="?/signup"
                disabled={loading}
                style="flex: 1; padding: 10px; border: 1px solid #ccc; border-radius: 4px; background: #3b82f6; color: white; cursor: {loading
                    ? 'not-allowed'
                    : 'pointer'}; opacity: {loading ? 0.6 : 1};"
            >
                {loading && actionType === "signup"
                    ? "Signing up..."
                    : "Sign Up"}
            </button>
        </div>
    </form>

    <div style="margin-top: 25px; text-align: center;">
        <button
            type="button"
            onclick={loginAnonymously}
            disabled={loading}
            style="background: none; border: none; color: #6b7280; text-decoration: underline; cursor: {loading
                ? 'not-allowed'
                : 'pointer'}; font-size: 0.9em; opacity: {loading ? 0.6 : 1};"
        >
            {loading && actionType === "guest"
                ? "Entering as guest..."
                : "Continue as Guest"}
        </button>
    </div>
</div>
