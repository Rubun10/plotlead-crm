(function () {
  const esc = (s) => window.PlotLeadStore.escapeHtml(s);

  function toast(message, type) {
    const container = document.getElementById("toast-container");
    if (!container) return;
    const t = type || "success";
    const icons = {
      success: "fa-circle-check",
      error: "fa-circle-xmark",
      info: "fa-circle-info",
      warning: "fa-triangle-exclamation"
    };
    const el = document.createElement("div");
    el.className = "toast " + t;
    el.innerHTML = `<i class="fa-solid ${icons[t] || icons.info}"></i><span>${esc(message)}</span>`;
    container.appendChild(el);
    setTimeout(() => {
      el.style.opacity = "0";
      el.style.transform = "translateY(8px)";
      el.style.transition = "all 0.2s ease";
      setTimeout(() => el.remove(), 220);
    }, 3400);
  }

  function closeModal() {
    const layer = document.getElementById("modal-root");
    if (layer) layer.innerHTML = "";
  }

  function openModal(opts) {
    const layer = document.getElementById("modal-root");
    if (!layer) return;
    const cls = opts.large ? "modal lg" : "modal";
    layer.innerHTML = `
      <div class="modal-backdrop" id="active-modal-backdrop">
        <div class="${cls}" role="dialog" aria-modal="true" aria-label="${esc(opts.title)}">
          <div class="modal-head">
            <h3>${esc(opts.title)}</h3>
            <button type="button" class="icon-btn" id="modal-close-btn" aria-label="Close modal">
              <i class="fa-solid fa-xmark"></i>
            </button>
          </div>
          <div class="modal-body">${opts.body || ""}</div>
          ${opts.footer !== false ? `<div class="modal-foot">${opts.footer || '<button type="button" class="btn" id="modal-cancel-btn">Close</button>'}</div>` : ""}
        </div>
      </div>
    `;
    const backdrop = document.getElementById("active-modal-backdrop");
    backdrop.addEventListener("click", (e) => {
      if (e.target === backdrop) closeModal();
    });
    const closeBtn = document.getElementById("modal-close-btn");
    if (closeBtn) closeBtn.addEventListener("click", closeModal);
    const cancelBtn = document.getElementById("modal-cancel-btn");
    if (cancelBtn) cancelBtn.addEventListener("click", closeModal);
    if (typeof opts.onMount === "function") opts.onMount(layer);
  }

  function closeDrawer() {
    const layer = document.getElementById("drawer-root");
    if (layer) layer.innerHTML = "";
  }

  function openDrawer(opts) {
    const layer = document.getElementById("drawer-root");
    if (!layer) return;
    layer.innerHTML = `
      <div class="drawer-backdrop" id="active-drawer-backdrop">
        <div class="drawer" role="dialog" aria-modal="true" aria-label="${esc(opts.title)}">
          <div class="modal-head">
            <div>
              <h3>${esc(opts.title)}</h3>
              ${opts.subtitle ? `<small class="text-muted">${esc(opts.subtitle)}</small>` : ""}
            </div>
            <button type="button" class="icon-btn" id="drawer-close-btn" aria-label="Close panel">
              <i class="fa-solid fa-xmark"></i>
            </button>
          </div>
          <div class="modal-body">${opts.body || ""}</div>
          ${opts.footer ? `<div class="modal-foot">${opts.footer}</div>` : ""}
        </div>
      </div>
    `;
    const backdrop = document.getElementById("active-drawer-backdrop");
    backdrop.addEventListener("click", (e) => {
      if (e.target === backdrop) closeDrawer();
    });
    document.getElementById("drawer-close-btn").addEventListener("click", closeDrawer);
    if (typeof opts.onMount === "function") opts.onMount(layer);
  }

  function confirmDialog(title, message, confirmLabel, onConfirm) {
    openModal({
      title,
      body: `<p style="margin:0;color:var(--ink-2);line-height:1.6">${esc(message)}</p>`,
      footer: `
        <button type="button" class="btn" id="confirm-cancel">Cancel</button>
        <button type="button" class="btn danger" id="confirm-ok">${esc(confirmLabel || "Confirm")}</button>
      `,
      onMount: () => {
        document.getElementById("confirm-cancel").onclick = closeModal;
        document.getElementById("confirm-ok").onclick = () => {
          closeModal();
          onConfirm();
        };
      }
    });
  }

  function eventIconMeta(eventName) {
    const map = {
      Lead: { icon: "fa-user-plus", cls: "" },
      Contact: { icon: "fa-phone", cls: "amber" },
      QualifiedLead: { icon: "fa-bullseye", cls: "purple" },
      Schedule: { icon: "fa-location-dot", cls: "" },
      Purchase: { icon: "fa-circle-check", cls: "green" },
      ViewContent: { icon: "fa-eye", cls: "" },
      SubmitApplication: { icon: "fa-file-signature", cls: "purple" },
      CompleteRegistration: { icon: "fa-id-card", cls: "green" }
    };
    return map[eventName] || { icon: "fa-bolt", cls: "" };
  }

  window.PlotLeadUI = {
    toast,
    openModal,
    closeModal,
    openDrawer,
    closeDrawer,
    confirmDialog,
    eventIconMeta
  };
})();
