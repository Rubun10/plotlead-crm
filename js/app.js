(function () {
  const S = () => window.PlotLeadStore;
  const Core = () => window.PlotLeadViewsCore;
  const Leads = () => window.PlotLeadViewsLeads;
  const Intg = () => window.PlotLeadViewsIntegrations;

  const ROUTES = {
    dashboard: { title: "Dashboard", render: (el, rr, nav) => Core().renderDashboard(el, rr, nav) },
    leads: { title: "All Leads", render: (el, rr) => Leads().renderAllLeads(el, rr) },
    pipeline: { title: "Lead Pipeline", render: (el, rr) => Leads().renderPipeline(el, rr) },
    followups: { title: "Follow-ups", render: (el, rr) => Leads().renderFollowups(el, rr) },
    projects: { title: "Projects", render: (el, rr, nav) => Core().renderProjects(el, rr, nav) },
    analytics: { title: "Analytics", render: (el, rr) => Core().renderAnalytics(el, rr) },
    "meta-ads": { title: "Meta Ads Dataset", render: (el, rr) => Intg().renderMetaAds(el, rr) },
    "google-sheets": { title: "Google Sheets", render: (el, rr) => Intg().renderGoogleSheets(el, rr) },
    "import-export": { title: "Import & Export", render: (el, rr) => Intg().renderImportExport(el, rr) },
    settings: { title: "Settings", render: (el, rr) => Intg().renderSettings(el, rr) }
  };

  let currentRoute = "meta-ads";

  function getRouteFromHash() {
    const h = (window.location.hash || "").replace(/^#\/?/, "").trim();
    return ROUTES[h] ? h : "meta-ads";
  }

  function updateSidebar() {
    const st = S().getState();

    const brandTitle = document.getElementById("sidebar-brand-name");
    const brandTag = document.getElementById("sidebar-brand-tag");
    const userName = document.getElementById("sidebar-user-name");
    const userRole = document.getElementById("sidebar-user-role");
    const avatar = document.getElementById("sidebar-avatar");

    if (brandTitle) brandTitle.textContent = st.settings.companyName || "PlotLead CRM";
    if (brandTag) brandTag.textContent = st.settings.tagline || "Grow · Manage · Close";
    if (userName) userName.textContent = st.settings.adminName || "Admin";
    if (userRole) userRole.textContent = st.settings.adminRole || "Admin";
    if (avatar) {
      const initials = (st.settings.adminName || "A").split(/\s+/).map(p => p[0]).join("").slice(0, 2).toUpperCase();
      avatar.textContent = initials || "A";
    }

    // Active link highlighting
    document.querySelectorAll(".nav a[data-route]").forEach(a => {
      const r = a.dataset.route;
      const isLeadsParent = r === "leads" && !a.classList.contains("sub") && ["leads", "pipeline", "followups"].includes(currentRoute);
      a.classList.toggle("active", r === currentRoute || isLeadsParent);
    });

    // Live badges
    const now = new Date();
    const overdueCount = st.followups.filter(f => !f.completed && new Date(f.dueAt) < now).length;
    const leadsCountEl = document.getElementById("badge-leads");
    const fuBadgeEl = document.getElementById("badge-followups");
    const sheetsBadgeEl = document.getElementById("badge-sheets");
    const metaDotEl = document.getElementById("dot-meta");

    if (leadsCountEl) leadsCountEl.textContent = st.leads.length;
    if (sheetsBadgeEl) sheetsBadgeEl.textContent = (st.sheetConnections || []).length;
    if (fuBadgeEl) {
      if (overdueCount > 0 && st.settings.autoFollowupReminder) {
        fuBadgeEl.textContent = overdueCount;
        fuBadgeEl.style.display = "inline-flex";
      } else {
        fuBadgeEl.style.display = "none";
      }
    }
    if (metaDotEl) {
      metaDotEl.classList.toggle("on", !!st.meta.connected);
      metaDotEl.title = st.meta.connected ? "Meta Connected" : "Not connected";
    }

    document.title = `${ROUTES[currentRoute].title} — ${st.settings.companyName || "PlotLead CRM"}`;
  }

  function closeMobileSidebar() {
    document.getElementById("sidebar").classList.remove("open");
    document.getElementById("sidebar-backdrop").classList.remove("show");
  }

  function toggleMobileSidebar() {
    const sb = document.getElementById("sidebar");
    const bd = document.getElementById("sidebar-backdrop");
    const opening = !sb.classList.contains("open");
    sb.classList.toggle("open", opening);
    bd.classList.toggle("show", opening);
  }

  function renderCurrentView() {
    const main = document.getElementById("main-content");
    if (!main) return;
    const routeDef = ROUTES[currentRoute] || ROUTES["meta-ads"];
    updateSidebar();
    routeDef.render(main, renderCurrentView, navigate);

    main.querySelectorAll("[data-toggle-sidebar]").forEach(btn => {
      btn.onclick = toggleMobileSidebar;
    });
  }

  function navigate(route) {
    if (!ROUTES[route]) return;
    currentRoute = route;
    if (window.location.hash !== "#" + route) {
      window.location.hash = route;
    }
    closeMobileSidebar();
    renderCurrentView();
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  function init() {
    currentRoute = getRouteFromHash();

    document.querySelectorAll(".nav a[data-route]").forEach(a => {
      a.addEventListener("click", (e) => {
        e.preventDefault();
        navigate(a.dataset.route);
      });
    });

    document.getElementById("sidebar-backdrop").addEventListener("click", closeMobileSidebar);

    window.addEventListener("hashchange", () => {
      const next = getRouteFromHash();
      if (next !== currentRoute) {
        currentRoute = next;
        renderCurrentView();
      }
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        window.PlotLeadUI.closeModal();
        window.PlotLeadUI.closeDrawer();
        closeMobileSidebar();
      }
    });

    S().subscribe(() => updateSidebar());
    renderCurrentView();
  }

  document.addEventListener("DOMContentLoaded", init);
})();
