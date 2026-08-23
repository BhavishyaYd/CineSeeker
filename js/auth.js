// js/auth.js
// Handles user accounts via Supabase Auth, and renders the account button /
// sign-in modal into any header that has a [data-auth-slot] element.
import { isSupabaseConfigured, supabase } from "./supabaseClient.js";
import { renderToast } from "./components.js";

let currentUser = null;
let initialized = false;

export function getCurrentUser() {
  return currentUser;
}

function dispatchAuthChanged() {
  window.dispatchEvent(new CustomEvent("cineseeker:auth-changed", { detail: { user: currentUser } }));
}

function renderAuthSlots() {
  document.querySelectorAll("[data-auth-slot]").forEach((slot) => {
    if (currentUser) {
      slot.innerHTML = `
        <button class="button button--secondary" type="button" data-account-button title="${currentUser.email}">
          ${currentUser.email.split("@")[0]}
        </button>
      `;
      slot.querySelector("[data-account-button]")?.addEventListener("click", handleSignOutClick);
    } else {
      slot.innerHTML = `
        <button class="button button--secondary" type="button" data-signin-button>Sign In</button>
      `;
      slot.querySelector("[data-signin-button]")?.addEventListener("click", () => openAuthModal("signin"));
    }
  });
}

async function handleSignOutClick() {
  if (!confirm(`Sign out of ${currentUser?.email}?`)) return;
  await supabase.auth.signOut();
  renderToast("Signed out", "info");
}

function closeModal(modal) {
  modal.remove();
}

function openAuthModal(initialMode = "signin") {
  if (!isSupabaseConfigured) {
    renderToast("Accounts aren't configured yet — add your Supabase keys in js/config.js", "error");
    return;
  }

  let mode = initialMode;

  const modal = document.createElement("div");
  modal.className = "modal";

  function draw() {
    modal.innerHTML = `
      <div class="modal__content" role="dialog" aria-modal="true" aria-label="${mode === "signin" ? "Sign in" : "Create account"}">
        <div class="modal__header">
          <strong>${mode === "signin" ? "Sign In" : "Create Account"}</strong>
          <button class="button button--ghost" type="button" data-close-modal>Close</button>
        </div>
        <form class="auth-form" data-auth-form novalidate>
          <label class="auth-form__field">
            <span>Email</span>
            <input type="email" name="email" required autocomplete="email" />
          </label>
          <label class="auth-form__field">
            <span>Password</span>
            <input type="password" name="password" required minlength="6" autocomplete="${mode === "signin" ? "current-password" : "new-password"}" />
          </label>
          <p class="auth-form__error" data-auth-error hidden></p>
          <button class="button button--primary" type="submit" data-auth-submit>${mode === "signin" ? "Sign In" : "Create Account"}</button>
          <button class="button button--ghost" type="button" data-auth-switch>
            ${mode === "signin" ? "Need an account? Sign up" : "Already have an account? Sign in"}
          </button>
        </form>
      </div>
    `;

    modal.querySelector("[data-close-modal]")?.addEventListener("click", () => closeModal(modal));
    modal.querySelector("[data-auth-switch]")?.addEventListener("click", () => {
      mode = mode === "signin" ? "signup" : "signin";
      draw();
    });

    modal.querySelector("[data-auth-form]")?.addEventListener("submit", async (event) => {
      event.preventDefault();
      const form = event.target;
      const email = form.email.value.trim();
      const password = form.password.value;
      const errorEl = modal.querySelector("[data-auth-error]");
      const submitButton = modal.querySelector("[data-auth-submit]");
      errorEl.hidden = true;
      submitButton.disabled = true;
      submitButton.textContent = "Please wait…";

      try {
        if (mode === "signin") {
          const { error } = await supabase.auth.signInWithPassword({ email, password });
          if (error) throw error;
          renderToast("Signed in", "success");
          closeModal(modal);
        } else {
          const { error } = await supabase.auth.signUp({ email, password });
          if (error) throw error;
          renderToast("Account created — check your email to confirm, then sign in.", "success");
          mode = "signin";
          draw();
        }
      } catch (error) {
        errorEl.textContent = error.message || "Something went wrong. Please try again.";
        errorEl.hidden = false;
        submitButton.disabled = false;
        submitButton.textContent = mode === "signin" ? "Sign In" : "Create Account";
      }
    });
  }

  draw();
  document.body.appendChild(modal);
  modal.addEventListener("click", (event) => {
    if (event.target === modal) closeModal(modal);
  });
}

export async function initAuthUI() {
  renderAuthSlots();

  if (!isSupabaseConfigured) {
    return;
  }

  const { data } = await supabase.auth.getSession();
  currentUser = data?.session?.user ?? null;
  renderAuthSlots();
  dispatchAuthChanged();

  if (!initialized) {
    initialized = true;
    supabase.auth.onAuthStateChange((_event, session) => {
      currentUser = session?.user ?? null;
      renderAuthSlots();
      dispatchAuthChanged();
    });
  }
}
