<script lang="ts">
    import { enhance } from "$app/forms";
    import type { ActionData, PageData } from "./$types";

    // 1. Grab data to access our Supabase client
    let { data, form }: { data: PageData; form: ActionData } = $props();
    let { supabase } = $derived(data);

    let loading = $state(false);
    let actionType = $state("");

    // 2. The Google trigger function
    const loginWithGoogle = async () => {
        await supabase.auth.signInWithOAuth({
            provider: "google",
            options: {
                // Tell Supabase to send them to our catcher route when done
                redirectTo: `${location.origin}/auth/callback`,
            },
        });
    };
</script>

<div style="max-width: 400px; margin: 50px auto; font-family: sans-serif;">
    <h2>Login / Sign Up</h2>

    <button
        type="button"
        onclick={loginWithGoogle}
        style="width: 100%; padding: 10px; margin-bottom: 20px; background: white; border: 1px solid #ccc; border-radius: 4px; cursor: pointer; display: flex; justify-content: center; align-items: center; gap: 10px;"
    >
        <img
            src="https://www.svgrepo.com/show/475656/google-color.svg"
            alt="Google"
            style="width: 20px; height: 20px;"
        />
        Continue with Google
    </button>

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
    ></form>
</div>
