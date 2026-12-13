/* ==========================================================================
   APO MINISTRIES & TGCI — Live Supabase Authentication Engine
   Supports:
     1. Email & Password (Sign In, Create Account, Password Recovery)
     2. Google OAuth (One-click Sign In / Sign Up)
     3. WebAuthn Passkeys (Face ID, Touch ID, Windows Hello, Security Keys)
        via Supabase Auth native passkey API (@supabase/supabase-js >= 2.105)
   ========================================================================== */

(function () {
  'use strict';

  function getClient() {
    const cfg = window.APO_SUPABASE_CONFIG;
    if (!cfg || !cfg.url || !cfg.publishableKey || !window.supabase) {
      return null;
    }
    if (!window.__apoSupabase) {
      window.__apoSupabase = window.supabase.createClient(cfg.url, cfg.publishableKey, {
        auth: {
          experimental: { passkey: true },
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
        },
      });
    }
    return window.__apoSupabase;
  }

  function getRedirectUrl() {
    if (window.location.protocol === 'file:') {
      return 'https://apo-tgci-website.vercel.app/signin.html';
    }
    return `${window.location.origin}/signin.html`;
  }

  function formatAuthError(error, context) {
    if (!error) return '';
    const msg = String(error.message || error.error_description || 'Authentication error');
    const code = String(error.code || '').toLowerCase();

    if (code === 'passkey_disabled' || /passkey.*disabled|passkey.*not enabled/i.test(msg)) {
      return 'Passkey sign-in is not yet enabled in the Supabase dashboard. Enable Authentication → Passkeys in Supabase for this domain to activate one-tap passkeys.';
    }
    if (/provider is not enabled|unsupported provider/i.test(msg)) {
      return 'Google sign-in is not yet enabled in Supabase. Add your Google OAuth Client ID and Secret in Supabase → Authentication → Providers → Google.';
    }
    if (/invalid login credentials/i.test(msg)) {
      return 'Incorrect email or password. Please double-check your credentials or reset your password.';
    }
    if (/email not confirmed/i.test(msg)) {
      return 'Please check your inbox and confirm your email address before signing in.';
    }
    if (context === 'passkey' && /notallowederror|abort|cancel/i.test(msg)) {
      return 'Passkey prompt was cancelled. Try again whenever you are ready.';
    }
    return msg;
  }

  function getDisplayName(user) {
    if (!user) return '';
    const meta = user.user_metadata || {};
    if (meta.full_name) return meta.full_name;
    if (meta.name) return meta.name;
    if (user.email) {
      return user.email
        .split('@')[0]
        .replace(/[._-]+/g, ' ')
        .replace(/\b\w/g, (c) => c.toUpperCase());
    }
    return 'Member';
  }

  function getInitials(name) {
    const parts = (name || 'M').trim().split(/\s+/);
    if (parts.length >= 2) return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    return parts[0].slice(0, 2).toUpperCase();
  }

  function getProviderLabel(user) {
    const provider = user?.app_metadata?.provider || 'email';
    if (provider === 'google') return 'Signed in with Google';
    if (provider === 'passkey') return 'Signed in with Passkey';
    return 'Signed in with Email';
  }

  function syncHeaderBadges(user) {
    const name = user ? getDisplayName(user).split(' ')[0] : 'Sign In';
    document.querySelectorAll('[data-signin-label]').forEach((el) => {
      el.textContent = name;
    });
    document.querySelectorAll('.header-signin').forEach((pill) => {
      pill.classList.toggle('is-signed-in', Boolean(user));
    });
  }

  function setStatus(el, text, isError) {
    if (!el) return;
    el.textContent = text || '';
    el.classList.toggle('form-feedback--error', Boolean(isError));
  }

  function setBusy(btn, busy, busyLabel) {
    if (!btn) return;
    btn.disabled = busy;
    btn.classList.toggle('is-busy', busy);
    const textNode = btn.querySelector('[data-btn-label]');
    if (!textNode) return;
    if (busy && busyLabel) {
      if (!textNode.dataset.origText) textNode.dataset.origText = textNode.textContent;
      textNode.textContent = busyLabel;
    } else if (!busy && textNode.dataset.origText) {
      textNode.textContent = textNode.dataset.origText;
    }
  }

  function initSupabaseAuth() {
    const sb = getClient();
    if (!sb) return;

    const portal = document.querySelector('[data-auth-portal]');

    // Always sync header sign-in pill on every page
    sb.auth.getSession().then(({ data }) => {
      const user = data?.session?.user || null;
      syncHeaderBadges(user);
      if (portal) renderPortalState(user);
    });

    sb.auth.onAuthStateChange((event, session) => {
      const user = session?.user || null;
      syncHeaderBadges(user);
      if (!portal) return;

      if (event === 'PASSWORD_RECOVERY') {
        showRecoveryPasswordPanel();
      } else {
        renderPortalState(user);
      }
    });

    if (!portal) return;

    const tabsWrap = portal.querySelector('.auth-tabs');
    const tabs = Array.from(portal.querySelectorAll('[data-auth-tab]'));
    const panels = Array.from(portal.querySelectorAll('[data-auth-panel]'));
    const memberPanel = portal.querySelector('[data-member-panel]');
    const memberNameEl = portal.querySelector('[data-member-name]');
    const memberEmailEl = portal.querySelector('[data-member-email]');
    const memberProviderEl = portal.querySelector('[data-member-provider]');
    const memberAvatarEl = portal.querySelector('[data-member-avatar]');
    const passkeyListEl = portal.querySelector('[data-passkey-list]');
    const passkeyStatusEl = portal.querySelector('[data-passkey-status]');
    const registerPasskeyBtn = portal.querySelector('[data-register-passkey]');
    const globalFeedback = portal.querySelector('[data-auth-feedback]');

    function switchTab(name) {
      setStatus(globalFeedback, '', false);
      tabs.forEach((t) => {
        const active = t.dataset.authTab === name;
        t.classList.toggle('is-active', active);
        t.setAttribute('aria-selected', String(active));
      });
      panels.forEach((p) => {
        p.hidden = p.dataset.authPanel !== name;
      });
    }

    function showRecoveryPasswordPanel() {
      if (tabsWrap) tabsWrap.hidden = true;
      if (memberPanel) memberPanel.hidden = true;
      panels.forEach((p) => {
        p.hidden = p.dataset.authPanel !== 'update-password';
      });
    }

    async function loadUserPasskeys() {
      if (!passkeyListEl) return;
      if (!sb.auth.passkey || typeof sb.auth.passkey.list !== 'function') {
        passkeyListEl.innerHTML = '<li class="passkey-empty">Passkey management requires a modern browser &amp; Supabase Passkeys enabled.</li>';
        return;
      }

      const { data, error } = await sb.auth.passkey.list();
      if (error) {
        const isDisabled = String(error.code || '').toLowerCase() === 'passkey_disabled' || /disabled/i.test(error.message || '');
        passkeyListEl.innerHTML = isDisabled
          ? '<li class="passkey-empty">Passkeys are not yet enabled in your Supabase project settings.</li>'
          : `<li class="passkey-empty">${formatAuthError(error, 'passkey')}</li>`;
        return;
      }

      const items = Array.isArray(data) ? data : data?.passkeys || [];
      if (!items.length) {
        passkeyListEl.innerHTML = '<li class="passkey-empty">No passkeys registered yet. Add one below for instant biometric sign-in.</li>';
        return;
      }

      passkeyListEl.innerHTML = '';
      items.forEach((pk) => {
        const li = document.createElement('li');
        li.className = 'passkey-item';
        const created = pk.created_at ? new Date(pk.created_at).toLocaleDateString() : '';
        li.innerHTML = `
          <div>
            <div class="passkey-item__name">${pk.friendly_name || 'Device Passkey'}</div>
            <div class="passkey-item__meta">Added ${created}</div>
          </div>
          <button type="button" class="animated-link passkey-item__remove" data-remove-pk="${pk.id}">Remove</button>
        `;
        li.querySelector('[data-remove-pk]').addEventListener('click', async (e) => {
          const btn = e.currentTarget;
          btn.disabled = true;
          const { error: delErr } = await sb.auth.passkey.delete({ passkeyId: pk.id });
          if (delErr) {
            setStatus(passkeyStatusEl, formatAuthError(delErr, 'passkey'), true);
            btn.disabled = false;
          } else {
            setStatus(passkeyStatusEl, 'Passkey removed.', false);
            loadUserPasskeys();
          }
        });
        passkeyListEl.appendChild(li);
      });
    }

    function renderPortalState(user) {
      if (user && memberPanel) {
        if (tabsWrap) tabsWrap.hidden = true;
        panels.forEach((p) => (p.hidden = true));
        memberPanel.hidden = false;

        const name = getDisplayName(user);
        if (memberNameEl) memberNameEl.textContent = name;
        if (memberEmailEl) memberEmailEl.textContent = user.email || '';
        if (memberProviderEl) memberProviderEl.textContent = getProviderLabel(user);

        if (memberAvatarEl) {
          const avatarUrl = user.user_metadata?.avatar_url || user.user_metadata?.picture;
          if (avatarUrl) {
            memberAvatarEl.innerHTML = `<img src="${avatarUrl}" alt="${name}" referrerpolicy="no-referrer">`;
          } else {
            memberAvatarEl.textContent = getInitials(name);
          }
        }

        loadUserPasskeys();
      } else {
        if (tabsWrap) tabsWrap.hidden = false;
        if (memberPanel) memberPanel.hidden = true;
        switchTab('signin');
      }
    }

    // Tab switching
    tabs.forEach((t) => t.addEventListener('click', () => switchTab(t.dataset.authTab)));

    // Password visibility toggle
    portal.querySelectorAll('[data-toggle-password]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const input = btn.previousElementSibling;
        if (!input) return;
        const isPw = input.type === 'password';
        input.type = isPw ? 'text' : 'password';
        btn.textContent = isPw ? 'Hide' : 'Show';
      });
    });

    // Forgot password / back links
    const forgotLink = portal.querySelector('[data-forgot-trigger]');
    if (forgotLink) {
      forgotLink.addEventListener('click', (e) => {
        e.preventDefault();
        switchTab('reset');
      });
    }
    const backLink = portal.querySelector('[data-back-signin]');
    if (backLink) {
      backLink.addEventListener('click', (e) => {
        e.preventDefault();
        switchTab('signin');
      });
    }

    // 1. GOOGLE OAUTH (Sign In & Create Account buttons)
    portal.querySelectorAll('[data-google-auth]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        setStatus(globalFeedback, '', false);
        setBusy(btn, true, 'Redirecting to Google...');
        const { error } = await sb.auth.signInWithOAuth({
          provider: 'google',
          options: {
            redirectTo: getRedirectUrl(),
            queryParams: {
              access_type: 'offline',
              prompt: 'consent',
            },
          },
        });
        if (error) {
          setBusy(btn, false);
          setStatus(globalFeedback, formatAuthError(error, 'google'), true);
        }
      });
    });

    // 2. PASSKEY SIGN-IN (Discoverable WebAuthn — no email needed!)
    portal.querySelectorAll('[data-passkey-signin]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        setStatus(globalFeedback, '', false);
        if (!window.PublicKeyCredential) {
          setStatus(globalFeedback, 'Your browser or device does not support Passkeys (WebAuthn). Please use Email or Google sign-in.', true);
          return;
        }
        if (typeof sb.auth.signInWithPasskey !== 'function') {
          setStatus(globalFeedback, 'Passkey client API is unavailable. Please refresh the page and try again.', true);
          return;
        }
        setBusy(btn, true, 'Waiting for Passkey...');
        const { error } = await sb.auth.signInWithPasskey();
        setBusy(btn, false);
        if (error) {
          setStatus(globalFeedback, formatAuthError(error, 'passkey'), true);
        } else {
          setStatus(globalFeedback, 'Signed in with your passkey.', false);
        }
      });
    });

    // 3. PASSKEY REGISTRATION (Inside signed-in Member Portal)
    if (registerPasskeyBtn) {
      registerPasskeyBtn.addEventListener('click', async () => {
        setStatus(passkeyStatusEl, '', false);
        if (!window.PublicKeyCredential) {
          setStatus(passkeyStatusEl, 'This browser or device does not support WebAuthn passkeys.', true);
          return;
        }
        if (typeof sb.auth.registerPasskey !== 'function') {
          setStatus(passkeyStatusEl, 'Passkey registration requires Supabase JS v2.105+.', true);
          return;
        }
        setBusy(registerPasskeyBtn, true, 'Follow device prompt...');
        const { data, error } = await sb.auth.registerPasskey();
        setBusy(registerPasskeyBtn, false);
        if (error) {
          setStatus(passkeyStatusEl, formatAuthError(error, 'passkey'), true);
        } else {
          const label = data?.friendly_name ? ` (${data.friendly_name})` : '';
          setStatus(passkeyStatusEl, `Passkey registered successfully${label}. You can now sign in with one tap!`, false);
          loadUserPasskeys();
        }
      });
    }

    // 4. EMAIL & PASSWORD SIGN IN
    const signInForm = portal.querySelector('[data-auth-form="signin"]');
    if (signInForm) {
      signInForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        setStatus(globalFeedback, '', false);
        const email = signInForm.querySelector('[name="email"]').value.trim();
        const password = signInForm.querySelector('[name="password"]').value;
        const submitBtn = signInForm.querySelector('button[type="submit"]');

        setBusy(submitBtn, true);
        const { error } = await sb.auth.signInWithPassword({ email, password });
        setBusy(submitBtn, false);

        if (error) {
          setStatus(globalFeedback, formatAuthError(error, 'email'), true);
        } else {
          signInForm.reset();
        }
      });
    }

    // 5. EMAIL & PASSWORD SIGN UP
    const registerForm = portal.querySelector('[data-auth-form="register"]');
    if (registerForm) {
      registerForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        setStatus(globalFeedback, '', false);
        const name = registerForm.querySelector('[name="name"]').value.trim();
        const email = registerForm.querySelector('[name="email"]').value.trim();
        const password = registerForm.querySelector('[name="password"]').value;
        const submitBtn = registerForm.querySelector('button[type="submit"]');

        setBusy(submitBtn, true);
        const { data, error } = await sb.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: getRedirectUrl(),
            data: { full_name: name },
          },
        });
        setBusy(submitBtn, false);

        if (error) {
          setStatus(globalFeedback, formatAuthError(error, 'signup'), true);
        } else if (data?.user && !data?.session) {
          registerForm.reset();
          setStatus(
            globalFeedback,
            `Account created for ${email}. Please check your email inbox and click the confirmation link to activate your account (then you can also register a Passkey).`,
            false
          );
        } else {
          registerForm.reset();
        }
      });
    }

    // 6. PASSWORD RECOVERY REQUEST
    const resetForm = portal.querySelector('[data-auth-form="reset"]');
    if (resetForm) {
      resetForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const fb = resetForm.querySelector('.form-feedback');
        setStatus(fb, '', false);
        const email = resetForm.querySelector('[name="email"]').value.trim();
        const submitBtn = resetForm.querySelector('button[type="submit"]');

        setBusy(submitBtn, true);
        const { error } = await sb.auth.resetPasswordForEmail(email, {
          redirectTo: getRedirectUrl(),
        });
        setBusy(submitBtn, false);

        if (error) {
          setStatus(fb, formatAuthError(error, 'reset'), true);
        } else {
          setStatus(fb, 'Password reset email sent. Please check your inbox and follow the link.', false);
          resetForm.reset();
        }
      });
    }

    // 7. SET NEW PASSWORD AFTER RECOVERY LINK
    const updatePwForm = portal.querySelector('[data-auth-form="update-password"]');
    if (updatePwForm) {
      updatePwForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const fb = updatePwForm.querySelector('.form-feedback');
        const newPassword = updatePwForm.querySelector('[name="password"]').value;
        const { error } = await sb.auth.updateUser({ password: newPassword });
        if (error) {
          setStatus(fb, formatAuthError(error, 'reset'), true);
        } else {
          setStatus(fb, 'Your password has been updated.', false);
          updatePwForm.reset();
          const { data } = await sb.auth.getSession();
          renderPortalState(data?.session?.user || null);
        }
      });
    }

    // 8. SIGN OUT
    const signOutBtn = portal.querySelector('[data-signout-btn]');
    if (signOutBtn) {
      signOutBtn.addEventListener('click', async () => {
        await sb.auth.signOut();
        setStatus(globalFeedback, 'You have been signed out.', false);
      });
    }
  }

  document.addEventListener('DOMContentLoaded', initSupabaseAuth);
})();
