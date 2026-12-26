(function () {
  const STORAGE_KEY = "plotlead_crm_v2";

  const STAGES = [
    { key: "New lead", label: "New lead", color: "#287be8", pill: "new" },
    { key: "Contacted", label: "Contacted", color: "#d4891c", pill: "contacted" },
    { key: "Qualified", label: "Qualified", color: "#7c4ddb", pill: "qualified" },
    { key: "Site visit", label: "Site visit", color: "#0e9aa7", pill: "visit" },
    { key: "Booked", label: "Booked", color: "#087f5b", pill: "booked" },
    { key: "Lost", label: "Lost", color: "#dc5555", pill: "lost" }
  ];

  const SOURCES = ["Meta Ads", "Google Ads", "Website", "Referral", "Walk-in", "WhatsApp"];

  const META_EVENTS = [
    "Lead",
    "Contact",
    "QualifiedLead",
    "Schedule",
    "Purchase",
    "ViewContent",
    "SubmitApplication",
    "CompleteRegistration",
    "CustomEvent"
  ];

  const FOLLOWUP_TYPES = ["Call", "Site visit", "WhatsApp", "Email"];

  function uid(prefix) {
    return prefix + "_" + Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);
  }

  function daysAgoISO(days, hourOffset) {
    const d = new Date();
    d.setDate(d.getDate() - days);
    if (typeof hourOffset === "number") {
      d.setHours(Math.max(0, Math.min(23, hourOffset)), Math.floor(Math.random() * 59), 0, 0);
    }
    return d.toISOString();
  }

  function daysFromNowISO(days, hour) {
    const d = new Date();
    d.setDate(d.getDate() + days);
    d.setHours(hour != null ? hour : 11, 0, 0, 0);
    return d.toISOString().slice(0, 16);
  }

  function defaultSheetColumns() {
    return [
      { crmField: "name", sheetCol: "Buyer Name", enabled: true },
      { crmField: "phone", sheetCol: "Phone Number", enabled: true },
      { crmField: "email", sheetCol: "Email Address", enabled: true },
      { crmField: "project", sheetCol: "Project", enabled: true },
      { crmField: "stage", sheetCol: "Pipeline Stage", enabled: true },
      { crmField: "source", sheetCol: "Lead Source", enabled: true },
      { crmField: "budget", sheetCol: "Budget", enabled: true },
      { crmField: "plotInterest", sheetCol: "Plot Interest", enabled: true },
      { crmField: "createdAt", sheetCol: "Captured Date", enabled: true }
    ];
  }

  function buildSeedData() {
    const projects = [];
    const team = [
      { id: "rep_1", name: "Admin", role: "Admin", email: "" }
    ];
    const leads = [];
    const followups = [];
    const metaEvents = [];

    const stageMapping = [
      { stage: "New lead", eventName: "Lead", enabled: true, includeValue: false },
      { stage: "Contacted", eventName: "Contact", enabled: true, includeValue: false },
      { stage: "Qualified", eventName: "QualifiedLead", enabled: true, includeValue: true },
      { stage: "Site visit", eventName: "Schedule", enabled: true, includeValue: false },
      { stage: "Booked", eventName: "Purchase", enabled: true, includeValue: true },
      { stage: "Lost", eventName: "CustomEvent", enabled: false, includeValue: false }
    ];

    return {
      settings: {
        companyName: "PlotLead CRM",
        tagline: "Grow · Manage · Close",
        adminName: "Admin",
        adminRole: "Admin",
        adminEmail: "",
        currency: "INR",
        timezone: "Asia/Kolkata",
        webhookUrl: "",
        emailAlerts: true,
        autoFollowupReminder: true,
        dateRangeDays: 30
      },
      meta: {
        connected: false,
        accountName: "",
        adAccountId: "",
        datasetId: "",
        accessToken: "",
        testEventCode: "",
        actionSource: "website",
        eventSourceUrl: "",
        apiVersion: "v19.0",
        autoSync: true,
        liveMode: false,
        lastSyncAt: null
      },
      sheetConnections: [],
      sheetHistory: [],
      stageMapping,
      projects,
      team,
      leads,
      followups,
      metaEvents
    };
  }

  let state = loadState();
  const listeners = [];

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.leads) && Array.isArray(parsed.projects)) {
          const seed = buildSeedData();
          const merged = Object.assign({}, seed, parsed, {
            settings: Object.assign({}, seed.settings, parsed.settings || {}),
            meta: Object.assign({}, seed.meta, parsed.meta || {}),
            sheetConnections: Array.isArray(parsed.sheetConnections) ? parsed.sheetConnections : [],
            sheetHistory: Array.isArray(parsed.sheetHistory) ? parsed.sheetHistory : []
          });
          return merged;
        }
      }
    } catch (err) {
      console.warn("Could not read saved state, starting fresh:", err);
    }
    return buildSeedData();
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
      console.warn("Could not persist state:", err);
    }
    listeners.forEach(fn => {
      try { fn(state); } catch (e) { console.error(e); }
    });
  }

  function subscribe(fn) {
    listeners.push(fn);
  }

  function getState() {
    return state;
  }

  function clearAllData() {
    state = buildSeedData();
    saveState();
    return state;
  }

  function clearAllLeads() {
    state.leads = [];
    state.followups = [];
    state.metaEvents = [];
    saveState();
    return state;
  }

  function replaceState(newState) {
    const seed = buildSeedData();
    state = Object.assign({}, seed, newState, {
      settings: Object.assign({}, seed.settings, newState.settings || {}),
      meta: Object.assign({}, seed.meta, newState.meta || {}),
      sheetConnections: Array.isArray(newState.sheetConnections) ? newState.sheetConnections : [],
      sheetHistory: Array.isArray(newState.sheetHistory) ? newState.sheetHistory : []
    });
    saveState();
    return state;
  }

  /* Helpers */
  function escapeHtml(str) {
    if (str == null) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatCurrency(num, compact) {
    const val = Number(num) || 0;
    const cur = state.settings.currency || "INR";
    if (compact) {
      if (cur === "INR") {
        if (Math.abs(val) >= 10000000) return "₹" + (val / 10000000).toFixed(2) + " Cr";
        if (Math.abs(val) >= 100000) return "₹" + (val / 100000).toFixed(1) + " L";
        if (Math.abs(val) >= 1000) return "₹" + (val / 1000).toFixed(0) + "K";
        return "₹" + val.toLocaleString("en-IN");
      }
      if (Math.abs(val) >= 1000000) return "$" + (val / 1000000).toFixed(2) + "M";
      if (Math.abs(val) >= 1000) return "$" + (val / 1000).toFixed(1) + "K";
    }
    try {
      const locale = cur === "INR" ? "en-IN" : "en-US";
      return new Intl.NumberFormat(locale, {
        style: "currency",
        currency: cur,
        maximumFractionDigits: 0
      }).format(val);
    } catch {
      return (cur === "INR" ? "₹" : "$") + Math.round(val).toLocaleString();
    }
  }

  function formatTimeAgo(iso) {
    if (!iso) return "—";
    const d = new Date(iso);
    if (isNaN(d.getTime())) return "—";
    const now = new Date();
    const sameDay = d.toDateString() === now.toDateString();
    const yest = new Date(now);
    yest.setDate(now.getDate() - 1);
    if (sameDay) {
      return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    }
    if (d.toDateString() === yest.toDateString()) {
      return "Yesterday";
    }
    return d.toLocaleDateString([], { month: "short", day: "numeric" });
  }

  function formatDateTime(iso) {
    if (!iso) return "—";
    const d = new Date(iso);
    if (isNaN(d.getTime())) return "—";
    return d.toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
  }

  function getProject(id) {
    return state.projects.find(p => p.id === id) || null;
  }

  function getLead(id) {
    return state.leads.find(l => l.id === id) || null;
  }

  function getRep(id) {
    return state.team.find(t => t.id === id) || state.team[0] || { id: "rep_1", name: state.settings.adminName };
  }

  function getStageMeta(stageKey) {
    return STAGES.find(s => s.key === stageKey) || { key: stageKey, label: stageKey, color: "#718078", pill: "neutral" };
  }

  function filterByRange(items, dateField, rangeDays) {
    if (!rangeDays || rangeDays >= 9999) return items.slice();
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - Number(rangeDays));
    return items.filter(it => {
      const t = new Date(it[dateField || "createdAt"]);
      return !isNaN(t.getTime()) && t >= cutoff;
    });
  }

  /* Simple hash fallback for non-secure contexts (file://) */
  function pseudoHash(input) {
    const str = String(input || "").trim().toLowerCase();
    let h1 = 0xdeadbeef ^ str.length;
    let h2 = 0x41c6ce57 ^ str.length;
    for (let i = 0; i < str.length; i++) {
      const ch = str.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    const hex = (h2 >>> 0).toString(16).padStart(8, "0") + (h1 >>> 0).toString(16).padStart(8, "0");
    return (hex + hex + hex + hex).slice(0, 64);
  }

  async function sha256(str) {
    const normalized = String(str || "").trim().toLowerCase();
    if (!normalized) return "";
    try {
      if (window.crypto && window.crypto.subtle && window.TextEncoder) {
        const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(normalized));
        return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, "0")).join("");
      }
    } catch (e) {
      // Fallback below
    }
    return pseudoHash(normalized);
  }

  function getResolvedEventSourceUrl() {
    const custom = (state.meta.eventSourceUrl || "").trim();
    if (custom) return custom;
    if (window.location && /^https?:$/i.test(window.location.protocol)) {
      return window.location.href;
    }
    return "";
  }

  function buildMetaPayload(eventObj, lead, hashedOverrides) {
    const em = hashedOverrides && hashedOverrides.em !== undefined
      ? hashedOverrides.em
      : (lead && lead.email ? pseudoHash(lead.email) : "");
    const phRaw = lead && lead.phone ? lead.phone.replace(/\D/g, "") : "";
    const ph = hashedOverrides && hashedOverrides.ph !== undefined
      ? hashedOverrides.ph
      : (phRaw ? pseudoHash(phRaw) : "");
    const actionSource = state.meta.actionSource || "website";
    const eventEntry = {
      event_name: eventObj.eventName,
      event_time: Math.floor(new Date(eventObj.createdAt || Date.now()).getTime() / 1000),
      event_id: eventObj.eventId,
      action_source: actionSource,
      user_data: {
        em: em ? [em] : [],
        ph: ph ? [ph] : []
      },
      custom_data: {
        crm_lead_id: eventObj.leadId || "test_event",
        project: eventObj.projectName || "PlotLead CRM",
        currency: state.settings.currency || "INR",
        value: Number(eventObj.value) || 0
      }
    };
    if (actionSource === "website") {
      const resolvedUrl = getResolvedEventSourceUrl();
      if (resolvedUrl) eventEntry.event_source_url = resolvedUrl;
    }
    const payload = { data: [eventEntry] };
    if (state.meta.testEventCode) {
      payload.test_event_code = state.meta.testEventCode;
    }
    return payload;
  }

  async function dispatchMetaEvent(eventObj, lead) {
    const canLiveSend =
      state.meta.liveMode &&
      state.meta.connected &&
      state.meta.datasetId &&
      state.meta.accessToken;

    if (canLiveSend) {
      const emHash = lead && lead.email ? await sha256(lead.email) : "";
      const phDigits = lead && lead.phone ? lead.phone.replace(/\D/g, "") : "";
      const phHash = phDigits ? await sha256(phDigits) : "";
      const payload = buildMetaPayload(eventObj, lead, { em: emHash, ph: phHash });
      const url = `https://graph.facebook.com/${encodeURIComponent(state.meta.apiVersion || "v19.0")}/${encodeURIComponent(state.meta.datasetId)}/events?access_token=${encodeURIComponent(state.meta.accessToken)}`;
      try {
        const res = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok) {
          eventObj.status = "Sent";
          eventObj.httpCode = res.status;
          eventObj.response = JSON.stringify(data);
          eventObj.error = "";
        } else {
          eventObj.status = "Failed";
          eventObj.httpCode = res.status;
          eventObj.error = (data.error && data.error.message) || "Graph API returned HTTP " + res.status;
        }
      } catch (err) {
        eventObj.status = "Failed";
        eventObj.httpCode = 0;
        eventObj.error = "Network/CORS error calling Meta Graph API: " + err.message;
      }
    } else {
      // Simulation mode: succeeds when connected, otherwise small chance of failure to test retry UX
      const succeed = state.meta.connected ? true : Math.random() > 0.15;
      eventObj.status = succeed ? "Sent" : "Failed";
      eventObj.httpCode = succeed ? 200 : 400;
      eventObj.response = succeed ? "events_received: 1 (simulated)" : "";
      eventObj.error = succeed ? "" : "Dataset not connected — connect Meta account or retry in simulation.";
    }

    state.meta.lastSyncAt = new Date().toISOString();
    return eventObj;
  }

  async function fireWebhook(topic, data) {
    const url = (state.settings.webhookUrl || "").trim();
    if (!url) return;
    try {
      await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ event: topic, timestamp: new Date().toISOString(), data })
      });
    } catch (e) {
      console.warn("Webhook failed:", e.message);
    }
  }

  async function triggerStageEvent(lead, stageKey) {
    if (!state.meta.autoSync) return null;
    const mapRow = state.stageMapping.find(m => m.stage === stageKey);
    if (!mapRow || !mapRow.enabled) return null;
    const proj = getProject(lead.projectId);
    const evt = {
      id: uid("evt"),
      leadId: lead.id,
      leadName: lead.name,
      projectName: proj ? proj.code : "Unassigned",
      eventName: mapRow.eventName,
      status: "Pending",
      value: mapRow.includeValue ? Number(lead.budget) || 0 : 0,
      createdAt: new Date().toISOString(),
      httpCode: null,
      response: "",
      eventId: "pl_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 6),
      error: ""
    };
    await dispatchMetaEvent(evt, lead);
    state.metaEvents.unshift(evt);
    saveState();
    fireWebhook("meta.event", evt);
    return evt;
  }

  /* Lead CRUD */
  async function addLead(payload, options) {
    const opts = options || {};
    const lead = {
      id: uid("lead"),
      name: (payload.name || "").trim(),
      phone: (payload.phone || "").trim(),
      email: (payload.email || "").trim(),
      projectId: payload.projectId != null ? payload.projectId : ((state.projects[0] && state.projects[0].id) || ""),
      stage: payload.stage || "New lead",
      source: payload.source || "Meta Ads",
      budget: Number(payload.budget) || 0,
      plotInterest: (payload.plotInterest || "").trim(),
      assignedTo: payload.assignedTo || (state.team[0] && state.team[0].id) || "rep_1",
      sheetId: payload.sheetId || "",
      sheetLabel: payload.sheetLabel || "",
      remarks: (payload.remarks || "").trim(),
      questions: Array.isArray(payload.questions) ? payload.questions : [],
      metaLeadId: (payload.metaLeadId || "").trim(),
      platform: (payload.platform || "").trim(),
      campaignName: (payload.campaignName || "").trim(),
      adName: (payload.adName || "").trim(),
      formName: (payload.formName || "").trim(),
      priority: (payload.priority || "").trim(),
      createdAt: payload.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      notes: payload.noteText
        ? [{ text: payload.noteText, at: new Date().toISOString(), by: state.settings.adminName }]
        : []
    };
    state.leads.unshift(lead);
    saveState();
    fireWebhook("lead.created", lead);
    let evt = null;
    if (opts.fireMeta !== false && state.meta.autoSync) {
      evt = await triggerStageEvent(lead, lead.stage);
    }
    return { lead, evt };
  }

  async function updateLead(id, patch, options) {
    const idx = state.leads.findIndex(l => l.id === id);
    if (idx === -1) return null;
    const prev = state.leads[idx];
    const stageChanged = patch.stage && patch.stage !== prev.stage;
    const updated = Object.assign({}, prev, patch, { updatedAt: new Date().toISOString() });
    if (stageChanged) {
      updated.notes = updated.notes || [];
      updated.notes.unshift({
        text: `Stage moved from ${prev.stage} → ${patch.stage}`,
        at: new Date().toISOString(),
        by: state.settings.adminName
      });
    }
    state.leads[idx] = updated;
    saveState();
    let evt = null;
    if (stageChanged && (!options || options.fireMeta !== false)) {
      evt = await triggerStageEvent(updated, patch.stage);
    }
    return { lead: updated, evt, stageChanged };
  }

  function addLeadNote(id, text) {
    const lead = getLead(id);
    if (!lead || !text.trim()) return;
    lead.notes = lead.notes || [];
    lead.notes.unshift({
      text: text.trim(),
      at: new Date().toISOString(),
      by: state.settings.adminName
    });
    lead.updatedAt = new Date().toISOString();
    saveState();
  }

  function deleteLead(id) {
    state.leads = state.leads.filter(l => l.id !== id);
    state.followups = state.followups.filter(f => f.leadId !== id);
    saveState();
  }

  function bulkDeleteLeads(ids) {
    const set = new Set(ids);
    state.leads = state.leads.filter(l => !set.has(l.id));
    state.followups = state.followups.filter(f => !set.has(f.leadId));
    saveState();
  }

  async function bulkUpdateStage(ids, stage) {
    const results = [];
    for (const id of ids) {
      const r = await updateLead(id, { stage });
      if (r) results.push(r);
    }
    return results;
  }

  function toLocalDateTimeInput(dateObj) {
    const d = dateObj || new Date();
    const pad = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  function todayLocalDateTime(hour, minute) {
    const d = new Date();
    const targetH = hour != null ? hour : Math.min(20, Math.max(10, d.getHours() + 1));
    const targetM = minute != null ? minute : 0;
    d.setHours(targetH, targetM, 0, 0);
    return toLocalDateTimeInput(d);
  }

  /* Project CRUD */
  function addProject(payload) {
    const proj = {
      id: uid("proj"),
      name: payload.name.trim(),
      code: payload.code.trim() || `Project ${String(state.projects.length + 1).padStart(2, "0")}`,
      location: payload.location.trim(),
      totalPlots: Math.max(1, Number(payload.totalPlots) || 1),
      bookedPlots: Math.max(0, Number(payload.bookedPlots) || 0),
      reservedPlots: Math.max(0, Number(payload.reservedPlots) || 0),
      pricePerSqft: Math.max(0, Number(payload.pricePerSqft) || 0),
      avgPlotSqft: Math.max(0, Number(payload.avgPlotSqft) || 1200),
      status: payload.status || "Active",
      reraId: (payload.reraId || "").trim(),
      description: (payload.description || "").trim(),
      image: (payload.image || "").trim()
    };
    state.projects.push(proj);
    saveState();
    return proj;
  }

  function updateProject(id, patch) {
    const idx = state.projects.findIndex(p => p.id === id);
    if (idx === -1) return null;
    state.projects[idx] = Object.assign({}, state.projects[idx], patch);
    saveState();
    return state.projects[idx];
  }

  function deleteProject(id) {
    state.projects = state.projects.filter(p => p.id !== id);
    saveState();
  }

  /* Follow-up CRUD */
  function addFollowup(payload) {
    const fu = {
      id: uid("fu"),
      leadId: payload.leadId,
      title: payload.title.trim(),
      type: payload.type || "Call",
      dueAt: payload.dueAt || todayLocalDateTime(17, 0),
      priority: payload.priority || "Medium",
      assignedTo: payload.assignedTo || (state.team[0] && state.team[0].id) || "rep_1",
      completed: false,
      autoCreated: !!payload.autoCreated,
      notes: (payload.notes || "").trim()
    };
    state.followups.unshift(fu);
    saveState();
    return fu;
  }

  function updateFollowup(id, patch) {
    const idx = state.followups.findIndex(f => f.id === id);
    if (idx === -1) return null;
    state.followups[idx] = Object.assign({}, state.followups[idx], patch);
    saveState();
    return state.followups[idx];
  }

  function createAutoFollowupForLead(lead) {
    if (!lead || !lead.id) return null;
    const hasOpen = state.followups.some(f => f.leadId === lead.id && !f.completed);
    if (hasOpen) return null;
    const remLower = String(lead.remarks || "").toLowerCase();
    let type = "Call";
    if (remLower.includes("visit") || remLower.includes("come") || remLower.includes("show")) {
      type = "Site visit";
    } else if (remLower.includes("whatsapp")) {
      type = "WhatsApp";
    } else if (remLower.includes("email") || remLower.includes("mail")) {
      type = "Email";
    }
    const rawPri = String(lead.priority || "").toLowerCase();
    let priority = "Medium";
    if (rawPri === "high" || rawPri === "hot") priority = "High";
    else if (rawPri === "low" || rawPri === "cold") priority = "Low";
    else if (lead.source === "Meta Ads") priority = "High";

    const fu = {
      id: uid("fu"),
      leadId: lead.id,
      title: `Follow up: ${lead.name}`,
      type,
      dueAt: todayLocalDateTime(17, 0),
      priority,
      assignedTo: lead.assignedTo || (state.team[0] && state.team[0].id) || "rep_1",
      completed: false,
      autoCreated: true,
      notes: lead.remarks ? String(lead.remarks).trim() : `Auto-created on import from ${lead.sheetLabel || lead.source || "Sheet"}.`
    };
    state.followups.unshift(fu);
    return fu;
  }

  function toggleFollowup(id) {
    const fu = state.followups.find(f => f.id === id);
    if (!fu) return null;
    fu.completed = !fu.completed;
    saveState();
    return fu;
  }

  function deleteFollowup(id) {
    state.followups = state.followups.filter(f => f.id !== id);
    saveState();
  }

  function snoozeFollowup(id, days) {
    const fu = state.followups.find(f => f.id === id);
    if (!fu) return null;
    const d = new Date(fu.dueAt || Date.now());
    if (isNaN(d.getTime()) || d < new Date()) {
      d.setTime(Date.now());
    }
    d.setDate(d.getDate() + days);
    fu.dueAt = d.toISOString().slice(0, 16);
    saveState();
    return fu;
  }

  /* Meta Events actions */
  async function sendTestEvent(options) {
    const opts = options || {};
    const evt = {
      id: uid("evt"),
      leadId: opts.leadId || "test_lead",
      leadName: opts.leadName || "Test Buyer (CRM)",
      projectName: opts.projectName || "Test Dataset",
      eventName: opts.eventName || "Lead",
      status: "Pending",
      value: Number(opts.value) || 0,
      createdAt: new Date().toISOString(),
      httpCode: null,
      response: "",
      eventId: "pl_test_" + Date.now().toString(36),
      error: ""
    };
    const fakeLead = { email: (opts.email || "").trim(), phone: (opts.phone || "").trim() };
    await dispatchMetaEvent(evt, fakeLead);
    state.metaEvents.unshift(evt);
    saveState();
    return evt;
  }

  async function retryEvent(eventId) {
    const evt = state.metaEvents.find(e => e.id === eventId);
    if (!evt) return null;
    const lead = getLead(evt.leadId) || { email: "", phone: "" };
    if (state.meta.liveMode && state.meta.connected) {
      await dispatchMetaEvent(evt, lead);
    } else {
      evt.status = "Sent";
      evt.httpCode = 200;
      evt.response = "events_received: 1 (retried)";
      evt.error = "";
      evt.createdAt = new Date().toISOString();
    }
    state.meta.lastSyncAt = new Date().toISOString();
    saveState();
    return evt;
  }

  async function retryAllFailedEvents() {
    const failed = state.metaEvents.filter(e => e.status === "Failed");
    let succeeded = 0;
    for (const evt of failed) {
      const updated = await retryEvent(evt.id);
      if (updated && updated.status === "Sent") succeeded++;
    }
    return { total: failed.length, succeeded };
  }

  /* CSV / Download Helpers */
  function csvCell(val) {
    const s = val == null ? "" : String(val);
    if (/[",\n\r]/.test(s)) {
      return '"' + s.replace(/"/g, '""') + '"';
    }
    return s;
  }

  function downloadFile(filename, content, mimeType) {
    const blob = new Blob([content], { type: mimeType || "text/plain;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function exportCSV(filename, headers, rows) {
    const lines = [headers.map(csvCell).join(",")];
    rows.forEach(r => lines.push(r.map(csvCell).join(",")));
    downloadFile(filename, lines.join("\n"), "text/csv;charset=utf-8;");
  }

  function parseCSV(text) {
    const clean = String(text || "").replace(/^\uFEFF/, "");
    const rows = [];
    let row = [];
    let cur = "";
    let inQuotes = false;
    for (let i = 0; i < clean.length; i++) {
      const ch = clean[i];
      const next = clean[i + 1];
      if (inQuotes) {
        if (ch === '"' && next === '"') {
          cur += '"';
          i++;
        } else if (ch === '"') {
          inQuotes = false;
        } else {
          cur += ch;
        }
      } else {
        if (ch === '"') {
          inQuotes = true;
        } else if (ch === ",") {
          row.push(cur.trim());
          cur = "";
        } else if (ch === "\n" || ch === "\r") {
          if (ch === "\r" && next === "\n") i++;
          row.push(cur.trim());
          if (row.some(cell => cell.length > 0)) rows.push(row);
          row = [];
          cur = "";
        } else {
          cur += ch;
        }
      }
    }
    row.push(cur.trim());
    if (row.some(cell => cell.length > 0)) rows.push(row);
    if (rows.length < 2) return { headers: rows[0] || [], records: [] };

    const rawHeaders = rows[0];
    const maxCols = Math.max.apply(null, rows.map(r => r.length));
    const seen = {};
    const headers = [];
    let extraCount = 0;
    for (let i = 0; i < maxCols; i++) {
      let h = rawHeaders[i] != null ? String(rawHeaders[i]).trim() : "";
      if (!h) {
        extraCount++;
        h = `__extra_${extraCount}`;
      } else if (seen[h]) {
        seen[h]++;
        h = `${h} (${seen[h]})`;
      } else {
        seen[h] = 1;
      }
      headers.push(h);
    }

    const records = rows.slice(1).map(r => {
      const obj = {};
      headers.forEach((h, idx) => { obj[h] = r[idx] != null ? r[idx] : ""; });
      return obj;
    });
    return { headers, records };
  }

  /* Multi Google Sheets Integration */
  function parseGoogleSheetUrl(input) {
    const raw = String(input || "").trim();
    if (!raw) return { spreadsheetId: "", gid: "" };
    // Published CSV URL or standard /d/{id}/...
    const pubMatch = raw.match(/\/spreadsheets\/d\/e\/([a-zA-Z0-9_-]+)/);
    const idMatch = raw.match(/\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/);
    const gidMatch = raw.match(/[?#&]gid=(\d+)/);
    const isPublished = !!pubMatch;
    const spreadsheetId = pubMatch ? pubMatch[1] : (idMatch ? idMatch[1] : (/^[a-zA-Z0-9_-]{20,}$/.test(raw) ? raw : ""));
    const gid = gidMatch ? gidMatch[1] : "";
    return { spreadsheetId, gid, isPublished, raw };
  }

  function buildGoogleSheetCsvUrl(sheet) {
    const parsed = parseGoogleSheetUrl(sheet.url || sheet.spreadsheetId);
    if (!parsed.spreadsheetId) return "";
    const gid = (sheet.gid || parsed.gid || "").trim();
    const tab = (sheet.tabName || "").trim();
    if (parsed.isPublished) {
      let u = `https://docs.google.com/spreadsheets/d/e/${encodeURIComponent(parsed.spreadsheetId)}/pub?output=csv`;
      if (gid) u += `&gid=${encodeURIComponent(gid)}`;
      return u;
    }
    if (tab) {
      return `https://docs.google.com/spreadsheets/d/${encodeURIComponent(parsed.spreadsheetId)}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(tab)}`;
    }
    if (gid) {
      return `https://docs.google.com/spreadsheets/d/${encodeURIComponent(parsed.spreadsheetId)}/export?format=csv&gid=${encodeURIComponent(gid)}`;
    }
    return `https://docs.google.com/spreadsheets/d/${encodeURIComponent(parsed.spreadsheetId)}/export?format=csv`;
  }

  function addSheetConnection(payload) {
    const parsed = parseGoogleSheetUrl(payload.url);
    const sheet = {
      id: uid("sh"),
      label: (payload.label || "Google Sheet").trim(),
      url: (payload.url || "").trim(),
      spreadsheetId: parsed.spreadsheetId,
      isPublished: parsed.isPublished,
      tabName: (payload.tabName || "").trim(),
      gid: (payload.gid || parsed.gid || "").trim(),
      defaultProjectId: payload.defaultProjectId || "",
      defaultSource: payload.defaultSource || "Meta Ads",
      autoSync: !!payload.autoSync,
      enabled: payload.enabled !== false,
      skipDuplicates: payload.skipDuplicates !== false,
      updateExisting: payload.updateExisting !== false,
      autoFollowup: payload.autoFollowup !== false,
      fireMetaOnImport: !!payload.fireMetaOnImport,
      columns: payload.columns || defaultSheetColumns(),
      lastSyncAt: null,
      lastRowCount: 0,
      lastAddedCount: 0,
      lastUpdatedCount: 0,
      lastSkippedCount: 0,
      lastStatus: "Pending",
      lastError: ""
    };
    state.sheetConnections.push(sheet);
    saveState();
    return sheet;
  }

  function updateSheetConnection(id, patch) {
    const idx = state.sheetConnections.findIndex(s => s.id === id);
    if (idx === -1) return null;
    const prevProj = state.sheetConnections[idx].defaultProjectId || "";
    const next = Object.assign({}, state.sheetConnections[idx], patch);
    if (patch.url != null) {
      const parsed = parseGoogleSheetUrl(patch.url);
      next.spreadsheetId = parsed.spreadsheetId;
      next.isPublished = parsed.isPublished;
      if (!patch.gid && parsed.gid) next.gid = parsed.gid;
    }
    state.sheetConnections[idx] = next;
    // Backfill existing leads from this sheet whenever defaultProjectId is set or changed
    if (patch.defaultProjectId !== undefined && patch.defaultProjectId !== prevProj) {
      state.leads.forEach(l => {
        if (l.sheetId === id && (patch.defaultProjectId || !prevProj || l.projectId === prevProj)) {
          l.projectId = patch.defaultProjectId || "";
          l.updatedAt = new Date().toISOString();
        }
      });
    }
    saveState();
    return next;
  }

  function linkSheetToProject(sheetId, projectId) {
    const sh = state.sheetConnections.find(s => s.id === sheetId);
    if (!sh) return 0;
    sh.defaultProjectId = projectId || "";
    let count = 0;
    state.leads.forEach(l => {
      if (l.sheetId === sheetId && l.projectId !== (projectId || "")) {
        l.projectId = projectId || "";
        l.updatedAt = new Date().toISOString();
        count++;
      }
    });
    saveState();
    return count;
  }

  function assignLeadsToProject(leadIds, projectId) {
    const idSet = new Set(leadIds || []);
    let count = 0;
    state.leads.forEach(l => {
      if (idSet.has(l.id) && l.projectId !== (projectId || "")) {
        l.projectId = projectId || "";
        l.updatedAt = new Date().toISOString();
        count++;
      }
    });
    saveState();
    return count;
  }

  function autoLinkLeadsToProject(project) {
    if (!project || !project.id) return 0;
    const nameL = String(project.name || "").toLowerCase().trim();
    const codeL = String(project.code || "").toLowerCase().trim();
    const firstWord = nameL.split(/\s+/)[0] || "";
    const terms = [nameL, codeL].filter(t => t && t.length >= 3);
    if (firstWord.length >= 4 && !terms.includes(firstWord)) terms.push(firstWord);
    if (!terms.length) return 0;

    let count = 0;
    state.leads.forEach(l => {
      if (l.projectId) return;
      const hay = [l.campaignName, l.adName, l.formName, l.sheetLabel, l.remarks].join(" ").toLowerCase();
      if (terms.some(t => hay.includes(t))) {
        l.projectId = project.id;
        l.updatedAt = new Date().toISOString();
        count++;
      }
    });
    if (count) saveState();
    return count;
  }

  function deleteSheetConnection(id) {
    state.sheetConnections = state.sheetConnections.filter(s => s.id !== id);
    saveState();
  }

  function cleanMetaPhone(raw) {
    return String(raw || "").trim().replace(/^p:/i, "").trim();
  }

  function cleanMetaId(raw) {
    return String(raw || "").trim().replace(/^[a-z]+:/i, "").trim();
  }

  function prettifyLabel(str) {
    return String(str || "")
      .replace(/_/g, " ")
      .replace(/\s*\/\s*/g, " / ")
      .replace(/\s+/g, " ")
      .trim();
  }

  const KNOWN_META_COLUMNS = new Set([
    "id", "created_time", "created", "timestamp", "date", "captured date",
    "ad_id", "ad_name", "adset_id", "adset_name",
    "campaign_id", "campaign_name", "campaign",
    "form_id", "form_name", "is_organic", "platform",
    "full_name", "full name", "buyer name", "customer name", "lead name", "name", "buyer", "customer",
    "phone_number", "phone number", "mobile", "phone", "whatsapp", "contact", "number",
    "email", "email address", "mail",
    "lead_status", "stage", "pipeline stage", "status",
    "remarks", "remark", "notes", "note", "comment", "comments", "follow up", "followup",
    "priority",
    "project", "layout", "property", "source", "lead source", "channel",
    "budget", "price", "value", "amount", "plot interest", "plot"
  ]);

  function normalizePhone(phone) {
    const digits = cleanMetaPhone(phone).replace(/\D/g, "");
    return digits.length > 10 ? digits.slice(-10) : digits;
  }

  const EXCLUDED_NAME_HEADERS = new Set([
    "ad_name", "adset_name", "campaign_name", "form_name", "page_name", "sheet_name", "account_name", "ad name", "campaign name", "form name"
  ]);

  function isLikelyQuestionHeader(header) {
    const h = String(header || "").trim();
    if (!h) return false;
    if (h.includes("?") || h.includes("/")) return true;
    const words = h.replace(/[_-]+/g, " ").trim().split(/\s+/);
    return words.length >= 4 || h.length >= 28;
  }

  function pickSheetField(row, keywords) {
    const keys = Object.keys(row);
    for (const kw of keywords) {
      const exact = keys.find(k => k.toLowerCase().trim() === kw);
      if (exact && row[exact] != null && String(row[exact]).trim() !== "") return { key: exact, value: String(row[exact]).trim() };
    }
    const isNameSearch = keywords.includes("name");
    for (const kw of keywords) {
      const partial = keys.find(k => {
        const kl = k.toLowerCase().trim();
        if (k.startsWith("__extra_")) return false;
        if (isLikelyQuestionHeader(k)) return false;
        if (isNameSearch && EXCLUDED_NAME_HEADERS.has(kl)) return false;
        return kl.includes(kw);
      });
      if (partial && row[partial] != null && String(row[partial]).trim() !== "") return { key: partial, value: String(row[partial]).trim() };
    }
    return { key: "", value: "" };
  }

  function pickMappedField(row, sheet, crmField, fallbackKeywords) {
    if (sheet && Array.isArray(sheet.columns)) {
      const mapEntry = sheet.columns.find(c => c.crmField === crmField && c.enabled);
      if (mapEntry && mapEntry.sheetCol) {
        const key = Object.keys(row).find(k => k.toLowerCase().trim() === mapEntry.sheetCol.toLowerCase().trim());
        if (key && row[key] != null && String(row[key]).trim() !== "") return { key, value: String(row[key]).trim() };
      }
    }
    return pickSheetField(row, fallbackKeywords);
  }

  function extractLeadExtras(row, usedKeys) {
    const remarkParts = [];
    let priority = "";
    const questions = [];

    Object.keys(row).forEach(k => {
      const val = row[k] != null ? String(row[k]).trim() : "";
      if (!val) return;
      const lower = k.toLowerCase().trim();
      const baseLower = lower.replace(/\s*\(\d+\)$/, "");

      // Explicit remarks columns + unnamed trailing extra columns (often used for follow-up remarks)
      if (
        baseLower === "remarks" ||
        baseLower === "remark" ||
        baseLower === "notes" ||
        baseLower === "note" ||
        baseLower === "comment" ||
        baseLower === "comments" ||
        k.startsWith("__extra_")
      ) {
        if (!remarkParts.includes(val)) remarkParts.push(val);
        return;
      }

      // Priority column: if it's High/Medium/Low store as priority; if it's free-text sales remark, save it in remarks!
      if (baseLower === "priority") {
        if (/^(high|medium|low|hot|warm|cold)$/i.test(val)) {
          priority = val;
        } else if (!remarkParts.includes(val)) {
          remarkParts.push(val);
        }
        return;
      }

      if (usedKeys.has(k) || KNOWN_META_COLUMNS.has(baseLower)) return;

      // Everything else is a dynamic Form Question (works across any language & changing questions!)
      questions.push({
        question: prettifyLabel(k),
        answer: prettifyLabel(val),
        rawKey: k
      });
    });

    return {
      remarks: remarkParts.join(" | "),
      remarkParts,
      priority,
      questions
    };
  }

  async function importRecordsFromSheet(sheet, records, opts) {
    const options = opts || {};
    const skipDup = options.skipDuplicates != null ? options.skipDuplicates : (sheet.skipDuplicates !== false);
    const updateExisting = options.updateExisting != null ? options.updateExisting : (sheet.updateExisting !== false);
    const autoFollowup = options.autoFollowup != null ? options.autoFollowup : (sheet.autoFollowup !== false);
    const fireMeta = options.fireMeta != null ? options.fireMeta : !!sheet.fireMetaOnImport;

    const leadByPhone = new Map();
    const leadByMetaId = new Map();
    state.leads.forEach(l => {
      const np = normalizePhone(l.phone);
      if (np) leadByPhone.set(np, l);
      if (l.metaLeadId) leadByMetaId.set(l.metaLeadId, l);
    });

    let added = 0;
    let updated = 0;
    let skipped = 0;
    let invalid = 0;
    let followupsCreated = 0;

    for (const r of records) {
      const namePick = pickMappedField(r, sheet, "name", ["full_name", "full name", "buyer name", "customer name", "name", "buyer", "customer", "lead name"]);
      const phonePick = pickMappedField(r, sheet, "phone", ["phone_number", "phone number", "mobile", "phone", "whatsapp", "contact", "number"]);
      const emailPick = pickMappedField(r, sheet, "email", ["email address", "email", "mail"]);
      const projPick = pickMappedField(r, sheet, "project", ["project", "layout", "property"]);
      const campPick = pickSheetField(r, ["campaign_name", "campaign"]);
      const adPick = pickSheetField(r, ["ad_name"]);
      const formPick = pickSheetField(r, ["form_name"]);
      const metaIdPick = pickSheetField(r, ["id"]);
      const stagePick = pickMappedField(r, sheet, "stage", ["pipeline stage", "stage", "lead_status", "status"]);
      const sourcePick = pickMappedField(r, sheet, "source", ["lead source", "source", "channel"]);
      const platPick = pickSheetField(r, ["platform"]);
      const budgetPick = pickMappedField(r, sheet, "budget", ["budget", "price", "value", "amount"]);
      const plotPick = pickMappedField(r, sheet, "plotInterest", ["plot interest", "plot", "size", "sqft", "facing", "requirement", "preferred"]);
      const datePick = pickMappedField(r, sheet, "createdAt", ["created_time", "captured date", "created", "timestamp", "date"]);

      const name = namePick.value;
      const phone = cleanMetaPhone(phonePick.value);
      const email = emailPick.value;
      const metaLeadId = metaIdPick.value ? cleanMetaId(metaIdPick.value) : "";
      const platformRaw = platPick.value.toLowerCase();
      const platform = platformRaw === "fb" ? "Facebook" : platformRaw === "ig" ? "Instagram" : platPick.value;

      if (!name && !phone) {
        invalid++;
        continue;
      }

      const usedKeys = new Set(
        [namePick.key, phonePick.key, emailPick.key, projPick.key, stagePick.key, sourcePick.key, budgetPick.key, plotPick.key, datePick.key]
          .filter(Boolean)
      );
      const extras = extractLeadExtras(r, usedKeys);

      const normPhone = normalizePhone(phone);
      const existing = (metaLeadId && leadByMetaId.get(metaLeadId)) || (normPhone && leadByPhone.get(normPhone)) || null;

      if (existing) {
        if (updateExisting) {
          let changed = false;
          if (email && !existing.email) { existing.email = email; changed = true; }
          if (metaLeadId && !existing.metaLeadId) { existing.metaLeadId = metaLeadId; changed = true; }
          if (platform && !existing.platform) { existing.platform = platform; changed = true; }
          if (campPick.value && !existing.campaignName) { existing.campaignName = campPick.value; changed = true; }
          if (adPick.value && !existing.adName) { existing.adName = adPick.value; changed = true; }
          if (formPick.value && !existing.formName) { existing.formName = formPick.value; changed = true; }
          if (extras.priority && !existing.priority) { existing.priority = extras.priority; changed = true; }
          if (!existing.projectId) {
            let matchProjId = sheet.defaultProjectId || "";
            const matchTxt = (projPick.value || campPick.value || sheet.label || "").toLowerCase();
            if (!matchProjId && matchTxt) {
              const found = state.projects.find(p => {
                const pn = p.name.toLowerCase().trim();
                const pc = p.code.toLowerCase().trim();
                return (pn && (pn.includes(matchTxt) || matchTxt.includes(pn))) || (pc && pc === matchTxt);
              });
              if (found) matchProjId = found.id;
            }
            if (matchProjId) {
              existing.projectId = matchProjId;
              changed = true;
            }
          }
          if (extras.questions.length) {
            const existingQs = Array.isArray(existing.questions) ? existing.questions.slice() : [];
            let qChanged = false;
            extras.questions.forEach(newQ => {
              const qi = existingQs.findIndex(oldQ => oldQ.rawKey === newQ.rawKey);
              if (qi === -1) {
                existingQs.push(newQ);
                qChanged = true;
              } else if (existingQs[qi].answer !== newQ.answer) {
                existingQs[qi] = newQ;
                qChanged = true;
              }
            });
            if (qChanged) {
              existing.questions = existingQs;
              changed = true;
            }
          }
          if (extras.remarks && existing.remarks !== extras.remarks) {
            existing.remarks = extras.remarks;
            existing.notes = existing.notes || [];
            const noteText = `Sheet remark (${sheet.label}): ${extras.remarks}`;
            if (!existing.notes.some(n => n.text === noteText)) {
              existing.notes.unshift({ text: noteText, at: new Date().toISOString(), by: "Google Sheet Sync" });
            }
            changed = true;
          }
          if (changed) {
            existing.updatedAt = new Date().toISOString();
            updated++;
          } else {
            skipped++;
          }
        } else if (skipDup) {
          skipped++;
        }
        continue;
      }

      let projectId = sheet.defaultProjectId || "";
      const projectMatchText = projPick.value || campPick.value;
      if (!projectId && projectMatchText) {
        const lower = projectMatchText.toLowerCase();
        const found = state.projects.find(p =>
          p.name.toLowerCase().includes(lower) ||
          lower.includes(p.name.toLowerCase()) ||
          p.code.toLowerCase() === lower
        );
        if (found) projectId = found.id;
      }

      let createdAt = new Date().toISOString();
      if (datePick.value) {
        const parsedDate = new Date(datePick.value);
        if (!isNaN(parsedDate.getTime())) createdAt = parsedDate.toISOString();
      }

      // Map Meta's CREATED status cleanly to "New lead"
      const stageStr = String(stagePick.value || "").toLowerCase().trim();
      const stageMatch = STAGES.find(s => s.key.toLowerCase() === stageStr);
      const stage = stageMatch ? stageMatch.key : "New lead";
      const budgetNum = Number(String(budgetPick.value || "").replace(/[^\d.]/g, "")) || 0;

      const source = sourcePick.value || (platform ? "Meta Ads" : (sheet.defaultSource || "Meta Ads"));
      const notes = [];
      if (extras.remarks) {
        notes.push({ text: `Remarks: ${extras.remarks}`, at: createdAt, by: sheet.label });
      }
      notes.push({
        text: `Imported from Google Sheet: ${sheet.label}` + (campPick.value ? ` · Campaign: ${campPick.value}` : ""),
        at: new Date().toISOString(),
        by: "Google Sheet Sync"
      });

      const leadObj = {
        id: uid("lead"),
        name: name || ("Lead " + (normPhone || "").slice(-4)),
        phone: phone || "—",
        email: email || "",
        projectId,
        stage,
        source,
        budget: budgetNum,
        plotInterest: plotPick.value || "",
        assignedTo: (state.team[0] && state.team[0].id) || "rep_1",
        sheetId: sheet.id,
        sheetLabel: sheet.label,
        remarks: extras.remarks,
        questions: extras.questions,
        metaLeadId,
        platform,
        campaignName: campPick.value || "",
        adName: adPick.value || "",
        formName: formPick.value || "",
        priority: extras.priority || "",
        createdAt,
        updatedAt: new Date().toISOString(),
        notes
      };

      state.leads.unshift(leadObj);
      if (normPhone) leadByPhone.set(normPhone, leadObj);
      if (metaLeadId) leadByMetaId.set(metaLeadId, leadObj);
      if (autoFollowup) {
        const fu = createAutoFollowupForLead(leadObj);
        if (fu) followupsCreated++;
      }
      if (fireMeta && state.meta.autoSync) {
        await triggerStageEvent(leadObj, leadObj.stage);
      }
      added++;
    }

    const nowIso = new Date().toISOString();
    sheet.lastSyncAt = nowIso;
    sheet.lastRowCount = records.length;
    sheet.lastAddedCount = added;
    sheet.lastUpdatedCount = updated;
    sheet.lastSkippedCount = skipped;
    sheet.lastStatus = "Synced";
    sheet.lastError = "";

    state.sheetHistory.unshift({
      id: uid("shlog"),
      sheetId: sheet.id,
      sheetLabel: sheet.label,
      at: nowIso,
      rows: records.length,
      added,
      updated,
      skipped,
      followupsCreated,
      status: options.method === "csv" ? "CSV Imported" : "Synced",
      note: `${added} new, ${updated} updated, ${skipped} unchanged` + (followupsCreated ? `, ${followupsCreated} follow-ups set` : "") + (invalid ? `, ${invalid} blank` : "")
    });
    if (state.sheetHistory.length > 50) state.sheetHistory = state.sheetHistory.slice(0, 50);
    saveState();

    return { added, updated, skipped, invalid, followupsCreated, total: records.length };
  }

  function gvizCellToString(cell) {
    if (!cell) return "";
    if (cell.f != null && String(cell.f) !== "") return String(cell.f).trim();
    const v = cell.v;
    if (v == null) return "";
    if (typeof v === "string") {
      const dm = v.match(/^Date\((\d+),(\d+),(\d+)(?:,(\d+),(\d+),(\d+))?\)$/);
      if (dm) {
        const d = new Date(
          Number(dm[1]),
          Number(dm[2]),
          Number(dm[3]),
          Number(dm[4] || 0),
          Number(dm[5] || 0),
          Number(dm[6] || 0)
        );
        if (!isNaN(d.getTime())) return d.toISOString();
      }
      return v.trim();
    }
    return String(v).trim();
  }

  function gvizTableToParsed(table) {
    if (!table || !Array.isArray(table.rows) || !table.rows.length) {
      return { headers: [], records: [] };
    }
    const cols = Array.isArray(table.cols) ? table.cols : [];
    const hasColLabels = Number(table.parsedNumHeaders || 0) > 0 && cols.some(c => c && c.label && String(c.label).trim() !== "");

    let rawHeaders;
    let dataRows;
    if (hasColLabels) {
      rawHeaders = cols.map(c => (c && c.label ? String(c.label).trim() : ""));
      dataRows = table.rows;
    } else {
      rawHeaders = (table.rows[0].c || []).map(gvizCellToString);
      dataRows = table.rows.slice(1);
    }

    const rowArrays = dataRows
      .map(r => (r && Array.isArray(r.c) ? r.c.map(gvizCellToString) : []))
      .filter(arr => arr.some(v => v.length > 0));

    const maxCols = Math.max(
      rawHeaders.length,
      cols.length,
      rowArrays.reduce((m, a) => Math.max(m, a.length), 0)
    );

    const seen = {};
    const headers = [];
    let extraCount = 0;
    for (let i = 0; i < maxCols; i++) {
      let h = rawHeaders[i] != null ? String(rawHeaders[i]).trim() : "";
      if (!h) {
        extraCount++;
        h = `__extra_${extraCount}`;
      } else if (seen[h]) {
        seen[h]++;
        h = `${h} (${seen[h]})`;
      } else {
        seen[h] = 1;
      }
      headers.push(h);
    }

    const records = rowArrays.map(arr => {
      const obj = {};
      headers.forEach((h, idx) => { obj[h] = arr[idx] != null ? arr[idx] : ""; });
      return obj;
    });

    return { headers, records };
  }

  function fetchGoogleSheetViaJSONP(spreadsheetId, opts) {
    const o = opts || {};
    return new Promise((resolve, reject) => {
      const cbName = "__plotlead_gviz_" + Date.now() + "_" + Math.floor(Math.random() * 100000);
      let settled = false;
      const script = document.createElement("script");

      function cleanup() {
        try { delete window[cbName]; } catch { window[cbName] = undefined; }
        if (script && script.parentNode) script.parentNode.removeChild(script);
      }

      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        cleanup();
        reject(new Error("Timed out connecting to Google Sheets. Check your internet connection and sharing settings."));
      }, 15000);

      window[cbName] = function (payload) {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        cleanup();
        if (!payload || payload.status === "error") {
          const msg = (payload && payload.errors && payload.errors[0] && (payload.errors[0].detailed_message || payload.errors[0].message)) || "Google Sheets returned an error.";
          reject(new Error(msg));
          return;
        }
        resolve(gvizTableToParsed(payload.table));
      };

      script.onerror = function () {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        cleanup();
        reject(new Error('Could not load Google Sheet. Make sure sharing is set to "Anyone with the link → Viewer" (not Restricted).'));
      };

      let url = `https://docs.google.com/spreadsheets/d/${encodeURIComponent(spreadsheetId)}/gviz/tq?tqx=out:json;responseHandler:${cbName}`;
      if (o.tabName) {
        url += `&sheet=${encodeURIComponent(o.tabName)}`;
      } else if (o.gid) {
        url += `&gid=${encodeURIComponent(o.gid)}`;
      }
      url += `&_t=${Date.now()}`;
      script.src = url;
      document.head.appendChild(script);
    });
  }

  function buildGvizCsvUrl(sheet) {
    const parsed = parseGoogleSheetUrl(sheet.url || sheet.spreadsheetId);
    if (!parsed.spreadsheetId) return "";
    const gid = (sheet.gid || parsed.gid || "").trim();
    const tab = (sheet.tabName || "").trim();
    if (parsed.isPublished) {
      let u = `https://docs.google.com/spreadsheets/d/e/${encodeURIComponent(parsed.spreadsheetId)}/pub?output=csv`;
      if (gid) u += `&gid=${encodeURIComponent(gid)}`;
      return u;
    }
    let u = `https://docs.google.com/spreadsheets/d/${encodeURIComponent(parsed.spreadsheetId)}/gviz/tq?tqx=out:csv`;
    if (tab) u += `&sheet=${encodeURIComponent(tab)}`;
    else if (gid) u += `&gid=${encodeURIComponent(gid)}`;
    return u;
  }

  async function fetchSheetData(sheetLike) {
    const parsed = parseGoogleSheetUrl(sheetLike.url || sheetLike.spreadsheetId);
    if (!parsed.spreadsheetId) {
      throw new Error("Invalid Google Sheet URL or Spreadsheet ID.");
    }
    const gid = (sheetLike.gid || parsed.gid || "").trim();
    const tabName = (sheetLike.tabName || "").trim();

    // Strategy 1: JSONP (works on file://, http://localhost, and https:// with zero CORS errors!)
    if (!parsed.isPublished) {
      try {
        return await fetchGoogleSheetViaJSONP(parsed.spreadsheetId, { gid, tabName });
      } catch (jsonpErr) {
        // Strategy 2: Fallback to gviz CSV fetch (works on http/https origins)
        const csvUrl = buildGvizCsvUrl(sheetLike);
        if (csvUrl && /^https?:$/i.test(window.location.protocol)) {
          try {
            const res = await fetch(csvUrl + (csvUrl.includes("?") ? "&" : "?") + "_t=" + Date.now(), { cache: "no-store" });
            if (res.ok) {
              const text = await res.text();
              if (!/<!doctype html|<html/i.test(text.slice(0, 200))) {
                return parseCSV(text);
              }
            }
          } catch (_) {
            // Fall through to original JSONP error
          }
        }
        throw jsonpErr;
      }
    }

    // Published-to-web URL (/d/e/...)
    const pubUrl = buildGvizCsvUrl(sheetLike) + "&_t=" + Date.now();
    const res = await fetch(pubUrl, { cache: "no-store" });
    if (!res.ok) {
      throw new Error(`Google returned HTTP ${res.status}. Verify the sheet is published to web as CSV.`);
    }
    const text = await res.text();
    if (/<!doctype html|<html/i.test(text.slice(0, 200))) {
      throw new Error("Sheet returned an HTML login page instead of CSV. Use Publish to web → CSV.");
    }
    return parseCSV(text);
  }

  async function testGoogleSheetConnection(sheetLike) {
    const data = await fetchSheetData(sheetLike);
    return {
      headers: data.headers.filter(h => !h.startsWith("__extra_")),
      rowCount: data.records.length,
      sample: data.records[0] || null
    };
  }

  async function syncGoogleSheet(sheetId, opts) {
    const sheet = state.sheetConnections.find(s => s.id === sheetId);
    if (!sheet) throw new Error("Sheet connection not found.");

    try {
      const parsed = await fetchSheetData(sheet);
      if (!parsed.records.length) {
        throw new Error("Sheet connected successfully, but no lead rows were found.");
      }
      return await importRecordsFromSheet(sheet, parsed.records, Object.assign({ method: "live" }, opts || {}));
    } catch (err) {
      sheet.lastStatus = "Error";
      sheet.lastError = err.message || "Could not fetch Google Sheet.";
      state.sheetHistory.unshift({
        id: uid("shlog"),
        sheetId: sheet.id,
        sheetLabel: sheet.label,
        at: new Date().toISOString(),
        rows: 0,
        added: 0,
        updated: 0,
        skipped: 0,
        status: "Failed",
        note: sheet.lastError
      });
      saveState();
      throw err;
    }
  }

  async function syncAllGoogleSheets() {
    const active = state.sheetConnections.filter(s => s.enabled !== false);
    const summary = { sheets: active.length, succeeded: 0, failed: 0, added: 0, updated: 0, skipped: 0, errors: [] };
    for (const s of active) {
      try {
        const res = await syncGoogleSheet(s.id);
        summary.succeeded++;
        summary.added += res.added || 0;
        summary.updated += res.updated || 0;
        summary.skipped += res.skipped || 0;
      } catch (err) {
        summary.failed++;
        summary.errors.push(`${s.label}: ${err.message}`);
      }
    }
    return summary;
  }

  window.PlotLeadStore = {
    STAGES,
    SOURCES,
    META_EVENTS,
    FOLLOWUP_TYPES,
    uid,
    getState,
    saveState,
    subscribe,
    clearAllData,
    clearAllLeads,
    resetDemoData: clearAllData,
    replaceState,
    escapeHtml,
    formatCurrency,
    formatTimeAgo,
    formatDateTime,
    getProject,
    getLead,
    getRep,
    getStageMeta,
    filterByRange,
    sha256,
    buildMetaPayload,
    addLead,
    updateLead,
    addLeadNote,
    deleteLead,
    bulkDeleteLeads,
    bulkUpdateStage,
    addProject,
    updateProject,
    deleteProject,
    addFollowup,
    updateFollowup,
    createAutoFollowupForLead,
    toLocalDateTimeInput,
    todayLocalDateTime,
    toggleFollowup,
    deleteFollowup,
    snoozeFollowup,
    sendTestEvent,
    retryEvent,
    retryAllFailedEvents,
    defaultSheetColumns,
    parseGoogleSheetUrl,
    buildGoogleSheetCsvUrl,
    addSheetConnection,
    updateSheetConnection,
    deleteSheetConnection,
    linkSheetToProject,
    assignLeadsToProject,
    autoLinkLeadsToProject,
    importRecordsFromSheet,
    testGoogleSheetConnection,
    syncGoogleSheet,
    syncAllGoogleSheets,
    gvizTableToParsed,
    cleanMetaPhone,
    extractLeadExtras,
    exportCSV,
    downloadFile,
    parseCSV
  };
})();
