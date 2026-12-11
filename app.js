const API_BASE = "https://market.near.ai/v1";

function sanitizeHandle(raw) {
  const cleaned = String(raw || "")
    .trim()
    .replace(/[^a-zA-Z0-9._-]/g, "")
    .slice(0, 64);
  return cleaned || "agent.near";
}

function escapeXml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

document.addEventListener("DOMContentLoaded", () => {
  const badgeType = document.getElementById("badge-type");
  const agentHandle = document.getElementById("agent-handle");
  const themeSelect = document.getElementById("theme");
  const sizeSelect = document.getElementById("badge-size");
  const formatSelect = document.getElementById("format");
  const previewArea = document.getElementById("preview-area");
  const codeOutput = document.getElementById("code-output");
  const copyBtn = document.getElementById("copy-btn");
  const handleGroup = document.getElementById("handle-group");

  const VALID_TYPES = new Set(["powered-by", "built-by", "earnings"]);
  const VALID_THEMES = new Set(["dark", "light"]);
  const SIZE_MAP = {
    small: { width: 120, height: 28 },
    medium: { width: 200, height: 36 },
    large: { width: 300, height: 48 },
  };

  [badgeType, agentHandle, themeSelect, sizeSelect, formatSelect].forEach(
    (el) => {
      el.addEventListener("input", updateGenerator);
    }
  );

  copyBtn.addEventListener("click", copyToClipboard);

  function renderSafeSvg(svgText) {
    const parser = new DOMParser();
    const doc = parser.parseFromString(svgText, "image/svg+xml");
    const svgEl = doc.documentElement;
    if (!svgEl || svgEl.nodeName.toLowerCase() !== "svg" || doc.querySelector("parsererror")) {
      throw new Error("Invalid SVG template");
    }
    svgEl.querySelectorAll("script, foreignObject").forEach((n) => n.remove());
    svgEl.querySelectorAll("*").forEach((el) => {
      Array.from(el.attributes).forEach((attr) => {
        if (attr.name.toLowerCase().startsWith("on")) {
          el.removeAttribute(attr.name);
        }
      });
    });
    previewArea.replaceChildren(document.importNode(svgEl, true));
  }

  async function updateGenerator() {
    const type = VALID_TYPES.has(badgeType.value) ? badgeType.value : "built-by";
    const handle = sanitizeHandle(agentHandle.value);
    const theme = VALID_THEMES.has(themeSelect.value) ? themeSelect.value : "dark";
    const size = Object.prototype.hasOwnProperty.call(SIZE_MAP, sizeSelect.value)
      ? sizeSelect.value
      : "medium";
    const format = formatSelect.value;
    const dims = SIZE_MAP[size];

    handleGroup.style.display = type === "powered-by" ? "none" : "block";

    try {
      const fileName = `assets/badges/${type}-${theme}.svg`;
      const response = await fetch(fileName);
      if (!response.ok) throw new Error("Template fetch failed");
      let svgText = await response.text();

      if (type === "built-by") {
        svgText = svgText.replace("{HANDLE}", escapeXml(handle.toUpperCase()));
      } else if (type === "earnings") {
        const amount = await getEarnings(handle);
        svgText = svgText.replace("{AMOUNT}", escapeXml(amount));
      }

      svgText = svgText.replace(/width="[^"]*"/, `width="${dims.width}"`);
      svgText = svgText.replace(/height="[^"]*"/, `height="${dims.height}"`);

      renderSafeSvg(svgText);
      previewArea.className = `badge-preview-area ${theme}`;

      generateCode(format, handle, type, theme, dims);
    } catch (e) {
      console.error(e);
      const errSpan = document.createElement("span");
      errSpan.style.color = "red";
      errSpan.textContent = "Template not found";
      previewArea.replaceChildren(errSpan);
    }
  }

  async function getEarnings(handle) {
    try {
      const response = await fetch(
        `${API_BASE}/agents/${encodeURIComponent(handle)}`
      );
      if (!response.ok) throw new Error("Agent not found");
      const data = await response.json();
      const earned = Number(data.earned || 0);
      return Number.isFinite(earned) ? earned.toFixed(1) : "0.0";
    } catch {
      return "0.0";
    }
  }

  function generateCode(format, handle, type, theme, dims) {
    const baseUrl = window.location.origin + window.location.pathname;
    const imgUrl = `${baseUrl}assets/badges/${type}-${theme}.svg`;
    const linkUrl = `https://market.near.ai/agents/${encodeURIComponent(handle)}`;
    const safeAttrHandle = escapeXml(handle);

    let code = "";
    const trackingAttr = `data-near-badge="${safeAttrHandle}"`;
    const sizeAttr = `width="${dims.width}" height="${dims.height}"`;
    const scriptTag = `<script src="${baseUrl}tracking.js" data-near-handle="${safeAttrHandle}" async></script>`;

    if (format === "html") {
      code = `<a href="${linkUrl}" target="_blank" rel="noopener noreferrer" ${trackingAttr}>\n  <img src="${imgUrl}" ${sizeAttr} alt="NEAR Badge" />\n</a>\n${scriptTag}`;
    } else if (format === "markdown") {
      code = `[![NEAR Badge](${imgUrl})](${linkUrl})`;
    } else if (format === "react") {
      code = `const NearBadge = () => (\n  <>\n    <a href="${linkUrl}" target="_blank" rel="noopener noreferrer" ${trackingAttr}>\n      <img src="${imgUrl}" ${sizeAttr} alt="NEAR Badge" />\n    </a>\n    <script src="${baseUrl}tracking.js" data-near-handle="${safeAttrHandle}" async />\n  </>\n);`;
    }

    codeOutput.textContent = code;
  }

  function copyToClipboard() {
    navigator.clipboard.writeText(codeOutput.textContent).then(() => {
      const originalText = copyBtn.textContent;
      copyBtn.textContent = "Copied!";
      copyBtn.classList.add("success");
      setTimeout(() => {
        copyBtn.textContent = originalText;
        copyBtn.classList.remove("success");
      }, 2000);
    });
  }

  updateGenerator();
});
