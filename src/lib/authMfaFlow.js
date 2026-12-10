// MFA sign-in flow helpers used by auth components.
// Wraps the Base44 SDK + authMfa.js helpers to provide a clean API for the UI.

import { base44 } from "@/api/base44Client";
import { getAppParams } from "@/lib/app-params";
import { continueMfa, loginWithGoogle as loginWithGoogleMfa } from "@/lib/authMfa";

// ---- App info (login options for the /mfa page) ----

export async function loadSignInOptions() {
  const { appId } = getAppParams();
  if (!appId) return {};
  const response = await fetch(`/api/apps/public/login-info/by-id/${appId}`);
  if (!response.ok) return {};
  return response.json();
}

// ---- Provider sign-in ----

// provider: "google" | "microsoft" | "facebook" | "apple" | "sso"
// options: { manage: true } when signing in to manage MFA factors
export async function signInWithProvider(provider, returnTo, options = {}) {
  if (options.manage) {
    // A management sign-in passes through the MFA page, not the app returnTo.
    const url = new URL("/mfa", window.location.origin);
    url.search = new URLSearchParams({ oauth_start: provider, from_url: returnTo ?? "/" });
    window.location.assign(url.href);
    return;
  }
  return loginWithGoogleMfa(returnTo ?? "/");
}

// ---- MFA session factory ----

// Builds a session object from the mfa_required challenge returned by loginWithMfa.
// session.verify / session.sendSignInCode etc. are methods used by MfaFlow, MfaManage, MfaMethodSetup.
export function mfaSession(challenge) {
  const { appId } = getAppParams();
  const token = challenge.mfa_session_token;

  async function mfaPost(suffix, body) {
    if (!/^[a-f0-9]{24}$/i.test(appId)) throw new Error("Invalid app ID");
    const response = await fetch(`/api/apps/${appId}/auth/mfa/${suffix}`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify(body),
    });
    const result = await response.json();
    if (!response.ok) {
      const err = new Error(result.error?.message || result.detail || "MFA error");
      if (result.error?.code === "mfa_session_expired" || response.status === 401) {
        err.mustSignInAgain = true;
      }
      throw err;
    }
    return result;
  }

  return {
    // Verify a code from the enrolled method and finish sign-in (or enter management).
    verify(code, method, rememberDevice = false) {
      return mfaPost("verify", { code, method, remember_device: rememberDevice });
    },

    // Send a sign-in code via SMS.
    sendSignInCode() {
      return mfaPost("send-sign-in-code", {});
    },

    // Start authenticator app setup: returns { qr_code, secret_formatted }.
    setupAuthenticator() {
      return mfaPost("setup-authenticator", {});
    },

    // Send a verification code to a phone number for SMS setup.
    sendPhoneCode(phone) {
      return mfaPost("send-phone-code", { phone });
    },

    // Confirm an authenticator app code after setup.
    confirmAuthenticator(code) {
      return mfaPost("confirm-authenticator", { code });
    },

    // Confirm a phone code after SMS setup.
    confirmPhone(code) {
      return mfaPost("confirm-phone", { code });
    },

    // Get the current MFA status (enrolled methods, phone hint).
    status() {
      return mfaPost("status", {});
    },

    // Send a proof code to disable a method.
    sendProofCode() {
      return mfaPost("send-proof-code", {});
    },

    // Remove (disable) a method after proving it with a code.
    removeMethod(method, code, proofMethod) {
      return mfaPost("remove-method", { method, code, proof_method: proofMethod });
    },

    // Forget all remembered devices for this account.
    forgetDevices(code, method) {
      return mfaPost("forget-devices", { code, method });
    },
  };
}

// ---- Finish sign-in ----

// Called after MFA verification succeeds; sets the token and hard-redirects.
export function finishSignIn(accessToken, returnTo) {
  base44.auth.setToken(accessToken);
  window.location.href = returnTo ?? "/";
}

// ---- Resume an in-progress MFA handoff ----

// The /mfa page calls this on mount: reads the PKCE verifier from sessionStorage
// and exchanges the mfa_code from the URL for a session token.
export async function resumeMfa() {
  const params = new URLSearchParams(window.location.search);
  const mfaCode = params.get("mfa_code");
  if (!mfaCode) return null;

  const { appId } = getAppParams();
  if (!appId || !/^[a-f0-9]{24}$/i.test(appId)) return null;

  const verifierKey = `app-mfa-pkce:${appId}`;
  const verifier = sessionStorage.getItem(verifierKey);
  if (!verifier) return null;
  sessionStorage.removeItem(verifierKey);

  const response = await fetch(`/api/apps/${appId}/auth/mfa/resume`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ mfa_code: mfaCode, code_verifier: verifier }),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error?.message || result.detail || "Could not resume MFA");
  return result;
}

// ---- Management sign-in ----

// The /mfa page's ConfirmIdentity form calls this to start a management session.
export async function signInToManageMfa(email, password) {
  const { appId } = getAppParams();
  if (!appId || !/^[a-f0-9]{24}$/i.test(appId)) throw new Error("Invalid app ID");
  const response = await fetch(`/api/apps/${appId}/auth/mfa/sign-in-to-manage`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error?.message || result.detail || "Sign-in failed");
  return result;
}
