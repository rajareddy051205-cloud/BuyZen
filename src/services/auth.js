import { getSupabaseClient } from '../config/supabase.js';

const DEMO_USER_KEY = 'buyzen-demo-user';

function mapSupabaseSession(session) {
  if (!session?.user) return null;
  const user = session.user;
  return {
    id: user.id,
    email: user.email || '',
    fullName: user.user_metadata?.full_name || user.email?.split('@')[0] || 'Buyzen Shopper',
    accessToken: session.access_token,
    isDemo: false
  };
}

export async function initAuth(onUserChange) {
  const demoSaved = localStorage.getItem(DEMO_USER_KEY);
  const supabase = await getSupabaseClient();

  if (supabase) {
    const { data } = await supabase.auth.getSession();
    if (data?.session) {
      const mapped = mapSupabaseSession(data.session);
      await ensureProfile(mapped);
      onUserChange(mapped);
    } else if (demoSaved) {
      try {
        onUserChange(JSON.parse(demoSaved));
      } catch {
        onUserChange(null);
      }
    } else {
      onUserChange(null);
    }

    supabase.auth.onAuthStateChange(async (_event, session) => {
      if (session) {
        localStorage.removeItem(DEMO_USER_KEY);
        const mapped = mapSupabaseSession(session);
        await ensureProfile(mapped);
        onUserChange(mapped);
      } else {
        const fallbackDemo = localStorage.getItem(DEMO_USER_KEY);
        onUserChange(fallbackDemo ? JSON.parse(fallbackDemo) : null);
      }
    });
  } else if (demoSaved) {
    try {
      onUserChange(JSON.parse(demoSaved));
    } catch {
      onUserChange(null);
    }
  } else {
    onUserChange(null);
  }
}

export async function ensureProfile(user) {
  if (!user || user.isDemo) return;
  const supabase = await getSupabaseClient();
  if (!supabase) return;
  await supabase.from('profiles').upsert(
    {
      id: user.id,
      full_name: user.fullName,
      email: user.email,
      updated_at: new Date().toISOString()
    },
    { onConflict: 'id' }
  );
}

export async function signUpUser({ fullName, email, password }) {
  const supabase = await getSupabaseClient();
  if (!supabase) {
    throw new Error('Supabase client is unavailable right now. Please use Demo Quick Login.');
  }

  const { data, error } = await supabase.auth.signUp({
    email: email.trim(),
    password,
    options: {
      data: { full_name: fullName.trim() }
    }
  });

  if (error) throw new Error(error.message);

  if (data.session) {
    const mapped = mapSupabaseSession(data.session);
    await ensureProfile(mapped);
    return { user: mapped, needsEmailConfirmation: false };
  }

  return {
    user: null,
    needsEmailConfirmation: true,
    message: 'Account created! Please check your email to confirm, or use Demo Quick Sign-In to test immediately.'
  };
}

export async function signInUser({ email, password }) {
  const supabase = await getSupabaseClient();
  if (!supabase) {
    throw new Error('Supabase client is unavailable right now. Please use Demo Quick Login.');
  }

  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim(),
    password
  });

  if (error) throw new Error(error.message);
  const mapped = mapSupabaseSession(data.session);
  await ensureProfile(mapped);
  return mapped;
}

export function signInDemoUser() {
  const demoUser = {
    id: 'demo-shopper-buyzen',
    email: 'demo.shopper@buyzen.shop',
    fullName: 'Aarav Mehta (Demo)',
    accessToken: null,
    isDemo: true
  };
  localStorage.setItem(DEMO_USER_KEY, JSON.stringify(demoUser));
  return demoUser;
}

export async function signOutUser() {
  localStorage.removeItem(DEMO_USER_KEY);
  const supabase = await getSupabaseClient();
  if (supabase) {
    await supabase.auth.signOut();
  }
}
