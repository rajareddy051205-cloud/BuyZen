import { openModal, closeModal } from './modal.js';
import { signInUser, signUpUser, signInDemoUser } from '../services/auth.js';
import { syncWithSupabaseUser } from '../services/store.js';
import { toast, escapeHtml } from '../utils/format.js';

export function openAuthModal(defaultTab = 'signin', onSuccess = null) {
  let activeTab = defaultTab;

  function render() {
    openModal(`
      <button class="modal-close" data-modal-close aria-label="Close">×</button>
      <div class="modal-content auth-modal">
        <span class="eyebrow">BUYZEN ACCOUNT · SUPABASE AUTH</span>
        <h2>${activeTab === 'signin' ? 'Welcome back!' : 'Create your Buyzen account'}</h2>
        <p>${activeTab === 'signin'
          ? 'Sign in to sync your wishlist, bag, and order history across sessions.'
          : 'Join Buyzen for faster checkout, saved addresses, and order tracking.'}</p>

        <div class="auth-tabs" role="tablist">
          <button type="button" class="auth-tab ${activeTab === 'signin' ? 'active' : ''}" data-auth-tab="signin">Sign In</button>
          <button type="button" class="auth-tab ${activeTab === 'signup' ? 'active' : ''}" data-auth-tab="signup">Sign Up</button>
        </div>

        <div id="authFeedback" class="auth-feedback" hidden></div>

        <form id="authModalForm" class="auth-form">
          ${activeTab === 'signup' ? `
            <div class="form-field">
              <label for="authName">Full name</label>
              <input id="authName" name="fullName" required placeholder="e.g. Riya Sharma" autocomplete="name">
            </div>
          ` : ''}
          <div class="form-field">
            <label for="authEmail">Email address</label>
            <input id="authEmail" name="email" type="email" required placeholder="you@example.com" autocomplete="email">
          </div>
          <div class="form-field">
            <label for="authPassword">Password</label>
            <input id="authPassword" name="password" type="password" minlength="6" required placeholder="At least 6 characters" autocomplete="${activeTab === 'signin' ? 'current-password' : 'new-password'}">
          </div>
          <button type="submit" class="btn-primary auth-submit" id="authSubmitBtn">
            ${activeTab === 'signin' ? 'Sign In →' : 'Create Account →'}
          </button>
        </form>

        <div class="auth-divider"><span>or test immediately</span></div>

        <button type="button" class="outline-btn demo-login-btn" id="demoLoginBtn">
          ⚡ 1-Click Demo Shopper Login (No password needed)
        </button>
        <p class="auth-note">Demo login lets evaluators test wishlist, checkout, payment, and order history instantly.</p>
      </div>
    `);

    document.querySelectorAll('[data-auth-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeTab = btn.dataset.authTab;
        render();
      });
    });

    const form = document.getElementById('authModalForm');
    const feedback = document.getElementById('authFeedback');
    const submitBtn = document.getElementById('authSubmitBtn');

    function showFeedback(msg, isError = true) {
      feedback.hidden = false;
      feedback.className = `auth-feedback ${isError ? 'is-error' : 'is-success'}`;
      feedback.innerHTML = escapeHtml(msg);
    }

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = Object.fromEntries(new FormData(form));
      submitBtn.disabled = true;
      submitBtn.textContent = activeTab === 'signin' ? 'Signing in…' : 'Creating account…';

      try {
        if (activeTab === 'signin') {
          const user = await signInUser({ email: fd.email, password: fd.password });
          await syncWithSupabaseUser(user);
          closeModal();
          toast(`Welcome back, ${user.fullName}! ♡`, 'success');
          if (onSuccess) onSuccess(user);
        } else {
          const result = await signUpUser({
            fullName: fd.fullName,
            email: fd.email,
            password: fd.password
          });
          if (result.needsEmailConfirmation) {
            showFeedback(result.message, false);
            submitBtn.disabled = false;
            submitBtn.textContent = 'Create Account →';
          } else {
            await syncWithSupabaseUser(result.user);
            closeModal();
            toast(`Welcome to Buyzen, ${result.user.fullName}! ♡`, 'success');
            if (onSuccess) onSuccess(result.user);
          }
        }
      } catch (err) {
        showFeedback(err.message || 'Authentication failed. Please try again.', true);
        submitBtn.disabled = false;
        submitBtn.textContent = activeTab === 'signin' ? 'Sign In →' : 'Create Account →';
      }
    });

    document.getElementById('demoLoginBtn').addEventListener('click', async () => {
      const demoUser = signInDemoUser();
      await syncWithSupabaseUser(demoUser);
      closeModal();
      toast(`Signed in as ${demoUser.fullName} ⚡`, 'success');
      if (onSuccess) onSuccess(demoUser);
    });
  }

  render();
}
