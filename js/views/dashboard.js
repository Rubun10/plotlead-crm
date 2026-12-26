(function () {
  const S = () => window.PlotLeadStore;
  const UI = () => window.PlotLeadUI;
  const Charts = () => window.PlotLeadCharts;
  const LeadsUI = () => window.PlotLeadViewsLeads;
  const esc = (v) => S().escapeHtml(v);

  function buildTimeSeries(leads, events, days) {
    const bucketCount = days <= 7 ? 7 : days <= 30 ? 10 : 12;
    const stepDays = Math.max(1, Math.ceil((days >= 9999 ? 60 : days) / bucketCount));
    const labels = [];
    const leadData = [];
    const evtData = [];
    const now = new Date();

    for (let i = bucketCount - 1; i >= 0; i--) {
      const end = new Date(now);
      end.setHours(23, 59, 59, 999);
      end.setDate(end.getDate() - i * stepDays);
      const start = new Date(end);
      start.setDate(start.getDate() - stepDays + 1);
      start.setHours(0, 0, 0, 0);

      labels.push(end.toLocaleDateString([], { month: "short", day: "numeric" }));
      leadData.push(leads.filter(l => {
        const d = new Date(l.createdAt);
        return d >= start && d <= end;
      }).length);
      evtData.push(events.filter(e => {
        const d = new Date(e.createdAt);
        return d >= start && d <= end;
      }).length);
    }
    return { labels, leadData, evtData };
  }

  function renderDashboard(container, rerender, navigate) {
    const store = S();
    const st = store.getState();
    const rangeDays = Number(st.settings.dateRangeDays) || 30;
    const leadsInRange = store.filterByRange(st.leads, "createdAt", rangeDays);
    const eventsInRange = store.filterByRange(st.metaEvents, "createdAt", rangeDays);

    const bookedLeads = st.leads.filter(l => l.stage === "Booked");
    const qualifiedOrBeyond = st.leads.filter(l => ["Qualified", "Site visit", "Booked"].includes(l.stage));
    const bookedRevenue = bookedLeads.reduce((s, l) => s + (Number(l.budget) || 0), 0);
    const sentEvents = eventsInRange.filter(e => e.status === "Sent").length;
    const deliveryRate = eventsInRange.length ? ((sentEvents / eventsInRange.length) * 100).toFixed(1) : "0.0";
    const qualRate = st.leads.length ? ((qualifiedOrBeyond.length / st.leads.length) * 100).toFixed(1) : "0.0";

    const series = buildTimeSeries(st.leads, st.metaEvents, rangeDays);
    const recentLeads = st.leads.slice(0, 5);
    const pendingTasks = st.followups.filter(f => !f.completed).slice(0, 4);

    const totalPlots = st.projects.reduce((s, p) => s + p.totalPlots, 0);
    const availablePlots = st.projects.reduce((s, p) => s + Math.max(0, p.totalPlots - p.bookedPlots - p.reservedPlots), 0);

    container.innerHTML = `
      <header class="topbar">
        <div class="heading-wrap">
          <button type="button" class="mobile-menu" data-toggle-sidebar><i class="fa-solid fa-bars"></i></button>
          <div class="heading">
            <h1>Dashboard</h1>
            <p>Welcome back, ${esc(st.settings.adminName)}. Here is your real-estate sales & Meta Ads overview.</p>
          </div>
        </div>
        <div class="top-actions">
          <select class="select" id="dash-range">
            <option value="7" ${rangeDays === 7 ? "selected" : ""}>Last 7 days</option>
            <option value="30" ${rangeDays === 30 ? "selected" : ""}>Last 30 days</option>
            <option value="90" ${rangeDays === 90 ? "selected" : ""}>Last 90 days</option>
            <option value="9999" ${rangeDays >= 9999 ? "selected" : ""}>All time</option>
          </select>
          <button type="button" class="btn" id="dash-meta-btn"><i class="fa-brands fa-meta"></i>Meta Dataset</button>
          <button type="button" class="btn primary" id="dash-add-lead"><i class="fa-solid fa-plus"></i>Add Lead</button>
        </div>
      </header>

      <section class="kpis">
        <article class="card kpi">
          <div class="kpi-top">Total Leads <span class="kpi-icon"><i class="fa-solid fa-users"></i></span></div>
          <strong>${st.leads.length}</strong>
          <small class="positive"><i class="fa-solid fa-arrow-trend-up"></i> ${leadsInRange.length} in selected period</small>
        </article>
        <article class="card kpi">
          <div class="kpi-top">Booked Revenue <span class="kpi-icon blue"><i class="fa-solid fa-coins"></i></span></div>
          <strong>${store.formatCurrency(bookedRevenue, true)}</strong>
          <small>${bookedLeads.length} plots booked · ${availablePlots}/${totalPlots} left</small>
        </article>
        <article class="card kpi">
          <div class="kpi-top">Qualified Rate <span class="kpi-icon purple"><i class="fa-solid fa-bullseye"></i></span></div>
          <strong>${qualRate}%</strong>
          <small class="positive">${qualifiedOrBeyond.length} qualified or further</small>
        </article>
        <article class="card kpi">
          <div class="kpi-top">Meta Delivery <span class="kpi-icon ${Number(deliveryRate) >= 90 ? "" : "amber"}"><i class="fa-solid fa-paper-plane"></i></span></div>
          <strong>${deliveryRate}%</strong>
          <small>${sentEvents}/${eventsInRange.length} events delivered</small>
        </article>
      </section>

      <section class="layout">
        <article class="card panel">
          <div class="panel-head">
            <h3><i class="fa-solid fa-chart-line"></i>Leads vs Meta Events</h3>
            <small>${rangeDays >= 9999 ? "All time" : "Last " + rangeDays + " days"}</small>
          </div>
          <div class="chart-box">
            ${Charts().renderDualLineChart(
              series.labels,
              { label: "Leads Captured", data: series.leadData, color: "#087f5b" },
              { label: "Meta Events", data: series.evtData, color: "#287be8" },
              { title: "Leads vs Meta Events" }
            )}
          </div>
        </article>

        <article class="card panel">
          <div class="panel-head">
            <h3><i class="fa-solid fa-filter"></i>Pipeline Funnel</h3>
            <button type="button" class="btn xs ghost" id="dash-go-pipe">Open Board →</button>
          </div>
          <div class="funnel">
            ${store.STAGES.filter(s => s.key !== "Lost").map(s => {
              const count = st.leads.filter(l => l.stage === s.key).length;
              const pct = st.leads.length ? Math.round((count / st.leads.length) * 100) : 0;
              return `
                <div class="funnel-row">
                  <span><b>${esc(s.label)}</b></span>
                  <div class="funnel-track">
                    <div class="funnel-fill" style="width:${Math.max(pct, count ? 12 : 0)}%;background:${s.color}">${count}</div>
                  </div>
                  <span class="text-right text-muted">${pct}%</span>
                </div>
              `;
            }).join("")}
          </div>
          <div class="mapping-note">
            <i class="fa-solid fa-circle-info"></i>
            <span>Meta Integration is currently <b>${st.meta.connected ? "Connected" : "in Simulation Mode"}</b>. Move any lead in Pipeline to trigger conversion events.</span>
          </div>
        </article>
      </section>

      <section class="bottom">
        <article class="card panel">
          <div class="panel-head">
            <h3><i class="fa-solid fa-user-clock"></i>Recent Leads</h3>
            <button type="button" class="btn xs ghost" id="dash-go-leads">View All →</button>
          </div>
          <div class="table-wrap">
            <table>
              <thead><tr><th>Buyer</th><th>Project</th><th>Stage</th><th>Budget</th></tr></thead>
              <tbody>
                ${recentLeads.length ? recentLeads.map(l => {
                  const proj = store.getProject(l.projectId);
                  const sm = store.getStageMeta(l.stage);
                  return `
                    <tr class="clickable-row" data-dash-lead="${esc(l.id)}">
                      <td><b>${esc(l.name)}</b><span class="sub-text">${esc(l.source)}${l.sheetLabel ? ` · ${esc(l.sheetLabel)}` : ""} · ${store.formatTimeAgo(l.createdAt)}</span></td>
                      <td>${proj ? esc(proj.code) : "—"}</td>
                      <td><span class="pill ${sm.pill}">${esc(l.stage)}</span></td>
                      <td><b>${store.formatCurrency(l.budget, true)}</b></td>
                    </tr>
                  `;
                }).join("") : `<tr><td colspan="4"><div class="empty-state" style="padding:20px"><p>No leads yet. Connect your <a href="#google-sheets" style="color:var(--green);font-weight:600">Google Sheets</a> or add a lead.</p></div></td></tr>`}
              </tbody>
            </table>
          </div>
        </article>

        <article class="card panel">
          <div class="panel-head">
            <h3><i class="fa-regular fa-calendar-check"></i>Upcoming Follow-ups</h3>
            <button type="button" class="btn xs ghost" id="dash-go-fu">Manage →</button>
          </div>
          <div class="followup-list">
            ${pendingTasks.length ? pendingTasks.map(f => {
              const lead = store.getLead(f.leadId);
              return `
                <div class="followup-item" style="padding:10px 12px">
                  <button type="button" class="followup-check" data-dash-fu="${esc(f.id)}" aria-label="Complete task"></button>
                  <div class="followup-body">
                    <b style="font-size:12px">${esc(f.title)}</b>
                    <div class="followup-meta">
                      <span>${lead ? esc(lead.name) : "—"}</span>
                      <span>${store.formatDateTime(f.dueAt)}</span>
                    </div>
                  </div>
                  <span class="pill ${f.priority.toLowerCase()}">${esc(f.priority)}</span>
                </div>
              `;
            }).join("") : '<div class="empty-state" style="padding:20px"><p>No pending follow-ups.</p></div>'}
          </div>
        </article>
      </section>
    `;

    document.getElementById("dash-range").onchange = (e) => {
      st.settings.dateRangeDays = Number(e.target.value);
      store.saveState();
      rerender();
    };
    document.getElementById("dash-meta-btn").onclick = () => navigate("meta-ads");
    document.getElementById("dash-add-lead").onclick = () => LeadsUI().openLeadForm(null, rerender);
    document.getElementById("dash-go-pipe").onclick = () => navigate("pipeline");
    document.getElementById("dash-go-leads").onclick = () => navigate("leads");
    document.getElementById("dash-go-fu").onclick = () => navigate("followups");
    container.querySelectorAll("[data-dash-lead]").forEach(tr => {
      tr.onclick = () => LeadsUI().openLeadDrawer(tr.dataset.dashLead, rerender);
    });
    container.querySelectorAll("[data-dash-fu]").forEach(btn => {
      btn.onclick = () => {
        store.toggleFollowup(btn.dataset.dashFu);
        UI().toast("Follow-up completed!", "success");
        rerender();
      };
    });
  }

  function compressImageFile(file, maxWidth, quality) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("Could not read image file."));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error("Invalid image file."));
        img.onload = () => {
          const mw = maxWidth || 900;
          const scale = img.width > mw ? mw / img.width : 1;
          const canvas = document.createElement("canvas");
          canvas.width = Math.max(1, Math.round(img.width * scale));
          canvas.height = Math.max(1, Math.round(img.height * scale));
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL("image/jpeg", quality || 0.78));
        };
        img.src = String(reader.result);
      };
      reader.readAsDataURL(file);
    });
  }

  function openProjectModal(existing, onDone) {
    const store = S();
    const isEdit = !!existing;
    const p = existing || {
      name: "", code: `Project ${String(store.getState().projects.length + 1).padStart(2, "0")}`,
      location: "", totalPlots: 40, bookedPlots: 0, reservedPlots: 0,
      pricePerSqft: 2000, avgPlotSqft: 1200, status: "Active", reraId: "", description: "", image: ""
    };
    let currentImage = p.image || "";

    UI().openModal({
      title: isEdit ? `Edit ${p.name}` : "Add New Project",
      body: `
        <div class="form-grid">
          <div class="form-field full">
            <label>Project Cover Image</label>
            <div class="img-preview-box" id="pf-img-preview">
              ${currentImage
                ? `<img src="${esc(currentImage)}" alt="Project preview" />`
                : `<div class="project-cover-placeholder" style="color:var(--muted)"><i class="fa-solid fa-image" style="font-size:28px;color:#8cb3a0"></i><span>Upload a site photo or paste an image URL</span></div>`}
            </div>
            <div class="flex gap-2 mt-2 flex-wrap">
              <button type="button" class="btn sm" id="pf-upload-btn"><i class="fa-solid fa-upload"></i>Upload Photo</button>
              <input type="file" id="pf-file-input" accept="image/*" style="display:none" />
              <input class="input" id="pf-img-url" value="${currentImage.startsWith("data:") ? "" : esc(currentImage)}" placeholder="Or paste image URL (https://...)" style="flex:1;min-width:170px;padding:6px 10px;font-size:12px" />
              <button type="button" class="btn sm danger" id="pf-remove-img" style="${currentImage ? "" : "display:none"}"><i class="fa-solid fa-xmark"></i></button>
            </div>
          </div>
          <div class="form-field">
            <label for="pf-name">Project Name *</label>
            <input class="input" id="pf-name" value="${esc(p.name)}" placeholder="Enter project name" />
          </div>
          <div class="form-field">
            <label for="pf-code">Short Code</label>
            <input class="input" id="pf-code" value="${esc(p.code)}" placeholder="Project 05" />
          </div>
          <div class="form-field full">
            <label for="pf-location">Location *</label>
            <input class="input" id="pf-location" value="${esc(p.location)}" placeholder="Enter project location" />
          </div>
          <div class="form-field">
            <label for="pf-total">Total Plots</label>
            <input class="input" type="number" min="1" id="pf-total" value="${p.totalPlots}" />
          </div>
          <div class="form-field">
            <label for="pf-booked">Booked Plots</label>
            <input class="input" type="number" min="0" id="pf-booked" value="${p.bookedPlots}" />
          </div>
          <div class="form-field">
            <label for="pf-reserved">Reserved Plots</label>
            <input class="input" type="number" min="0" id="pf-reserved" value="${p.reservedPlots}" />
          </div>
          <div class="form-field">
            <label for="pf-price">Price / sq.ft</label>
            <input class="input" type="number" min="0" id="pf-price" value="${p.pricePerSqft}" />
          </div>
          <div class="form-field">
            <label for="pf-avg">Avg Plot Size (sq.ft)</label>
            <input class="input" type="number" min="100" id="pf-avg" value="${p.avgPlotSqft}" />
          </div>
          <div class="form-field">
            <label for="pf-status">Status</label>
            <select class="select" id="pf-status">
              <option value="Active" ${p.status === "Active" ? "selected" : ""}>Active</option>
              <option value="Selling Fast" ${p.status === "Selling Fast" ? "selected" : ""}>Selling Fast</option>
              <option value="Upcoming" ${p.status === "Upcoming" ? "selected" : ""}>Upcoming</option>
              <option value="Sold Out" ${p.status === "Sold Out" ? "selected" : ""}>Sold Out</option>
            </select>
          </div>
          <div class="form-field full">
            <label for="pf-rera">RERA / Approval ID</label>
            <input class="input" id="pf-rera" value="${esc(p.reraId)}" placeholder="Optional approval reference" />
          </div>
          <div class="form-field full">
            <label for="pf-desc">Description</label>
            <textarea class="textarea" id="pf-desc" placeholder="Highlights, road width, amenities...">${esc(p.description)}</textarea>
          </div>
          ${(store.getState().sheetConnections || []).length ? `
            <div class="form-field full">
              <label>Connected Google Sheets (auto-links existing & future leads)</label>
              <div class="card" style="padding:10px 12px;box-shadow:none;background:#f7fbf8;display:grid;gap:7px">
                ${store.getState().sheetConnections.map(sh => {
                  const sc = store.getState().leads.filter(l => l.sheetId === sh.id).length;
                  const checked = isEdit && sh.defaultProjectId === p.id;
                  return `
                    <label style="display:flex;align-items:center;justify-content:space-between;gap:8px;font-weight:500;cursor:pointer;font-size:12px">
                      <span style="display:flex;align-items:center;gap:8px">
                        <input type="checkbox" class="pf-sheet-link" value="${esc(sh.id)}" ${checked ? "checked" : ""} />
                        <span><b>${esc(sh.label)}</b></span>
                      </span>
                      <span class="tag">${sc} leads</span>
                    </label>
                  `;
                }).join("")}
              </div>
            </div>
          ` : ""}
          <div class="form-field full">
            <label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-weight:500">
              <input type="checkbox" id="pf-autolink" checked />
              Auto-connect matching unassigned leads (by campaign / sheet name)
            </label>
          </div>
        </div>
      `,
      footer: `
        <button type="button" class="btn" id="pf-cancel">Cancel</button>
        <button type="button" class="btn primary" id="pf-save">${isEdit ? "Save Changes" : "Create Project"}</button>
      `,
      onMount: () => {
        const preview = document.getElementById("pf-img-preview");
        const urlInp = document.getElementById("pf-img-url");
        const fileInp = document.getElementById("pf-file-input");
        const remBtn = document.getElementById("pf-remove-img");

        function refreshPreview() {
          if (currentImage) {
            preview.innerHTML = `<img src="${esc(currentImage)}" alt="Project preview" />`;
            remBtn.style.display = "inline-flex";
          } else {
            preview.innerHTML = `<div class="project-cover-placeholder" style="color:var(--muted)"><i class="fa-solid fa-image" style="font-size:28px;color:#8cb3a0"></i><span>Upload a site photo or paste an image URL</span></div>`;
            remBtn.style.display = "none";
          }
        }

        document.getElementById("pf-upload-btn").onclick = () => fileInp.click();
        fileInp.onchange = async (e) => {
          const f = e.target.files[0];
          if (!f) return;
          try {
            currentImage = await compressImageFile(f, 900, 0.78);
            urlInp.value = "";
            refreshPreview();
            UI().toast("Image ready!", "success");
          } catch (err) {
            UI().toast(err.message, "error");
          }
        };
        urlInp.oninput = () => {
          const val = urlInp.value.trim();
          currentImage = val;
          refreshPreview();
        };
        remBtn.onclick = () => {
          currentImage = "";
          urlInp.value = "";
          fileInp.value = "";
          refreshPreview();
        };

        document.getElementById("pf-cancel").onclick = UI().closeModal;
        document.getElementById("pf-save").onclick = () => {
          const name = document.getElementById("pf-name").value.trim();
          const location = document.getElementById("pf-location").value.trim();
          if (!name || !location) {
            UI().toast("Project name and location are required.", "warning");
            return;
          }
          const payload = {
            name,
            code: document.getElementById("pf-code").value.trim(),
            location,
            totalPlots: Number(document.getElementById("pf-total").value) || 1,
            bookedPlots: Number(document.getElementById("pf-booked").value) || 0,
            reservedPlots: Number(document.getElementById("pf-reserved").value) || 0,
            pricePerSqft: Number(document.getElementById("pf-price").value) || 0,
            avgPlotSqft: Number(document.getElementById("pf-avg").value) || 1200,
            status: document.getElementById("pf-status").value,
            reraId: document.getElementById("pf-rera").value.trim(),
            description: document.getElementById("pf-desc").value.trim(),
            image: currentImage
          };
          let savedProj;
          if (isEdit) {
            savedProj = store.updateProject(p.id, payload);
          } else {
            savedProj = store.addProject(payload);
          }

          let linkedCount = 0;
          const sheetChecks = document.querySelectorAll(".pf-sheet-link");
          sheetChecks.forEach(cb => {
            const sh = store.getState().sheetConnections.find(x => x.id === cb.value);
            if (!sh) return;
            if (cb.checked) {
              linkedCount += store.linkSheetToProject(sh.id, savedProj.id);
            } else if (isEdit && sh.defaultProjectId === savedProj.id) {
              store.linkSheetToProject(sh.id, "");
            }
          });

          const autoLinkCb = document.getElementById("pf-autolink");
          if (autoLinkCb && autoLinkCb.checked) {
            linkedCount += store.autoLinkLeadsToProject(savedProj);
          }

          UI().toast(
            `${isEdit ? "Updated" : "Created"} "${name}"` + (linkedCount ? ` · Connected ${linkedCount} lead(s)!` : "."),
            "success"
          );
          UI().closeModal();
          if (onDone) onDone();
        };
      }
    });
  }

  function openConnectLeadsModal(projectId, onDone) {
    const store = S();
    const st = store.getState();
    const proj = store.getProject(projectId);
    if (!proj) return;

    const leads = st.leads.slice();
    const sheets = st.sheetConnections || [];

    UI().openModal({
      title: `Connect Leads — ${proj.name}`,
      large: true,
      body: `
        ${sheets.length ? `
          <div class="mb-3">
            <b style="font-size:12.5px;display:block;margin-bottom:7px"><i class="fa-solid fa-table" style="color:var(--green)"></i> Link Google Sheets (connects all leads from sheet)</b>
            <div style="display:grid;gap:7px">
              ${sheets.map(sh => {
                const cnt = st.leads.filter(l => l.sheetId === sh.id).length;
                const linked = sh.defaultProjectId === proj.id;
                return `
                  <label style="display:flex;align-items:center;justify-content:space-between;padding:9px 12px;border:1px solid var(--line);border-radius:8px;cursor:pointer;font-size:12px;background:${linked ? "var(--green-tint)" : "#fff"}">
                    <span class="flex items-center gap-2">
                      <input type="checkbox" class="cl-sheet-cb" value="${esc(sh.id)}" ${linked ? "checked" : ""} />
                      <b>${esc(sh.label)}</b>
                    </span>
                    <span class="tag">${cnt} leads</span>
                  </label>
                `;
              }).join("")}
            </div>
          </div>
        ` : ""}

        <div class="flex items-center justify-between mb-2">
          <b style="font-size:12.5px">Select Individual Leads (${leads.length})</b>
          <div class="flex gap-2">
            <button type="button" class="btn xs ghost" id="cl-select-unassigned">Select Unassigned</button>
            <button type="button" class="btn xs ghost" id="cl-select-all">Select All</button>
          </div>
        </div>
        ${leads.length ? `
          <div class="table-wrap" style="max-height:290px;border:1px solid var(--line);border-radius:9px">
            <table>
              <thead><tr><th style="width:34px"></th><th>Buyer</th><th>Current Project</th><th>Source / Sheet</th></tr></thead>
              <tbody>
                ${leads.map(l => {
                  const cp = store.getProject(l.projectId);
                  return `
                    <tr>
                      <td><input type="checkbox" class="cl-lead-cb" value="${esc(l.id)}" data-unassigned="${l.projectId ? "0" : "1"}" ${l.projectId === proj.id ? "checked" : ""} /></td>
                      <td><b>${esc(l.name)}</b><span class="sub-text">${esc(l.phone)}</span></td>
                      <td>${cp ? `<span class="tag">${esc(cp.name)}</span>` : '<span class="text-muted">Unassigned</span>'}</td>
                      <td>${esc(l.sheetLabel || l.source)}${l.campaignName ? `<span class="sub-text">${esc(l.campaignName)}</span>` : ""}</td>
                    </tr>
                  `;
                }).join("")}
              </tbody>
            </table>
          </div>
        ` : '<div class="empty-state" style="padding:22px"><p>No leads in CRM yet. Import from Google Sheets first.</p></div>'}
      `,
      footer: `
        <button type="button" class="btn" id="cl-cancel">Cancel</button>
        <button type="button" class="btn primary" id="cl-save"><i class="fa-solid fa-link"></i>Save Connected Leads</button>
      `,
      onMount: () => {
        document.getElementById("cl-cancel").onclick = UI().closeModal;
        document.getElementById("cl-select-unassigned").onclick = () => {
          document.querySelectorAll('.cl-lead-cb[data-unassigned="1"]').forEach(cb => { cb.checked = true; });
        };
        document.getElementById("cl-select-all").onclick = () => {
          document.querySelectorAll(".cl-lead-cb").forEach(cb => { cb.checked = true; });
        };
        document.getElementById("cl-save").onclick = () => {
          let sheetChanges = 0;
          const sheetSelectedIds = new Set();
          document.querySelectorAll(".cl-sheet-cb").forEach(cb => {
            const sh = sheets.find(x => x.id === cb.value);
            if (!sh) return;
            if (cb.checked) {
              sheetChanges += store.linkSheetToProject(sh.id, proj.id);
              sheetSelectedIds.add(sh.id);
            } else if (sh.defaultProjectId === proj.id) {
              store.linkSheetToProject(sh.id, "");
            }
          });

          const leadCbs = document.querySelectorAll(".cl-lead-cb");
          let connected = 0;
          leadCbs.forEach(cb => {
            const lead = store.getLead(cb.value);
            if (!lead) return;
            if (cb.checked) {
              if (lead.projectId !== proj.id) {
                lead.projectId = proj.id;
                lead.updatedAt = new Date().toISOString();
                connected++;
              }
            } else if (lead.projectId === proj.id && !sheetSelectedIds.has(lead.sheetId)) {
              lead.projectId = "";
              lead.updatedAt = new Date().toISOString();
            }
          });
          store.saveState();
          UI().closeModal();
          const total = st.leads.filter(l => l.projectId === proj.id).length;
          UI().toast(`"${proj.name}" now has ${total} connected lead(s).`, "success");
          if (onDone) onDone();
        };
      }
    });
  }

  function renderProjects(container, rerender, navigate) {
    const store = S();
    const st = store.getState();

    container.innerHTML = `
      <header class="topbar">
        <div class="heading-wrap">
          <button type="button" class="mobile-menu" data-toggle-sidebar><i class="fa-solid fa-bars"></i></button>
          <div class="heading">
            <h1>Projects</h1>
            <p>${st.projects.length} active real-estate layouts with live plot inventory tracking.</p>
          </div>
        </div>
        <div class="top-actions">
          <button type="button" class="btn primary" id="proj-add-btn"><i class="fa-solid fa-plus"></i>Add Project</button>
        </div>
      </header>

      ${st.projects.length ? `<div class="projects-grid">
        ${st.projects.map(p => {
          const avail = Math.max(0, p.totalPlots - p.bookedPlots - p.reservedPlots);
          const bookedPct = Math.min(100, (p.bookedPlots / p.totalPlots) * 100);
          const resPct = Math.min(100 - bookedPct, (p.reservedPlots / p.totalPlots) * 100);
          const leadsCount = st.leads.filter(l => l.projectId === p.id).length;
          const linkedSheets = (st.sheetConnections || []).filter(s => s.defaultProjectId === p.id);
          const badgeCls = p.status === "Sold Out" ? "neutral" : p.status === "Selling Fast" ? "pending" : p.status === "Upcoming" ? "info" : "active";
          return `
            <article class="card project-card">
              <div class="project-cover">
                ${p.image
                  ? `<img src="${esc(p.image)}" alt="${esc(p.name)}" loading="lazy" />`
                  : `<div class="project-cover-placeholder"><i class="fa-solid fa-city"></i><span>${esc(p.location || "Plot Layout")}</span></div>`}
                <div class="project-cover-overlay"></div>
                <div class="project-cover-badges">
                  <span class="project-code-badge">${esc(p.code)}</span>
                  <span class="pill ${badgeCls}" style="box-shadow:0 2px 8px rgba(0,0,0,0.16)">${esc(p.status)}</span>
                </div>
              </div>
              <div class="project-body">
                <div class="project-head" style="margin-bottom:0">
                  <div>
                    <h3 style="margin:0 0 3px">${esc(p.name)}</h3>
                    <small><i class="fa-solid fa-location-dot" style="color:var(--green)"></i> ${esc(p.location)}</small>
                  </div>
                </div>
                ${p.description ? `<p style="margin:0;font-size:12px;color:var(--ink-2);line-height:1.5">${esc(p.description)}</p>` : ""}
                ${linkedSheets.length ? `<div class="flex gap-2 flex-wrap">${linkedSheets.map(s => `<span class="tag"><i class="fa-solid fa-table" style="font-size:9px"></i> ${esc(s.label)}</span>`).join("")}</div>` : ""}
                <div>
                  <div class="flex justify-between" style="font-size:11px;margin-bottom:5px">
                    <span class="text-muted">Inventory (${Math.round(bookedPct + resPct)}% allocated)</span>
                    <b>${avail} available</b>
                  </div>
                  <div class="progress-bar">
                    <div class="seg-booked" style="width:${bookedPct}%"></div>
                    <div class="seg-reserved" style="width:${resPct}%"></div>
                  </div>
                </div>
                <div class="project-stats">
                  <div><strong>${p.totalPlots}</strong><span>Total Plots</span></div>
                  <div><strong class="positive">${p.bookedPlots}</strong><span>Booked</span></div>
                  <div><strong>${p.reservedPlots}</strong><span>Reserved</span></div>
                </div>
                <div class="flex justify-between" style="font-size:12px">
                  <span><span class="text-muted">Rate:</span> <b>${store.formatCurrency(p.pricePerSqft)}/sq.ft</b></span>
                  <span><span class="text-muted">Avg Plot:</span> <b>${p.avgPlotSqft} sq.ft</b></span>
                </div>
                <div class="project-foot" style="margin-top:auto">
                  <div class="flex gap-2 flex-wrap">
                    <button type="button" class="btn xs primary" data-proj-leads="${esc(p.id)}"><i class="fa-solid fa-users"></i>${leadsCount} Leads</button>
                    <button type="button" class="btn xs" data-proj-connect="${esc(p.id)}" title="Connect leads or Google Sheets"><i class="fa-solid fa-link"></i>Connect</button>
                  </div>
                  <div class="flex gap-1">
                    <button type="button" class="icon-btn" data-edit-proj="${esc(p.id)}" title="Edit & Change Photo"><i class="fa-solid fa-pen"></i></button>
                    <button type="button" class="icon-btn danger" data-del-proj="${esc(p.id)}" title="Delete"><i class="fa-solid fa-trash"></i></button>
                  </div>
                </div>
              </div>
            </article>
          `;
        }).join("")}
      </div>` : `<div class="card empty-state" style="padding:44px 20px"><i class="fa-solid fa-building"></i><p>No projects added yet.</p><p>Add your real-estate layouts to track plot inventory and tag incoming Google Sheet leads.</p><button type="button" class="btn primary" id="proj-empty-add"><i class="fa-solid fa-plus"></i>Add Your First Project</button></div>`}
    `;

    document.getElementById("proj-add-btn").onclick = () => openProjectModal(null, rerender);
    const projEmptyAdd = document.getElementById("proj-empty-add");
    if (projEmptyAdd) projEmptyAdd.onclick = () => openProjectModal(null, rerender);
    container.querySelectorAll("[data-proj-leads]").forEach(btn => {
      btn.onclick = () => {
        LeadsUI().filterByProject(btn.dataset.projLeads);
        navigate("leads");
      };
    });
    container.querySelectorAll("[data-proj-connect]").forEach(btn => {
      btn.onclick = () => openConnectLeadsModal(btn.dataset.projConnect, rerender);
    });
    container.querySelectorAll("[data-edit-proj]").forEach(btn => {
      btn.onclick = () => openProjectModal(store.getProject(btn.dataset.editProj), rerender);
    });
    container.querySelectorAll("[data-del-proj]").forEach(btn => {
      btn.onclick = () => {
        const p = store.getProject(btn.dataset.delProj);
        if (!p) return;
        UI().confirmDialog("Delete Project", `Remove "${p.name}"? Existing leads will remain unassigned.`, "Delete", () => {
          store.deleteProject(p.id);
          UI().toast("Project deleted.", "info");
          rerender();
        });
      };
    });
  }

  function renderAnalytics(container, rerender) {
    const store = S();
    const st = store.getState();
    const rangeDays = Number(st.settings.dateRangeDays) || 30;
    const leads = store.filterByRange(st.leads, "createdAt", rangeDays);
    const events = store.filterByRange(st.metaEvents, "createdAt", rangeDays);

    const srcColors = {
      "Meta Ads": "#1877f2",
      "Google Ads": "#e8a13e",
      "Website": "#087f5b",
      "Referral": "#7c4ddb",
      "Walk-in": "#0e9aa7",
      "WhatsApp": "#10b981"
    };
    const sourceSegments = store.SOURCES.map(src => ({
      label: src,
      value: leads.filter(l => l.source === src).length,
      color: srcColors[src] || "#718078"
    })).filter(s => s.value > 0);

    const metaEventCounts = ["Lead", "Contact", "QualifiedLead", "Schedule", "Purchase"].map(ev =>
      events.filter(e => e.eventName === ev).length
    );

    const totalVal = leads.reduce((s, l) => s + (Number(l.budget) || 0), 0);
    const bookedCount = leads.filter(l => l.stage === "Booked").length;
    const convRate = leads.length ? ((bookedCount / leads.length) * 100).toFixed(1) : "0.0";
    const avgDeal = bookedCount ? (leads.filter(l => l.stage === "Booked").reduce((s, l) => s + (Number(l.budget) || 0), 0) / bookedCount) : 0;
    const metaSent = events.filter(e => e.status === "Sent").length;
    const metaRate = events.length ? ((metaSent / events.length) * 100).toFixed(1) : "0.0";

    const projRows = st.projects.map(p => {
      const pLeads = leads.filter(l => l.projectId === p.id);
      const visits = pLeads.filter(l => ["Site visit", "Booked"].includes(l.stage)).length;
      const booked = pLeads.filter(l => l.stage === "Booked").length;
      const rev = pLeads.filter(l => l.stage === "Booked").reduce((s, l) => s + (Number(l.budget) || 0), 0);
      const rate = pLeads.length ? Math.round((booked / pLeads.length) * 100) : 0;
      return { p, count: pLeads.length, visits, booked, rev, rate };
    });

    container.innerHTML = `
      <header class="topbar">
        <div class="heading-wrap">
          <button type="button" class="mobile-menu" data-toggle-sidebar><i class="fa-solid fa-bars"></i></button>
          <div class="heading">
            <h1>Analytics</h1>
            <p>Conversion performance, lead source attribution, and project ROI.</p>
          </div>
        </div>
        <div class="top-actions">
          <select class="select" id="ana-range">
            <option value="7" ${rangeDays === 7 ? "selected" : ""}>Last 7 days</option>
            <option value="30" ${rangeDays === 30 ? "selected" : ""}>Last 30 days</option>
            <option value="90" ${rangeDays === 90 ? "selected" : ""}>Last 90 days</option>
            <option value="9999" ${rangeDays >= 9999 ? "selected" : ""}>All time</option>
          </select>
          <button type="button" class="btn" id="ana-export"><i class="fa-solid fa-download"></i>Export Report</button>
        </div>
      </header>

      <section class="kpis">
        <article class="card kpi">
          <div class="kpi-top">Pipeline Value <span class="kpi-icon"><i class="fa-solid fa-sack-dollar"></i></span></div>
          <strong>${store.formatCurrency(totalVal, true)}</strong>
          <small>${leads.length} leads in period</small>
        </article>
        <article class="card kpi">
          <div class="kpi-top">Booking Conversion <span class="kpi-icon purple"><i class="fa-solid fa-percent"></i></span></div>
          <strong>${convRate}%</strong>
          <small>${bookedCount} closed bookings</small>
        </article>
        <article class="card kpi">
          <div class="kpi-top">Avg Deal Value <span class="kpi-icon blue"><i class="fa-solid fa-chart-simple"></i></span></div>
          <strong>${store.formatCurrency(avgDeal, true)}</strong>
          <small>Per booked plot</small>
        </article>
        <article class="card kpi">
          <div class="kpi-top">Meta Event Success <span class="kpi-icon"><i class="fa-brands fa-meta"></i></span></div>
          <strong>${metaRate}%</strong>
          <small>${metaSent} of ${events.length} sent</small>
        </article>
      </section>

      <section class="grid-2">
        <article class="card panel">
          <div class="panel-head"><h3><i class="fa-solid fa-chart-pie"></i>Lead Source Attribution</h3></div>
          ${sourceSegments.length
            ? Charts().renderDonutChart(sourceSegments, "Leads", String(leads.length))
            : '<div class="empty-state"><p>No leads in this period.</p></div>'}
        </article>

        <article class="card panel">
          <div class="panel-head"><h3><i class="fa-brands fa-meta"></i>Meta Events Breakdown</h3></div>
          ${Charts().renderBarChart(
            ["Lead", "Contact", "Qualified", "Visit", "Purchase"],
            metaEventCounts,
            ["#287be8", "#d4891c", "#7c4ddb", "#0e9aa7", "#087f5b"],
            { title: "Meta Events by Type" }
          )}
        </article>
      </section>

      <section class="card panel">
        <div class="panel-head"><h3><i class="fa-solid fa-building"></i>Project Performance</h3></div>
        <div class="table-wrap">
          <table>
            <thead>
              <tr><th>Project</th><th>Leads</th><th>Site Visits</th><th>Bookings</th><th>Booked Value</th><th>Conversion</th></tr>
            </thead>
            <tbody>
              ${projRows.length ? projRows.map(r => `
                <tr>
                  <td><b>${esc(r.p.name)}</b><span class="sub-text">${esc(r.p.code)} · ${esc(r.p.location)}</span></td>
                  <td>${r.count}</td>
                  <td>${r.visits}</td>
                  <td><b>${r.booked}</b></td>
                  <td class="positive"><b>${store.formatCurrency(r.rev, true)}</b></td>
                  <td>
                    <div class="flex items-center gap-2">
                      <div class="progress-bar" style="width:80px"><div class="seg-booked" style="width:${r.rate}%"></div></div>
                      <span>${r.rate}%</span>
                    </div>
                  </td>
                </tr>
              `).join("") : '<tr><td colspan="6"><div class="empty-state" style="padding:20px"><p>No projects yet. Add projects to compare lead conversion.</p></div></td></tr>'}
            </tbody>
          </table>
        </div>
      </section>
    `;

    document.getElementById("ana-range").onchange = (e) => {
      st.settings.dateRangeDays = Number(e.target.value);
      store.saveState();
      rerender();
    };
    document.getElementById("ana-export").onclick = () => {
      store.exportCSV(
        "plotlead_analytics_projects.csv",
        ["Project", "Code", "Location", "Leads", "Site Visits", "Bookings", "Booked Value", "Conversion %"],
        projRows.map(r => [r.p.name, r.p.code, r.p.location, r.count, r.visits, r.booked, r.rev, r.rate])
      );
      UI().toast("Analytics report exported.", "success");
    };
  }

  window.PlotLeadViewsCore = {
    renderDashboard,
    renderProjects,
    renderAnalytics
  };
})();
