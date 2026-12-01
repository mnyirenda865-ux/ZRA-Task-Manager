const SUPABASE_URL = "https://smhinsrzyrzrurrrcmyt.supabase.co";
const SUPABASE_KEY = "sb_publishable_G5AC9XEtyDw6dU6XIfWhfw_nlj-L6Sv";
const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

async function supabaseFetch(endpoint, options = {}) {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/${endpoint}`, {
        ...options,
        headers: {
            "apikey": SUPABASE_KEY,
            "Authorization": `Bearer ${SUPABASE_KEY}`,
            "Content-Type": "application/json",
            "Prefer": "return=representation",
            ...(options.headers || {})
        }
    });
    if (!res.ok) throw new Error(await res.text());
    return res.json();
}
