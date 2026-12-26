(function () {
  const S = () => window.PlotLeadStore;
  const UI = () => window.PlotLeadUI;
  const esc = (v) => S().escapeHtml(v);

  const metaFilter = {
    eventType: "all",
    status: "all",
    search: "",
    showLimit: 12
  };

  let settingsTab = "workspace";
  let importPreview = null;

  /* 1. Meta Ads Dataset */
  function openMetaConnectModal(onDone) {
    const store = S();
    const m = store.getState().meta;
    UI().openModal({
      title: m.connected ? "Meta Business Connection Settings" : "Connect Meta Business Account",
      body: `
        <div class="mapping-note" style="margin-top:0;margin-bottom:14px">
          <i class="fa-solid fa-circle-info"></i>
          <span>Keep <b>Live Graph API Mode</b> off for safe in-browser simulation, or enable it with your Dataset ID & Conversions API access token to send direct requests.</span>
        </div>
        <div class="form-grid">
          <div class="form-field">
            <label for="mc-acc-name">Business / Account Name</label>
            <input class="input" id="mc-acc-name" value="${esc(m.accountName || "")}" placeholder="Enter your business name" />
          </div>
          <div class="form-field">
            <label for="mc-ad-id">Ad Account ID</label>
            <input class="input" id="mc-ad-id" value="${esc(m.adAccountId || "")}" placeholder="act_XXXXXXXXXXXX" />
          </div>
          <div class="form-field">
            <label for="mc-dataset">Dataset / Pixel ID *</label>
            <input class="input" id="mc-dataset" value="${esc(m.datasetId || "")}" placeholder="Enter your Dataset ID" />
          </div>
          <div class="form-field">
            <label for="mc-ver">Graph API Version</label>
            <select class="select" id="mc-ver">
              <option value="v19.0" ${m.apiVersion === "v19.0" ? "selected" : ""}>v19.0</option>
              <option value="v20.0" ${m.apiVersion === "v20.0" ? "selected" : ""}>v20.0</option>
              <option value="v21.0" ${m.apiVersion === "v21.0" ? "selected" : ""}>v21.0</option>
            </select>
          </div>
          <div class="form-field">
            <label for="mc-action-source">Dataset Type (Action Source)</label>
            <select class="select" id="mc-action-source">
              <option value="website" ${(m.actionSource || "website") === "website" ? "selected" : ""}>Web Dataset (website)</option>
              <option value="system_generated" ${m.actionSource === "system_generated" ? "selected" : ""}>CRM Dataset (system_generated)</option>
            </select>
          </div>
          <div class="form-field">
            <label for="mc-source-url">Website URL (for Web Dataset)</label>
            <input class="input" id="mc-source-url" value="${esc(m.eventSourceUrl || "")}" placeholder="https://yourwebsite.com/" />
          </div>
          <div class="form-field full">
            <label for="mc-token">Conversions API Access Token</label>
            <input class="input" id="mc-token" type="password" value="${esc(m.accessToken)}" placeholder="EAAG... (stored locally in your browser)" />
          </div>
          <div class="form-field full">
            <label for="mc-test">Test Event Code (optional)</label>
            <input class="input" id="mc-test" value="${esc(m.testEventCode)}" placeholder="e.g. TEST12345" />
          </div>
          <div class="form-field full">
            <label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-weight:500">
              <input type="checkbox" id="mc-live" ${m.liveMode ? "checked" : ""} />
              Enable Live Graph API Mode (sends real HTTP POST requests)
            </label>
          </div>
        </div>
      `,
      footer: `
        ${m.connected ? '<button type="button" class="btn danger" id="mc-disconnect" style="margin-right:auto">Disconnect</button>' : ""}
        <button type="button" class="btn" id="mc-cancel">Cancel</button>
        <button type="button" class="btn facebook" id="mc-save"><i class="fa-solid fa-link"></i>${m.connected ? "Save Settings" : "Connect Dataset"}</button>
      `,
      onMount: () => {
        document.getElementById("mc-cancel").onclick = UI().closeModal;
        const disc = document.getElementById("mc-disconnect");
        if (disc) disc.onclick = () => {
          Object.assign(store.getState().meta, { connected: false, liveMode: false });
          store.saveState();
          UI().closeModal();
          UI().toast("Meta Ads Dataset disconnected.", "info");
          if (onDone) onDone();
        };
        document.getElementById("mc-save").onclick = () => {
          const rawDatasetId = document.getElementById("mc-dataset").value.trim();
          const liveMode = document.getElementById("mc-live").checked;
          const accessToken = document.getElementById("mc-token").value.trim();
          if (liveMode && !rawDatasetId) {
            UI().toast("Enter your real Meta Dataset / Pixel ID for Live Mode.", "warning");
            return;
          }
          if (liveMode && !accessToken) {
            UI().toast("Enter an Access Token to enable Live Graph API Mode.", "warning");
            return;
          }
          Object.assign(store.getState().meta, {
            connected: true,
            accountName: document.getElementById("mc-acc-name").value.trim(),
            adAccountId: document.getElementById("mc-ad-id").value.trim(),
            datasetId: rawDatasetId,
            actionSource: document.getElementById("mc-action-source").value,
            eventSourceUrl: document.getElementById("mc-source-url").value.trim(),
            apiVersion: document.getElementById("mc-ver").value,
            accessToken,
            testEventCode: document.getElementById("mc-test").value.trim(),
            liveMode,
            lastSyncAt: new Date().toISOString()
          });
          store.saveState();
          UI().closeModal();
          UI().toast(liveMode ? "Meta Dataset connected in Live Mode." : "Meta Dataset connected (Simulation Mode).", "success");
          if (onDone) onDone();
        };
      }
    });
  }

  function openMappingModal(onDone) {
    const store = S();
    const mapping = store.getState().stageMapping;
    UI().openModal({
      title: "Edit CRM Stage → Meta Event Mapping",
      large: true,
      body: `
        <p class="text-muted" style="margin-top:0;font-size:12px">Choose which Meta standard event fires automatically when a lead enters each CRM stage.</p>
        <div class="table-wrap">
          <table>
            <thead><tr><th>CRM Stage</th><th>Meta Event Name</th><th>Enabled</th><th>Send Lead Value</th></tr></thead>
            <tbody>
              ${mapping.map((m, i) => `
                <tr>
                  <td><b>${esc(m.stage)}</b></td>
                  <td>
                    <select class="select" data-map-event="${i}" style="min-width:170px">
                      ${store.META_EVENTS.map(ev => `<option value="${esc(ev)}" ${ev === m.eventName ? "selected" : ""}>${esc(ev)}</option>`).join("")}
                    </select>
                  </td>
                  <td><input type="checkbox" data-map-enabled="${i}" ${m.enabled ? "checked" : ""} /></td>
                  <td><input type="checkbox" data-map-val="${i}" ${m.includeValue ? "checked" : ""} /></td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>
      `,
      footer: `
        <button type="button" class="btn" id="map-cancel">Cancel</button>
        <button type="button" class="btn primary" id="map-save"><i class="fa-solid fa-check"></i>Save Mapping</button>
      `,
      onMount: () => {
        document.getElementById("map-cancel").onclick = UI().closeModal;
        document.getElementById("map-save").onclick = () => {
          mapping.forEach((m, i) => {
            m.eventName = document.querySelector(`[data-map-event="${i}"]`).value;
            m.enabled = document.querySelector(`[data-map-enabled="${i}"]`).checked;
            m.includeValue = document.querySelector(`[data-map-val="${i}"]`).checked;
          });
          store.saveState();
          UI().closeModal();
          UI().toast("CRM stage mapping updated.", "success");
          if (onDone) onDone();
        };
      }
    });
  }

  function openSendTestModal(onDone) {
    const store = S();
    UI().openModal({
      title: "Send Test Event",
      body: `
        <div class="form-grid">
          <div class="form-field">
            <label for="te-event">Event Name</label>
            <select class="select" id="te-event">
              ${store.META_EVENTS.map(ev => `<option value="${esc(ev)}">${esc(ev)}</option>`).join("")}
            </select>
          </div>
          <div class="form-field">
            <label for="te-val">Value (${esc(store.getState().settings.currency)})</label>
            <input class="input" type="number" id="te-val" value="2500000" />
          </div>
          <div class="form-field">
            <label for="te-email">Test Email (hashed)</label>
            <input class="input" id="te-email" placeholder="Optional test email" />
          </div>
          <div class="form-field">
            <label for="te-phone">Test Phone (hashed)</label>
            <input class="input" id="te-phone" placeholder="Optional test phone" />
          </div>
        </div>
        <div class="mapping-note">
          <i class="fa-solid fa-shield-halved"></i>
          <span>Email and phone are normalized and hashed client-side using SHA-256 format before dispatching the event payload.</span>
        </div>
      `,
      footer: `
        <button type="button" class="btn" id="te-cancel">Cancel</button>
        <button type="button" class="btn primary" id="te-send"><i class="fa-solid fa-paper-plane"></i>Send Event</button>
      `,
      onMount: () => {
        document.getElementById("te-cancel").onclick = UI().closeModal;
        document.getElementById("te-send").onclick = async () => {
          const btn = document.getElementById("te-send");
          btn.disabled = true;
          btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i>Sending...';
          const ev = await store.sendTestEvent({
            eventName: document.getElementById("te-event").value,
            value: Number(document.getElementById("te-val").value) || 0,
            email: document.getElementById("te-email").value,
            phone: document.getElementById("te-phone").value
          });
          UI().closeModal();
          UI().toast(`Test event "${ev.eventName}" — ${ev.status} (HTTP ${ev.httpCode || "ERR"})`, ev.status === "Sent" ? "success" : "warning");
          if (onDone) onDone();
        };
      }
    });
  }

  function openEventPayloadModal(evt) {
    const store = S();
    const lead = store.getLead(evt.leadId);
    const payload = store.buildMetaPayload(evt, lead || {});
    UI().openModal({
      title: `Event Details — ${evt.eventName}`,
      large: true,
      body: `
        <div class="flex items-center justify-between flex-wrap gap-2 mb-3">
          <div>
            <b>${esc(evt.leadName)}</b> <span class="text-muted">· ${esc(evt.projectName)}</span>
            <div class="sub-text">Event ID: <code>${esc(evt.eventId)}</code> · ${store.formatDateTime(evt.createdAt)}</div>
          </div>
          <span class="pill ${evt.status.toLowerCase()}">${esc(evt.status)} ${evt.httpCode ? `(HTTP ${evt.httpCode})` : ""}</span>
        </div>
        ${evt.error ? `<div class="mapping-note" style="background:var(--red-soft);color:#9f2f2b;margin-bottom:14px"><i class="fa-solid fa-triangle-exclamation" style="color:#dc5555"></i><span>${esc(evt.error)}</span></div>` : ""}
        ${evt.response ? `<div class="mapping-note" style="margin-bottom:14px"><i class="fa-solid fa-circle-check"></i><span>Response: <code>${esc(evt.response)}</code></span></div>` : ""}
        <label style="display:block;font-size:11.5px;font-weight:700;margin-bottom:6px;color:var(--ink-2)">Dispatched JSON Payload (Hashed PII)</label>
        <pre class="code-block">${esc(JSON.stringify(payload, null, 2))}</pre>
      `,
      footer: `
        <button type="button" class="btn" id="ep-copy"><i class="fa-regular fa-copy"></i>Copy JSON</button>
        <button type="button" class="btn primary" id="ep-close">Close</button>
      `,
      onMount: () => {
        document.getElementById("ep-close").onclick = UI().closeModal;
        document.getElementById("ep-copy").onclick = () => {
          navigator.clipboard && navigator.clipboard.writeText(JSON.stringify(payload, null, 2));
          UI().toast("Payload JSON copied to clipboard.", "success");
        };
      }
    });
  }

  function renderMetaAds(container, rerender) {
    const store = S();
    const st = store.getState();
    const rangeDays = Number(st.settings.dateRangeDays) || 30;
    const allInRange = store.filterByRange(st.metaEvents, "createdAt", rangeDays);

    const sentCount = allInRange.filter(e => e.status === "Sent").length;
    const failedCount = allInRange.filter(e => e.status === "Failed").length;
    const totalCount = allInRange.length;
    const successRate = totalCount ? ((sentCount / totalCount) * 100).toFixed(1) : "0.0";
    const qualLeads = st.leads.filter(l => ["Qualified", "Site visit", "Booked"].includes(l.stage)).length;
    const qualRate = st.leads.length ? ((qualLeads / st.leads.length) * 100).toFixed(1) : "0.0";

    let visibleEvents = allInRange.slice();
    if (metaFilter.eventType !== "all") visibleEvents = visibleEvents.filter(e => e.eventName === metaFilter.eventType);
    if (metaFilter.status !== "all") visibleEvents = visibleEvents.filter(e => e.status === metaFilter.status);
    if (metaFilter.search.trim()) {
      const q = metaFilter.search.trim().toLowerCase();
      visibleEvents = visibleEvents.filter(e =>
        (e.leadName || "").toLowerCase().includes(q) ||
        (e.projectName || "").toLowerCase().includes(q) ||
        (e.eventName || "").toLowerCase().includes(q) ||
        (e.eventId || "").toLowerCase().includes(q)
      );
    }
    const displayed = visibleEvents.slice(0, metaFilter.showLimit);
    const totalFailedAll = st.metaEvents.filter(e => e.status === "Failed").length;

    container.innerHTML = `
      <header class="topbar">
        <div class="heading-wrap">
          <button type="button" class="mobile-menu" data-toggle-sidebar><i class="fa-solid fa-bars"></i></button>
          <div class="heading">
            <h1>Meta Ads Dataset</h1>
            <p>Track lead events and manage your Meta conversion integration.</p>
          </div>
        </div>
        <div class="top-actions">
          <select class="select" id="meta-date-filter" aria-label="Date range">
            <option value="7" ${rangeDays === 7 ? "selected" : ""}>Last 7 days</option>
            <option value="30" ${rangeDays === 30 ? "selected" : ""}>Last 30 days</option>
            <option value="90" ${rangeDays === 90 ? "selected" : ""}>Last 90 days</option>
            <option value="9999" ${rangeDays >= 9999 ? "selected" : ""}>All time</option>
          </select>
          <button type="button" class="btn facebook" id="meta-top-connect">
            <i class="fa-brands fa-facebook"></i>${st.meta.connected ? "Manage Meta" : "Connect Meta"}
          </button>
        </div>
      </header>

      <section class="card connection ${st.meta.connected ? "connected" : ""}">
        <div class="connection-left">
          <div class="meta-icon"><i class="fa-brands fa-meta"></i></div>
          <div>
            <h3>Meta Business Integration</h3>
            <p>${st.meta.connected
              ? `${esc(st.meta.accountName)} · Dataset <b>${esc(st.meta.datasetId)}</b> (${st.meta.liveMode ? "Live Graph API" : "Simulation Mode"})`
              : "Connect your Facebook account to send CRM events to your Meta Dataset."}</p>
          </div>
        </div>
        <div class="flex items-center gap-3 flex-wrap">
          <span class="state ${st.meta.connected ? "connected" : ""}">${st.meta.connected ? "Connected" : "Not connected"}</span>
          <button type="button" class="btn primary" id="meta-banner-connect">
            <i class="fa-solid ${st.meta.connected ? "fa-sliders" : "fa-link"}"></i>${st.meta.connected ? "Configure" : "Connect account"}
          </button>
        </div>
      </section>

      <section class="kpis">
        <article class="card kpi">
          <div class="kpi-top">Events sent <span class="kpi-icon"><i class="fa-solid fa-paper-plane"></i></span></div>
          <strong>${totalCount}</strong>
          <small class="positive"><i class="fa-solid fa-arrow-trend-up"></i> Last ${rangeDays >= 9999 ? "all time" : rangeDays + " days"}</small>
        </article>
        <article class="card kpi">
          <div class="kpi-top">Successful events <span class="kpi-icon"><i class="fa-solid fa-circle-check"></i></span></div>
          <strong>${sentCount}</strong>
          <small class="positive">${successRate}% delivery success</small>
        </article>
        <article class="card kpi">
          <div class="kpi-top">Failed events <span class="kpi-icon red"><i class="fa-solid fa-triangle-exclamation"></i></span></div>
          <strong>${failedCount}</strong>
          <small class="${failedCount > 0 ? "negative" : "positive"}">${failedCount > 0 ? "Requires review" : "All events healthy"}</small>
        </article>
        <article class="card kpi">
          <div class="kpi-top">Qualified lead rate <span class="kpi-icon purple"><i class="fa-solid fa-bullseye"></i></span></div>
          <strong>${qualRate}%</strong>
          <small class="positive"><i class="fa-solid fa-arrow-trend-up"></i> ${qualLeads} of ${st.leads.length} leads</small>
        </article>
      </section>

      <section class="layout">
        <article class="card panel">
          <div class="panel-head">
            <h3><i class="fa-solid fa-list-check"></i>Event Activity</h3>
            <div class="filters">
              <div class="search-box">
                <i class="fa-solid fa-magnifying-glass"></i>
                <input id="meta-search" placeholder="Search lead or event..." value="${esc(metaFilter.search)}" style="min-width:155px" />
              </div>
              <select id="meta-filter-event" aria-label="Filter by event">
                <option value="all">All events</option>
                ${store.META_EVENTS.map(ev => `<option value="${esc(ev)}" ${metaFilter.eventType === ev ? "selected" : ""}>${esc(ev)}</option>`).join("")}
              </select>
              <select id="meta-filter-status" aria-label="Filter by status">
                <option value="all">All statuses</option>
                <option value="Sent" ${metaFilter.status === "Sent" ? "selected" : ""}>Sent</option>
                <option value="Failed" ${metaFilter.status === "Failed" ? "selected" : ""}>Failed</option>
              </select>
            </div>
          </div>

          <div class="table-wrap">
            <table>
              <thead>
                <tr><th>Lead / Customer</th><th>Event</th><th>Time</th><th>Status</th><th class="text-right">Action</th></tr>
              </thead>
              <tbody>
                ${displayed.length ? displayed.map(ev => {
                  const ico = UI().eventIconMeta(ev.eventName);
                  return `
                    <tr>
                      <td><b>${esc(ev.leadName)}</b><span class="sub-text">${esc(ev.projectName)}</span></td>
                      <td><span class="event-name"><span class="event-icon ${ico.cls}"><i class="fa-solid ${ico.icon}"></i></span>${esc(ev.eventName)}</span></td>
                      <td>${store.formatTimeAgo(ev.createdAt)}</td>
                      <td><span class="pill ${ev.status.toLowerCase()}">${esc(ev.status)}</span></td>
                      <td class="text-right">
                        <button type="button" class="btn xs ghost" data-inspect-evt="${esc(ev.id)}" title="Inspect payload"><i class="fa-solid fa-code"></i></button>
                        ${ev.status === "Failed" ? `<button type="button" class="btn xs primary" data-retry-evt="${esc(ev.id)}">Retry</button>` : ""}
                      </td>
                    </tr>
                  `;
                }).join("") : '<tr><td colspan="5"><div class="empty-state" style="padding:24px"><p>No events match your filters.</p></div></td></tr>'}
              </tbody>
            </table>
          </div>
          ${visibleEvents.length > displayed.length ? `
            <div class="mt-2" style="text-align:center">
              <button type="button" class="btn sm" id="meta-load-more">Show all (${visibleEvents.length})</button>
            </div>
          ` : ""}
          <div class="note">
            ${st.meta.liveMode
              ? "Live mode active — requests dispatch to Meta Graph API."
              : "Running in interactive simulation mode. Connect a Dataset ID & Access Token to send live API requests."}
          </div>
        </article>

        <article class="card panel">
          <div class="panel-head">
            <h3><i class="fa-solid fa-diagram-project"></i>CRM Stage Mapping</h3>
            <button type="button" class="btn sm" id="meta-edit-mapping"><i class="fa-solid fa-pen"></i>Edit mapping</button>
          </div>
          <div class="mapping">
            ${st.stageMapping.map(m => {
              const sm = store.getStageMeta(m.stage);
              return `
                <div class="map-row" style="${m.enabled ? "" : "opacity:.5"}">
                  <span class="map-left"><span class="stage-dot" style="background:${sm.color}"></span><b>${esc(m.stage)}</b></span>
                  <span class="arrow"><i class="fa-solid fa-arrow-right"></i></span>
                  <span>
                    <span class="tag">${esc(m.eventName)}</span>
                    ${!m.enabled ? '<small class="text-muted"> (off)</small>' : ""}
                  </span>
                </div>
              `;
            }).join("")}
          </div>
          <div class="mapping-note">
            <i class="fa-solid fa-circle-info"></i>
            <span>Events fire automatically whenever a lead is added or moved across stages in the Pipeline while Automatic Event Sync is enabled.</span>
          </div>
        </article>
      </section>

      <section class="bottom">
        <article class="card panel">
          <div class="panel-head">
            <h3><i class="fa-solid fa-plug"></i>Connection & Dataset Details</h3>
            <span class="pill ${st.meta.connected ? "sent" : "failed"}">${st.meta.connected ? "Connected" : "Disconnected"}</span>
          </div>
          <div class="integration-list">
            <div class="integration">
              <div class="integration-info">
                <span class="integration-logo"><i class="fa-brands fa-facebook"></i></span>
                <div><b>Facebook Business</b><small>${st.meta.connected ? esc(st.meta.adAccountId || st.meta.accountName) : "Ad account and lead form access"}</small></div>
              </div>
              <button type="button" class="btn sm" id="int-fb-btn">${st.meta.connected ? "Manage" : "Connect"}</button>
            </div>
            <div class="integration">
              <div class="integration-info">
                <span class="integration-logo"><i class="fa-solid fa-database"></i></span>
                <div><b>Dataset ID</b><small>${st.meta.datasetId ? esc(st.meta.datasetId) : "Not configured"}</small></div>
              </div>
              <button type="button" class="btn sm" id="int-ds-btn">Configure</button>
            </div>
            <div class="integration">
              <div class="integration-info">
                <span class="integration-logo green"><i class="fa-solid fa-rotate"></i></span>
                <div><b>Automatic event sync</b><small>Send events when lead stage changes</small></div>
              </div>
              <button type="button" class="toggle ${st.meta.autoSync ? "on" : ""}" id="meta-autosync-toggle" aria-label="Toggle automatic event sync"></button>
            </div>
          </div>
        </article>

        <article class="card panel">
          <div class="panel-head"><h3><i class="fa-solid fa-wand-magic-sparkles"></i>Quick Actions</h3></div>
          <div class="actions-grid">
            <button type="button" class="action-tile" id="qa-test-evt">
              <i class="fa-solid fa-paper-plane"></i>
              <b>Send test event</b>
              <small>Verify your event connection</small>
            </button>
            <button type="button" class="action-tile" id="qa-retry-all">
              <i class="fa-solid fa-rotate"></i>
              <b>Retry failed (${totalFailedAll})</b>
              <small>Re-send unsuccessful events</small>
            </button>
            <button type="button" class="action-tile" id="qa-settings">
              <i class="fa-solid fa-database"></i>
              <b>Dataset settings</b>
              <small>Review ID and API mode</small>
            </button>
            <button type="button" class="action-tile" id="qa-export">
              <i class="fa-solid fa-download"></i>
              <b>Export event log</b>
              <small>Download CSV report</small>
            </button>
          </div>
          <p class="note">${st.meta.lastSyncAt ? `Last event sync: ${store.formatDateTime(st.meta.lastSyncAt)}` : "Ready to dispatch events."}</p>
        </article>
      </section>
    `;

    document.getElementById("meta-date-filter").onchange = (e) => {
      st.settings.dateRangeDays = Number(e.target.value);
      store.saveState();
      rerender();
    };
    const openConnect = () => openMetaConnectModal(rerender);
    document.getElementById("meta-top-connect").onclick = openConnect;
    document.getElementById("meta-banner-connect").onclick = openConnect;
    document.getElementById("int-fb-btn").onclick = openConnect;
    document.getElementById("int-ds-btn").onclick = openConnect;
    document.getElementById("qa-settings").onclick = openConnect;
    document.getElementById("meta-edit-mapping").onclick = () => openMappingModal(rerender);
    document.getElementById("qa-test-evt").onclick = () => openSendTestModal(rerender);

    document.getElementById("meta-autosync-toggle").onclick = (e) => {
      st.meta.autoSync = !st.meta.autoSync;
      store.saveState();
      e.currentTarget.classList.toggle("on", st.meta.autoSync);
      UI().toast(`Automatic event sync ${st.meta.autoSync ? "enabled" : "paused"}.`, "info");
    };

    const searchEl = document.getElementById("meta-search");
    searchEl.oninput = (e) => {
      metaFilter.search = e.target.value;
      const pos = e.target.selectionStart;
      rerender();
      const ref = document.getElementById("meta-search");
      if (ref) { ref.focus(); ref.setSelectionRange(pos, pos); }
    };
    document.getElementById("meta-filter-event").onchange = (e) => { metaFilter.eventType = e.target.value; rerender(); };
    document.getElementById("meta-filter-status").onchange = (e) => { metaFilter.status = e.target.value; rerender(); };
    const moreBtn = document.getElementById("meta-load-more");
    if (moreBtn) moreBtn.onclick = () => { metaFilter.showLimit = visibleEvents.length; rerender(); };

    container.querySelectorAll("[data-inspect-evt]").forEach(btn => {
      btn.onclick = () => {
        const ev = st.metaEvents.find(x => x.id === btn.dataset.inspectEvt);
        if (ev) openEventPayloadModal(ev);
      };
    });
    container.querySelectorAll("[data-retry-evt]").forEach(btn => {
      btn.onclick = async () => {
        btn.disabled = true;
        btn.textContent = "...";
        const res = await store.retryEvent(btn.dataset.retryEvt);
        UI().toast(`Retried ${res.eventName}: ${res.status}`, res.status === "Sent" ? "success" : "warning");
        rerender();
      };
    });

    document.getElementById("qa-retry-all").onclick = async () => {
      if (!totalFailedAll) {
        UI().toast("No failed events to retry.", "info");
        return;
      }
      const res = await store.retryAllFailedEvents();
      UI().toast(`Retried ${res.total} failed event(s): ${res.succeeded} delivered.`, "success");
      rerender();
    };

    document.getElementById("qa-export").onclick = () => {
      store.exportCSV(
        "plotlead_meta_events.csv",
        ["Event ID", "Lead", "Project", "Event Name", "Status", "HTTP Code", "Value", "Timestamp", "Error"],
        visibleEvents.map(ev => [ev.eventId, ev.leadName, ev.projectName, ev.eventName, ev.status, ev.httpCode || "", ev.value || 0, ev.createdAt, ev.error || ""])
      );
      UI().toast(`Exported ${visibleEvents.length} Meta events to CSV.`, "success");
    };
  }

  /* 2. Multi Google Sheets */
  function openSheetModal(existing, onDone) {
    const store = S();
    const st = store.getState();
    const isEdit = !!existing;
    const sh = existing || {
      label: "",
      url: "",
      tabName: "",
      gid: "",
      defaultProjectId: "",
      defaultSource: "Meta Ads",
      skipDuplicates: true,
      updateExisting: true,
      autoFollowup: true,
      fireMetaOnImport: false,
      columns: store.defaultSheetColumns()
    };

    const projectOpts = `<option value="">Auto-detect from sheet column (or leave blank)</option>` +
      st.projects.map(p => `<option value="${esc(p.id)}" ${p.id === sh.defaultProjectId ? "selected" : ""}>${esc(p.code)} — ${esc(p.name)}</option>`).join("");

    const sourceOpts = store.SOURCES.map(src =>
      `<option value="${esc(src)}" ${src === sh.defaultSource ? "selected" : ""}>${esc(src)}</option>`
    ).join("");

    UI().openModal({
      title: isEdit ? `Edit Sheet — ${sh.label}` : "Add Google Sheet Connection",
      large: true,
      body: `
        <div class="mapping-note" style="margin-top:0;margin-bottom:14px">
          <i class="fa-solid fa-circle-info"></i>
          <span>Fixed columns (<b>Name</b>, <b>Phone/Number</b>, <b>Email</b>, <b>Remarks</b>) always map automatically — including Meta's <code>p:</code> phone prefix and any extra remark columns. <b>Dynamic form questions</b> (English, Tamil, or any language) are captured automatically even when they change on every sheet!</span>
        </div>
        <div class="form-grid">
          <div class="form-field">
            <label for="shm-label">Sheet Label *</label>
            <input class="input" id="shm-label" value="${esc(sh.label)}" placeholder="e.g. Phase 1 Meta Leads" />
          </div>
          <div class="form-field">
            <label for="shm-source">Default Lead Source</label>
            <select class="select" id="shm-source">${sourceOpts}</select>
          </div>
          <div class="form-field full">
            <label for="shm-url">Google Sheet URL or Spreadsheet ID *</label>
            <input class="input" id="shm-url" value="${esc(sh.url)}" placeholder="https://docs.google.com/spreadsheets/d/1ABC.../edit#gid=0" />
            <small class="text-muted" id="shm-url-hint"></small>
          </div>
          <div class="form-field">
            <label for="shm-tab">Tab Name (optional, for multi-tab sheets)</label>
            <input class="input" id="shm-tab" value="${esc(sh.tabName)}" placeholder="e.g. Sheet1 or Leads_Dec" />
          </div>
          <div class="form-field">
            <label for="shm-gid">Tab GID (optional, auto-detected from URL)</label>
            <input class="input" id="shm-gid" value="${esc(sh.gid)}" placeholder="e.g. 0 or 123456789" />
          </div>
          <div class="form-field full">
            <label for="shm-project">Default Project Tag</label>
            <select class="select" id="shm-project">${projectOpts}</select>
          </div>
          <div class="form-field">
            <label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-weight:500">
              <input type="checkbox" id="shm-update" ${sh.updateExisting !== false ? "checked" : ""} />
              Update Remarks & Form Answers for existing leads on re-sync
            </label>
          </div>
          <div class="form-field">
            <label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-weight:500">
              <input type="checkbox" id="shm-dup" ${sh.skipDuplicates !== false ? "checked" : ""} />
              Skip duplicate phone numbers across all sheets
            </label>
          </div>
          <div class="form-field">
            <label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-weight:500">
              <input type="checkbox" id="shm-fu" ${sh.autoFollowup !== false ? "checked" : ""} />
              Auto-create Today follow-up for imported leads
            </label>
          </div>
          <div class="form-field">
            <label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-weight:500">
              <input type="checkbox" id="shm-meta" ${sh.fireMetaOnImport ? "checked" : ""} />
              Fire Meta Dataset event for newly imported leads
            </label>
          </div>
        </div>

        <details style="margin-top:16px">
          <summary style="cursor:pointer;font-weight:600;font-size:12.5px;color:var(--green)">Custom Column Mapping (optional — auto-detects common headers by default)</summary>
          <div class="table-wrap mt-2">
            <table>
              <thead><tr><th>Map</th><th>CRM Field</th><th>Exact Sheet Column Header</th></tr></thead>
              <tbody>
                ${(sh.columns || store.defaultSheetColumns()).map((c, i) => `
                  <tr>
                    <td><input type="checkbox" data-shm-en="${i}" ${c.enabled ? "checked" : ""} /></td>
                    <td><code>${esc(c.crmField)}</code></td>
                    <td><input class="input" data-shm-col="${i}" value="${esc(c.sheetCol)}" style="padding:5px 9px;font-size:12px;width:100%" /></td>
                  </tr>
                `).join("")}
              </tbody>
            </table>
          </div>
        </details>
      `,
      footer: `
        <button type="button" class="btn" id="shm-test" style="margin-right:auto"><i class="fa-solid fa-plug-circle-check"></i>Test Connection</button>
        <button type="button" class="btn" id="shm-cancel">Cancel</button>
        <button type="button" class="btn primary" id="shm-save"><i class="fa-solid fa-check"></i>${isEdit ? "Save Sheet" : "Add Sheet"}</button>
      `,
      onMount: () => {
        const urlInp = document.getElementById("shm-url");
        const gidInp = document.getElementById("shm-gid");
        const tabInp = document.getElementById("shm-tab");
        const hint = document.getElementById("shm-url-hint");
        const updateHint = () => {
          const p = store.parseGoogleSheetUrl(urlInp.value);
          if (p.spreadsheetId) {
            hint.innerHTML = `<span class="positive">Detected Sheet ID: <code>${esc(p.spreadsheetId.slice(0, 22))}${p.spreadsheetId.length > 22 ? "…" : ""}</code>${p.gid ? ` · GID: <code>${esc(p.gid)}</code>` : ""}${p.isPublished ? " · Published URL" : ""}</span>`;
            if (!gidInp.value && p.gid) gidInp.value = p.gid;
          } else if (urlInp.value.trim()) {
            hint.innerHTML = '<span style="color:var(--amber)">Could not detect a valid Google Sheet ID yet.</span>';
          } else {
            hint.textContent = "";
          }
        };
        urlInp.oninput = updateHint;
        updateHint();

        const testBtn = document.getElementById("shm-test");
        testBtn.onclick = async () => {
          if (!urlInp.value.trim()) {
            UI().toast("Paste a Google Sheet URL first.", "warning");
            return;
          }
          testBtn.disabled = true;
          testBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i>Testing...';
          try {
            const res = await store.testGoogleSheetConnection({
              url: urlInp.value.trim(),
              gid: gidInp.value.trim(),
              tabName: tabInp.value.trim()
            });
            hint.innerHTML = `<span class="positive"><b>Connected!</b> Found ${res.rowCount} lead rows & ${res.headers.length} columns.</span>`;
            UI().toast(`Connected! Found ${res.rowCount} rows.`, "success");
          } catch (err) {
            hint.innerHTML = `<span class="negative"><b>Connection failed:</b> ${esc(err.message)}</span>`;
            UI().toast(err.message, "error");
          } finally {
            testBtn.disabled = false;
            testBtn.innerHTML = '<i class="fa-solid fa-plug-circle-check"></i>Test Connection';
          }
        };

        document.getElementById("shm-cancel").onclick = UI().closeModal;
        document.getElementById("shm-save").onclick = () => {
          const label = document.getElementById("shm-label").value.trim();
          const url = urlInp.value.trim();
          if (!label || !url) {
            UI().toast("Please enter both a Sheet Label and Google Sheet URL/ID.", "warning");
            return;
          }
          const baseCols = sh.columns || store.defaultSheetColumns();
          const columns = baseCols.map((c, i) => ({
            crmField: c.crmField,
            enabled: document.querySelector(`[data-shm-en="${i}"]`).checked,
            sheetCol: document.querySelector(`[data-shm-col="${i}"]`).value.trim() || c.sheetCol
          }));
          const payload = {
            label,
            url,
            tabName: document.getElementById("shm-tab").value.trim(),
            gid: gidInp.value.trim(),
            defaultProjectId: document.getElementById("shm-project").value,
            defaultSource: document.getElementById("shm-source").value,
            skipDuplicates: document.getElementById("shm-dup").checked,
            updateExisting: document.getElementById("shm-update").checked,
            autoFollowup: document.getElementById("shm-fu").checked,
            fireMetaOnImport: document.getElementById("shm-meta").checked,
            columns
          };
          if (isEdit) {
            store.updateSheetConnection(sh.id, payload);
            UI().toast(`Updated "${label}".`, "success");
          } else {
            store.addSheetConnection(payload);
            UI().toast(`Added Google Sheet "${label}". Click Sync Now to import leads!`, "success");
          }
          UI().closeModal();
          if (onDone) onDone();
        };
      }
    });
  }

  function renderGoogleSheets(container, rerender) {
    const store = S();
    const st = store.getState();
    const sheets = st.sheetConnections || [];
    const history = st.sheetHistory || [];
    const enabledCount = sheets.filter(s => s.enabled !== false).length;
    const sheetLeadCount = st.leads.filter(l => !!l.sheetId).length;
    const lastSync = history.length ? store.formatTimeAgo(history[0].at) : "Never";

    container.innerHTML = `
      <header class="topbar">
        <div class="heading-wrap">
          <button type="button" class="mobile-menu" data-toggle-sidebar><i class="fa-solid fa-bars"></i></button>
          <div class="heading">
            <h1>Google Sheets (${sheets.length})</h1>
            <p>Connect multiple Google Sheets or tabs, sync live leads with auto-deduplication, and track sources.</p>
          </div>
        </div>
        <div class="top-actions">
          ${sheets.length ? `<button type="button" class="btn" id="sh-sync-all"><i class="fa-solid fa-rotate"></i>Sync All (${enabledCount})</button>` : ""}
          <button type="button" class="btn primary" id="sh-add-btn"><i class="fa-solid fa-plus"></i>Add Google Sheet</button>
        </div>
      </header>

      <section class="kpis">
        <article class="card kpi">
          <div class="kpi-top">Connected Sheets <span class="kpi-icon"><i class="fa-solid fa-table"></i></span></div>
          <strong>${sheets.length}</strong>
          <small>${enabledCount} active for Sync All</small>
        </article>
        <article class="card kpi">
          <div class="kpi-top">Imported Leads <span class="kpi-icon blue"><i class="fa-solid fa-users"></i></span></div>
          <strong>${sheetLeadCount}</strong>
          <small>Tagged by source sheet</small>
        </article>
        <article class="card kpi">
          <div class="kpi-top">Sync Runs <span class="kpi-icon purple"><i class="fa-solid fa-clock-rotate-left"></i></span></div>
          <strong>${history.length}</strong>
          <small>${history.filter(h => h.status === "Failed").length} failed</small>
        </article>
        <article class="card kpi">
          <div class="kpi-top">Last Sync <span class="kpi-icon"><i class="fa-solid fa-check-double"></i></span></div>
          <strong style="font-size:21px">${esc(lastSync)}</strong>
          <small>Auto-deduplicates phones</small>
        </article>
      </section>

      <section class="layout">
        <div>
          ${sheets.length ? `
            <div class="integration-list" style="gap:14px">
              ${sheets.map(sh => {
                const proj = sh.defaultProjectId ? store.getProject(sh.defaultProjectId) : null;
                const countForSheet = st.leads.filter(l => l.sheetId === sh.id).length;
                const pillCls = sh.lastStatus === "Synced" ? "sent" : sh.lastStatus === "Error" ? "failed" : "pending";
                return `
                  <article class="card panel" style="padding:17px">
                    <div class="flex items-center justify-between gap-3 flex-wrap mb-2">
                      <div class="integration-info">
                        <span class="integration-logo green"><i class="fa-solid fa-table"></i></span>
                        <div>
                          <div class="flex items-center gap-2 flex-wrap">
                            <b style="font-size:14px">${esc(sh.label)}</b>
                            <span class="pill ${pillCls}">${esc(sh.lastStatus || "Pending")}</span>
                            <span class="tag">${esc(sh.defaultSource || "Meta Ads")}</span>
                            ${proj ? `<span class="tag">${esc(proj.name)}</span>` : ""}
                          </div>
                          <small style="margin-top:3px">
                            ${sh.spreadsheetId ? `ID: ${esc(sh.spreadsheetId.slice(0, 22))}${sh.spreadsheetId.length > 22 ? "…" : ""}` : "No valid Sheet ID"}
                            ${sh.tabName ? ` · Tab: <b>${esc(sh.tabName)}</b>` : (sh.gid ? ` · GID: <b>${esc(sh.gid)}</b>` : "")}
                          </small>
                        </div>
                      </div>
                      <button type="button" class="toggle ${sh.enabled !== false ? "on" : ""}" data-sh-toggle="${esc(sh.id)}" aria-label="Enable sheet for Sync All" title="Include in Sync All"></button>
                    </div>

                    <div class="flex items-center justify-between gap-2 flex-wrap" style="font-size:11.5px;color:var(--muted);padding:8px 0;border-top:1px solid var(--line-soft);border-bottom:1px solid var(--line-soft);margin:8px 0 12px">
                      <span><b>${countForSheet}</b> leads currently in CRM from this sheet</span>
                      <span>${sh.lastSyncAt ? `Last synced ${store.formatDateTime(sh.lastSyncAt)} (${sh.lastAddedCount || 0} new, ${sh.lastUpdatedCount || 0} updated, ${sh.lastSkippedCount || 0} unchanged)` : "Not synced yet"}</span>
                    </div>

                    ${sh.lastError ? `
                      <div class="mapping-note" style="background:var(--red-soft);color:#9f2f2b;margin:0 0 12px">
                        <i class="fa-solid fa-triangle-exclamation" style="color:#dc5555"></i>
                        <span>${esc(sh.lastError)}</span>
                      </div>
                    ` : ""}

                    <div class="flex items-center justify-between gap-2 flex-wrap">
                      <div class="flex gap-2 flex-wrap">
                        <button type="button" class="btn sm primary" data-sh-sync="${esc(sh.id)}"><i class="fa-solid fa-rotate"></i>Sync Now</button>
                        <button type="button" class="btn sm" data-sh-csv-import="${esc(sh.id)}" title="Upload CSV if this sheet is private"><i class="fa-solid fa-file-arrow-up"></i>Import CSV</button>
                        <input type="file" accept=".csv,text/csv" style="display:none" data-sh-file="${esc(sh.id)}" />
                        <button type="button" class="btn sm" data-sh-export="${esc(sh.id)}"><i class="fa-solid fa-file-arrow-down"></i>Export</button>
                      </div>
                      <div class="flex gap-1">
                        <button type="button" class="icon-btn" data-sh-edit="${esc(sh.id)}" title="Edit Sheet & Mapping"><i class="fa-solid fa-pen"></i></button>
                        <button type="button" class="icon-btn danger" data-sh-del="${esc(sh.id)}" title="Remove Sheet"><i class="fa-solid fa-trash"></i></button>
                      </div>
                    </div>
                  </article>
                `;
              }).join("")}
            </div>
          ` : `
            <div class="card empty-state" style="padding:44px 20px">
              <i class="fa-solid fa-table"></i>
              <p style="font-size:13.5px;color:var(--ink)"><b>No Google Sheets connected yet</b></p>
              <p>Add as many Google Sheets (or individual tabs) as you need — one per project, Meta campaign, or sales team.</p>
              <button type="button" class="btn primary" id="sh-empty-add"><i class="fa-solid fa-plus"></i>Add Your First Google Sheet</button>
            </div>
          `}

          <div class="mapping-note mt-3">
            <i class="fa-solid fa-shield-halved"></i>
            <span><b>Tip for private sheets:</b> Live browser sync works for sheets shared as <i>Anyone with the link → Viewer</i> or <i>Published to web as CSV</i>. If a sheet is private to your Google account, download it as CSV and click <b>Import CSV</b> on that sheet's card — it keeps the exact same sheet label, project link, and duplicate detection.</span>
          </div>
        </div>

        <article class="card panel">
          <div class="panel-head">
            <h3><i class="fa-solid fa-clock-rotate-left"></i>Sync Activity Log</h3>
            ${history.length ? '<button type="button" class="btn xs ghost" id="sh-clear-log">Clear</button>' : ""}
          </div>
          ${history.length ? `
            <div class="timeline">
              ${history.slice(0, 15).map(h => `
                <div class="timeline-item">
                  <div><b>${esc(h.sheetLabel || "Sheet")}</b> · <span class="pill ${h.status === "Failed" ? "failed" : "sent"}" style="padding:2px 7px;font-size:9.5px">${esc(h.status)}</span></div>
                  <small>${esc(h.note || "")} · ${store.formatDateTime(h.at)}</small>
                </div>
              `).join("")}
            </div>
          ` : '<div class="empty-state" style="padding:20px"><p>No sync runs yet.</p></div>'}
        </article>
      </section>
    `;

    const openAdd = () => openSheetModal(null, rerender);
    document.getElementById("sh-add-btn").onclick = openAdd;
    const emptyAdd = document.getElementById("sh-empty-add");
    if (emptyAdd) emptyAdd.onclick = openAdd;

    const clearLog = document.getElementById("sh-clear-log");
    if (clearLog) clearLog.onclick = () => {
      st.sheetHistory = [];
      store.saveState();
      rerender();
    };

    const syncAllBtn = document.getElementById("sh-sync-all");
    if (syncAllBtn) syncAllBtn.onclick = async () => {
      syncAllBtn.disabled = true;
      syncAllBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i>Syncing...';
      const summary = await store.syncAllGoogleSheets();
      UI().toast(
        `Synced ${summary.succeeded}/${summary.sheets} sheet(s): ${summary.added} new, ${summary.updated || 0} updated, ${summary.skipped} unchanged` + (summary.failed ? ` (${summary.failed} failed)` : ""),
        summary.failed ? "warning" : "success"
      );
      rerender();
    };

    container.querySelectorAll("[data-sh-toggle]").forEach(btn => {
      btn.onclick = () => {
        const sh = sheets.find(x => x.id === btn.dataset.shToggle);
        if (!sh) return;
        store.updateSheetConnection(sh.id, { enabled: sh.enabled === false });
        rerender();
      };
    });

    container.querySelectorAll("[data-sh-sync]").forEach(btn => {
      btn.onclick = async () => {
        const id = btn.dataset.shSync;
        btn.disabled = true;
        btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i>Syncing...';
        try {
          const res = await store.syncGoogleSheet(id);
          UI().toast(`Synced: ${res.added} new, ${res.updated || 0} updated, ${res.followupsCreated || 0} follow-ups set for Today.`, "success");
        } catch (err) {
          UI().toast("Sync failed: " + err.message, "error");
        }
        rerender();
      };
    });

    container.querySelectorAll("[data-sh-csv-import]").forEach(btn => {
      btn.onclick = () => {
        const inp = container.querySelector(`[data-sh-file="${btn.dataset.shCsvImport}"]`);
        if (inp) inp.click();
      };
    });

    container.querySelectorAll("[data-sh-file]").forEach(inp => {
      inp.onchange = (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const sh = sheets.find(x => x.id === inp.dataset.shFile);
        if (!sh) return;
        const reader = new FileReader();
        reader.onload = async () => {
          const parsed = store.parseCSV(String(reader.result || ""));
          if (!parsed.records.length) {
            UI().toast("No rows found in CSV file.", "warning");
            return;
          }
          const res = await store.importRecordsFromSheet(sh, parsed.records, { method: "csv" });
          UI().toast(`${sh.label}: ${res.added} new, ${res.updated || 0} updated, ${res.skipped} unchanged.`, "success");
          rerender();
        };
        reader.readAsText(file);
      };
    });

    container.querySelectorAll("[data-sh-export]").forEach(btn => {
      btn.onclick = () => {
        const sh = sheets.find(x => x.id === btn.dataset.shExport);
        if (!sh) return;
        const subset = st.leads.filter(l => l.sheetId === sh.id);
        const rowsToExport = subset.length ? subset : st.leads;
        const enabledCols = (sh.columns || store.defaultSheetColumns()).filter(c => c.enabled);
        const headers = enabledCols.map(c => c.sheetCol);
        const csvRows = rowsToExport.map(l => enabledCols.map(c => {
          if (c.crmField === "project") {
            const p = store.getProject(l.projectId);
            return p ? p.name : "";
          }
          return l[c.crmField] != null ? l[c.crmField] : "";
        }));
        store.exportCSV(`${sh.label.replace(/[^a-z0-9]+/gi, "_").toLowerCase()}.csv`, headers, csvRows);
        UI().toast(`Exported ${rowsToExport.length} rows for "${sh.label}".`, "success");
      };
    });

    container.querySelectorAll("[data-sh-edit]").forEach(btn => {
      btn.onclick = () => {
        const sh = sheets.find(x => x.id === btn.dataset.shEdit);
        if (sh) openSheetModal(sh, rerender);
      };
    });

    container.querySelectorAll("[data-sh-del]").forEach(btn => {
      btn.onclick = () => {
        const sh = sheets.find(x => x.id === btn.dataset.shDel);
        if (!sh) return;
        UI().confirmDialog("Remove Google Sheet", `Disconnect "${sh.label}"? Already-imported leads will stay in your CRM.`, "Remove", () => {
          store.deleteSheetConnection(sh.id);
          UI().toast(`Removed "${sh.label}".`, "info");
          rerender();
        });
      };
    });
  }

  /* 3. Import & Export */
  function renderImportExport(container, rerender) {
    const store = S();
    const st = store.getState();

    container.innerHTML = `
      <header class="topbar">
        <div class="heading-wrap">
          <button type="button" class="mobile-menu" data-toggle-sidebar><i class="fa-solid fa-bars"></i></button>
          <div class="heading">
            <h1>Import & Export</h1>
            <p>Bulk-import leads from CSV, download reports, or back up your entire CRM.</p>
          </div>
        </div>
        <div class="top-actions">
          <button type="button" class="btn" id="ie-sample-csv"><i class="fa-solid fa-file-arrow-down"></i>Sample CSV Template</button>
        </div>
      </header>

      <section class="grid-2">
        <article class="card panel">
          <div class="panel-head"><h3><i class="fa-solid fa-file-import"></i>Import Leads (CSV)</h3></div>
          <div class="dropzone" id="ie-dropzone">
            <i class="fa-solid fa-cloud-arrow-up"></i>
            <h4>Drop your CSV file here or click to browse</h4>
            <p>Supports columns: Name, Phone, Email, Project, Stage, Source, Budget, Plot</p>
            <input type="file" id="ie-file-input" accept=".csv,text/csv" style="display:none" />
          </div>

          ${importPreview ? `
            <div class="mt-3">
              <div class="flex items-center justify-between mb-2">
                <b style="font-size:13px">Preview: ${importPreview.records.length} row(s) found</b>
                <button type="button" class="btn xs ghost" id="ie-clear-preview">Clear</button>
              </div>
              <div class="table-wrap" style="max-height:210px;border:1px solid var(--line);border-radius:9px">
                <table>
                  <thead><tr>${importPreview.headers.slice(0, 5).map(h => `<th>${esc(h)}</th>`).join("")}</tr></thead>
                  <tbody>
                    ${importPreview.records.slice(0, 5).map(r => `<tr>${importPreview.headers.slice(0, 5).map(h => `<td>${esc(r[h])}</td>`).join("")}</tr>`).join("")}
                  </tbody>
                </table>
              </div>
              <div class="flex items-center justify-between gap-2 mt-3 flex-wrap">
                <label style="font-size:12px;display:flex;align-items:center;gap:6px;cursor:pointer">
                  <input type="checkbox" id="ie-skip-dup" checked /> Skip duplicate phone numbers
                </label>
                <button type="button" class="btn primary" id="ie-commit-import"><i class="fa-solid fa-check"></i>Import ${importPreview.records.length} Leads</button>
              </div>
            </div>
          ` : ""}
        </article>

        <article class="card panel">
          <div class="panel-head"><h3><i class="fa-solid fa-file-export"></i>Export & Backup</h3></div>
          <div class="integration-list">
            <div class="integration">
              <div class="integration-info">
                <span class="integration-logo green"><i class="fa-solid fa-users"></i></span>
                <div><b>All Leads (CSV)</b><small>${st.leads.length} buyer records</small></div>
              </div>
              <button type="button" class="btn sm" id="ex-leads">Download</button>
            </div>
            <div class="integration">
              <div class="integration-info">
                <span class="integration-logo"><i class="fa-brands fa-meta"></i></span>
                <div><b>Meta Event Log (CSV)</b><small>${st.metaEvents.length} conversion events</small></div>
              </div>
              <button type="button" class="btn sm" id="ex-events">Download</button>
            </div>
            <div class="integration">
              <div class="integration-info">
                <span class="integration-logo purple"><i class="fa-solid fa-building"></i></span>
                <div><b>Projects Inventory (CSV)</b><small>${st.projects.length} real-estate layouts</small></div>
              </div>
              <button type="button" class="btn sm" id="ex-projects">Download</button>
            </div>
            <div class="integration">
              <div class="integration-info">
                <span class="integration-logo green"><i class="fa-solid fa-database"></i></span>
                <div><b>Full CRM Backup (JSON)</b><small>Includes leads, projects, mappings & settings</small></div>
              </div>
              <button type="button" class="btn sm primary" id="ex-backup">Backup JSON</button>
            </div>
          </div>

          <div class="mt-3" style="padding-top:14px;border-top:1px solid var(--line-soft)">
            <b style="font-size:12.5px;display:block;margin-bottom:6px">Restore from JSON Backup</b>
            <input type="file" id="ie-restore-input" accept=".json,application/json" style="font-size:12px" />
          </div>
        </article>
      </section>
    `;

    document.getElementById("ie-sample-csv").onclick = () => {
      store.exportCSV(
        "plotlead_import_template.csv",
        ["full_name", "phone_number", "email", "project", "stage", "source", "budget", "Remarks"],
        []
      );
      UI().toast("Blank CSV import template downloaded.", "success");
    };

    const dz = document.getElementById("ie-dropzone");
    const fi = document.getElementById("ie-file-input");
    dz.onclick = () => fi.click();
    dz.ondragover = (e) => { e.preventDefault(); dz.classList.add("dragover"); };
    dz.ondragleave = () => dz.classList.remove("dragover");
    dz.ondrop = (e) => {
      e.preventDefault();
      dz.classList.remove("dragover");
      if (e.dataTransfer.files[0]) handleCSVFile(e.dataTransfer.files[0]);
    };
    fi.onchange = (e) => {
      if (e.target.files[0]) handleCSVFile(e.target.files[0]);
    };

    function handleCSVFile(file) {
      const reader = new FileReader();
      reader.onload = () => {
        const parsed = store.parseCSV(String(reader.result || ""));
        if (!parsed.records.length) {
          UI().toast("No data rows found in CSV.", "warning");
          return;
        }
        importPreview = parsed;
        rerender();
      };
      reader.readAsText(file);
    }

    const clearPrev = document.getElementById("ie-clear-preview");
    if (clearPrev) clearPrev.onclick = () => { importPreview = null; rerender(); };

    const commitBtn = document.getElementById("ie-commit-import");
    if (commitBtn) commitBtn.onclick = async () => {
      const skipDup = document.getElementById("ie-skip-dup").checked;
      const virtualSheet = {
        id: "csv_import",
        label: "CSV Import",
        defaultProjectId: "",
        defaultSource: "Meta Ads",
        skipDuplicates: skipDup,
        updateExisting: true,
        autoFollowup: true,
        fireMetaOnImport: false,
        columns: store.defaultSheetColumns()
      };
      const res = await store.importRecordsFromSheet(virtualSheet, importPreview.records, {
        method: "csv",
        skipDuplicates: skipDup,
        updateExisting: true,
        autoFollowup: true
      });
      importPreview = null;
      UI().toast(`Imported ${res.added} new, ${res.updated} updated, ${res.followupsCreated || 0} follow-ups set for Today.`, "success");
      rerender();
    };

    document.getElementById("ex-leads").onclick = () => {
      store.exportCSV(
        "plotlead_leads.csv",
        ["Name", "Phone", "Email", "Project", "Stage", "Source", "Budget", "Plot Interest", "Created"],
        st.leads.map(l => {
          const p = store.getProject(l.projectId);
          return [l.name, l.phone, l.email, p ? p.name : "", l.stage, l.source, l.budget, l.plotInterest, l.createdAt];
        })
      );
      UI().toast("Leads CSV downloaded.", "success");
    };
    document.getElementById("ex-events").onclick = () => {
      store.exportCSV(
        "plotlead_meta_events.csv",
        ["Event ID", "Lead", "Project", "Event Name", "Status", "Value", "Timestamp"],
        st.metaEvents.map(ev => [ev.eventId, ev.leadName, ev.projectName, ev.eventName, ev.status, ev.value, ev.createdAt])
      );
      UI().toast("Meta events CSV downloaded.", "success");
    };
    document.getElementById("ex-projects").onclick = () => {
      store.exportCSV(
        "plotlead_projects.csv",
        ["Code", "Name", "Location", "Total Plots", "Booked", "Reserved", "Price/sqft", "Status"],
        st.projects.map(p => [p.code, p.name, p.location, p.totalPlots, p.bookedPlots, p.reservedPlots, p.pricePerSqft, p.status])
      );
      UI().toast("Projects CSV downloaded.", "success");
    };
    document.getElementById("ex-backup").onclick = () => {
      store.downloadFile(`plotlead_backup_${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(st, null, 2), "application/json");
      UI().toast("Full CRM JSON backup downloaded.", "success");
    };
    document.getElementById("ie-restore-input").onchange = (e) => {
      const f = e.target.files[0];
      if (!f) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result));
          if (!parsed.leads || !parsed.projects) throw new Error("Invalid backup file.");
          store.replaceState(parsed);
          UI().toast("Backup restored successfully!", "success");
          rerender();
        } catch (err) {
          UI().toast("Could not restore backup: " + err.message, "error");
        }
      };
      reader.readAsText(f);
    };
  }

  /* 4. Settings */
  function renderSettings(container, rerender) {
    const store = S();
    const st = store.getState();
    const s = st.settings;

    container.innerHTML = `
      <header class="topbar">
        <div class="heading-wrap">
          <button type="button" class="mobile-menu" data-toggle-sidebar><i class="fa-solid fa-bars"></i></button>
          <div class="heading">
            <h1>Settings</h1>
            <p>Manage workspace profile, team members, webhooks, and CRM data.</p>
          </div>
        </div>
      </header>

      <section class="settings-grid">
        <div class="card settings-nav">
          <button type="button" class="${settingsTab === "workspace" ? "active" : ""}" data-st-tab="workspace"><i class="fa-solid fa-building"></i>Workspace & Profile</button>
          <button type="button" class="${settingsTab === "team" ? "active" : ""}" data-st-tab="team"><i class="fa-solid fa-user-group"></i>Team Members</button>
          <button type="button" class="${settingsTab === "webhooks" ? "active" : ""}" data-st-tab="webhooks"><i class="fa-solid fa-bolt"></i>Webhooks & Alerts</button>
          <button type="button" class="${settingsTab === "data" ? "active" : ""}" data-st-tab="data"><i class="fa-solid fa-database"></i>Data Management</button>
        </div>

        <div class="card panel">
          ${settingsTab === "workspace" ? `
            <h3 style="margin-top:0">Workspace & Profile</h3>
            <div class="form-grid">
              <div class="form-field">
                <label for="st-company">Company / CRM Name</label>
                <input class="input" id="st-company" value="${esc(s.companyName)}" />
              </div>
              <div class="form-field">
                <label for="st-tagline">Tagline</label>
                <input class="input" id="st-tagline" value="${esc(s.tagline)}" />
              </div>
              <div class="form-field">
                <label for="st-admin-name">Your Name</label>
                <input class="input" id="st-admin-name" value="${esc(s.adminName)}" />
              </div>
              <div class="form-field">
                <label for="st-admin-email">Email</label>
                <input class="input" id="st-admin-email" value="${esc(s.adminEmail)}" />
              </div>
              <div class="form-field">
                <label for="st-currency">Currency</label>
                <select class="select" id="st-currency">
                  <option value="INR" ${s.currency === "INR" ? "selected" : ""}>INR (₹)</option>
                  <option value="USD" ${s.currency === "USD" ? "selected" : ""}>USD ($)</option>
                  <option value="AED" ${s.currency === "AED" ? "selected" : ""}>AED</option>
                </select>
              </div>
              <div class="form-field">
                <label for="st-tz">Timezone</label>
                <select class="select" id="st-tz">
                  <option value="Asia/Kolkata" ${s.timezone === "Asia/Kolkata" ? "selected" : ""}>Asia/Kolkata (IST)</option>
                  <option value="UTC" ${s.timezone === "UTC" ? "selected" : ""}>UTC</option>
                  <option value="America/New_York" ${s.timezone === "America/New_York" ? "selected" : ""}>America/New_York</option>
                </select>
              </div>
            </div>
            <div class="mt-3">
              <button type="button" class="btn primary" id="st-save-workspace"><i class="fa-solid fa-check"></i>Save Changes</button>
            </div>
          ` : ""}

          ${settingsTab === "team" ? `
            <div class="flex items-center justify-between mb-3">
              <h3 style="margin:0">Team Members (${st.team.length})</h3>
            </div>
            <div class="table-wrap mb-4">
              <table>
                <thead><tr><th>Name</th><th>Role</th><th>Email</th><th class="text-right">Action</th></tr></thead>
                <tbody>
                  ${st.team.map(m => `
                    <tr>
                      <td><b>${esc(m.name)}</b></td>
                      <td><span class="tag">${esc(m.role)}</span></td>
                      <td>${esc(m.email)}</td>
                      <td class="text-right">
                        ${st.team.length > 1 ? `<button type="button" class="icon-btn danger" data-del-rep="${esc(m.id)}" title="Remove"><i class="fa-solid fa-trash"></i></button>` : ""}
                      </td>
                    </tr>
                  `).join("")}
                </tbody>
              </table>
            </div>
            <div class="form-grid" style="padding-top:12px;border-top:1px solid var(--line-soft)">
              <div class="form-field"><label>New Member Name</label><input class="input" id="rep-name" placeholder="Enter member name" /></div>
              <div class="form-field"><label>Role</label><input class="input" id="rep-role" placeholder="Sales Executive" value="Sales Executive" /></div>
              <div class="form-field full"><label>Email</label><input class="input" id="rep-email" placeholder="name@company.com" /></div>
            </div>
            <div class="mt-3"><button type="button" class="btn primary" id="rep-add-btn"><i class="fa-solid fa-user-plus"></i>Add Member</button></div>
          ` : ""}

          ${settingsTab === "webhooks" ? `
            <h3 style="margin-top:0">Webhooks & Notifications</h3>
            <div class="form-field mb-3">
              <label for="st-webhook">Outgoing Webhook URL (optional)</label>
              <input class="input" id="st-webhook" value="${esc(s.webhookUrl)}" placeholder="https://hooks.zapier.com/..." />
              <small class="text-muted">Receives JSON POST notifications on new leads and Meta event triggers.</small>
            </div>
            <div class="integration-list mb-3">
              <div class="integration">
                <div class="integration-info"><div><b>Email alerts</b><small>Notify on failed Meta delivery or high-value booking</small></div></div>
                <button type="button" class="toggle ${s.emailAlerts ? "on" : ""}" id="st-email-alerts"></button>
              </div>
              <div class="integration">
                <div class="integration-info"><div><b>Follow-up reminders</b><small>Highlight overdue tasks in the sidebar</small></div></div>
                <button type="button" class="toggle ${s.autoFollowupReminder ? "on" : ""}" id="st-fu-alerts"></button>
              </div>
            </div>
            <button type="button" class="btn primary" id="st-save-webhook"><i class="fa-solid fa-check"></i>Save Preferences</button>
          ` : ""}

          ${settingsTab === "data" ? `
            <h3 style="margin-top:0">Data Management</h3>
            <p class="text-muted" style="font-size:12.5px;line-height:1.6">
              All CRM data is persisted locally in your browser via <code>localStorage</code>. No fake leads are pre-loaded. Export a JSON backup anytime from <b>Import & Export</b>.
            </p>
            <div class="card mb-3" style="padding:14px;box-shadow:none;background:#f7faf8;font-size:12.5px">
              <b>Storage Snapshot:</b> ${st.leads.length} leads · ${st.projects.length} projects · ${st.sheetConnections.length} Google Sheets · ${st.followups.length} follow-ups · ${st.metaEvents.length} Meta events
            </div>
            <div class="flex gap-2 flex-wrap">
              <button type="button" class="btn danger" id="st-clear-leads"><i class="fa-solid fa-trash"></i>Clear All Leads & Events</button>
              <button type="button" class="btn danger" id="st-reset-demo"><i class="fa-solid fa-rotate-left"></i>Reset Entire Workspace</button>
            </div>
          ` : ""}
        </div>
      </section>
    `;

    container.querySelectorAll("[data-st-tab]").forEach(btn => {
      btn.onclick = () => { settingsTab = btn.dataset.stTab; rerender(); };
    });

    const saveWs = document.getElementById("st-save-workspace");
    if (saveWs) saveWs.onclick = () => {
      s.companyName = document.getElementById("st-company").value.trim() || "PlotLead CRM";
      s.tagline = document.getElementById("st-tagline").value.trim() || "Grow · Manage · Close";
      s.adminName = document.getElementById("st-admin-name").value.trim() || "Admin";
      s.adminEmail = document.getElementById("st-admin-email").value.trim();
      s.currency = document.getElementById("st-currency").value;
      s.timezone = document.getElementById("st-tz").value;
      store.saveState();
      UI().toast("Workspace settings saved.", "success");
      rerender();
    };

    const addRep = document.getElementById("rep-add-btn");
    if (addRep) addRep.onclick = () => {
      const name = document.getElementById("rep-name").value.trim();
      if (!name) { UI().toast("Enter a team member name.", "warning"); return; }
      st.team.push({
        id: store.uid("rep"),
        name,
        role: document.getElementById("rep-role").value.trim() || "Sales Executive",
        email: document.getElementById("rep-email").value.trim()
      });
      store.saveState();
      UI().toast(`Added ${name} to team.`, "success");
      rerender();
    };
    container.querySelectorAll("[data-del-rep]").forEach(btn => {
      btn.onclick = () => {
        st.team = st.team.filter(m => m.id !== btn.dataset.delRep);
        store.saveState();
        UI().toast("Team member removed.", "info");
        rerender();
      };
    });

    const ea = document.getElementById("st-email-alerts");
    if (ea) ea.onclick = (e) => { s.emailAlerts = !s.emailAlerts; e.currentTarget.classList.toggle("on", s.emailAlerts); };
    const fa = document.getElementById("st-fu-alerts");
    if (fa) fa.onclick = (e) => { s.autoFollowupReminder = !s.autoFollowupReminder; e.currentTarget.classList.toggle("on", s.autoFollowupReminder); };
    const sw = document.getElementById("st-save-webhook");
    if (sw) sw.onclick = () => {
      s.webhookUrl = document.getElementById("st-webhook").value.trim();
      store.saveState();
      UI().toast("Notification & webhook settings saved.", "success");
    };

    const clearLeadsBtn = document.getElementById("st-clear-leads");
    if (clearLeadsBtn) clearLeadsBtn.onclick = () => {
      UI().confirmDialog("Clear All Leads", "Permanently delete all leads, follow-ups, and Meta event logs? Your Google Sheets and projects will stay connected.", "Clear Leads", () => {
        store.clearAllLeads();
        UI().toast("All leads and events cleared.", "info");
        rerender();
      });
    };

    const resetBtn = document.getElementById("st-reset-demo");
    if (resetBtn) resetBtn.onclick = () => {
      UI().confirmDialog("Reset Workspace", "This will wipe all leads, projects, Google Sheets connections, and settings back to an empty workspace. Continue?", "Reset Everything", () => {
        store.clearAllData();
        UI().toast("Workspace cleared.", "info");
        rerender();
      });
    };
  }

  window.PlotLeadViewsIntegrations = {
    renderMetaAds,
    renderGoogleSheets,
    renderImportExport,
    renderSettings
  };
})();
