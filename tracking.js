/**
 * NEAR Badge Tracking Utility
 * 2026 Edition - Privacy First (Local CustomEvent, opt-in HTTPS endpoint only)
 */
const NEAR_TRACKER = {
  sanitizeHandle: function (handle) {
    return String(handle || "")
      .trim()
      .replace(/[^a-zA-Z0-9._-]/g, "")
      .slice(0, 64);
  },

  resolveEndpoint: function (scriptEl) {
    if (!scriptEl || !scriptEl.dataset.analyticsUrl) return null;
    try {
      const parsed = new URL(scriptEl.dataset.analyticsUrl, window.location.origin);
      return parsed.protocol === "https:" ? parsed.toString() : null;
    } catch {
      return null;
    }
  },

  emit: function (eventType, handle, endpointUrl) {
    const safeHandle = this.sanitizeHandle(handle);
    if (!safeHandle) return;

    const metadata = {
      agent: safeHandle,
      origin: window.location.origin,
      pathname: window.location.pathname,
      timestamp: new Date().toISOString(),
      type: eventType,
    };

    window.dispatchEvent(
      new CustomEvent("near-badge:event", { detail: metadata })
    );

    if (endpointUrl) {
      fetch(endpointUrl, {
        method: "POST",
        mode: "cors",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(metadata),
        keepalive: true,
      }).catch(() => {});
    }
  },

  init: function (agentHandle, scriptEl) {
    const safeHandle = this.sanitizeHandle(agentHandle);
    if (!safeHandle) return;
    const endpointUrl = this.resolveEndpoint(scriptEl);
    this.emit("impression", safeHandle, endpointUrl);
    this.setupClickListeners(safeHandle, endpointUrl);
  },

  setupClickListeners: function (safeHandle, endpointUrl) {
    document.querySelectorAll("[data-near-badge]").forEach((badge) => {
      if (badge.getAttribute("data-near-badge") !== safeHandle) return;
      badge.addEventListener("click", () => {
        this.emit("click", safeHandle, endpointUrl);
      });
    });
  },
};

const currentScript = document.currentScript;
if (currentScript && currentScript.dataset.nearHandle) {
  NEAR_TRACKER.init(currentScript.dataset.nearHandle, currentScript);
}
