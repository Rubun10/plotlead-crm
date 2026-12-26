(function () {
  const S = () => window.PlotLeadStore;
  const UI = () => window.PlotLeadUI;
  const esc = (v) => S().escapeHtml(v);

  const filterState = {
    search: "",
    stage: "all",
    projectId: "all",
    source: "all",
    sheetId: "all",
    sortField: "createdAt",
    sortDir: "desc",
    selectedIds: new Set(),
    fuTab: "today",
    fuPriority: "all",
    pipelineProject: "all"
  };

  function openLeadForm(existingLead, onDone) {
    const store = S();
    const st = store.getState();
    const isEdit = !!existingLead;
    const lead = existingLead || {
      name: "", phone: "", email: "",
      projectId: st.projects[0] ? st.projects[0].id : "",
      stage: "New lead", source: "Meta Ads", budget: "",
      plotInterest: "", remarks: "", assignedTo: st.team[0] ? st.team[0].id : "rep_1"
    };

    const projectOptions = `<option value="">Unassigned</option>` + st.projects.map(p =>
      `<option value="${esc(p.id)}" ${p.id === lead.projectId ? "selected" : ""}>${esc(p.code)} — ${esc(p.name)}</option>`
    ).join("");
    const stageOptions = store.STAGES.map(s =>
      `<option value="${esc(s.key)}" ${s.key === lead.stage ? "selected" : ""}>${esc(s.label)}</option>`
    ).join("");
    const sourceOptions = store.SOURCES.map(src =>
      `<option value="${esc(src)}" ${src === lead.source ? "selected" : ""}>${esc(src)}</option>`
    ).join("");
    const repOptions = st.team.map(r =>
      `<option value="${esc(r.id)}" ${r.id === lead.assignedTo ? "selected" : ""}>${esc(r.name)} (${esc(r.role)})</option>`
    ).join("");

    UI().openModal({
      title: isEdit ? `Edit Lead — ${lead.name}` : "Add New Lead",
      body: `
        <form id="lead-form" class="form-grid">
          <div class="form-field">
            <label for="lf-name">Full Name *</label>
            <input class="input" id="lf-name" required value="${esc(lead.name)}" placeholder="Enter buyer full name" />
          </div>
          <div class="form-field">
            <label for="lf-phone">Phone Number *</label>
            <input class="input" id="lf-phone" required value="${esc(lead.phone)}" placeholder="+91 98400 00000" />
          </div>
          <div class="form-field">
            <label for="lf-email">Email Address</label>
            <input class="input" id="lf-email" type="email" value="${esc(lead.email)}" placeholder="name@company.com" />
          </div>
          <div class="form-field">
            <label for="lf-project">Project</label>
            <select class="select" id="lf-project">${projectOptions}</select>
          </div>
          <div class="form-field">
            <label for="lf-stage">Pipeline Stage</label>
            <select class="select" id="lf-stage">${stageOptions}</select>
          </div>
          <div class="form-field">
            <label for="lf-source">Lead Source</label>
            <select class="select" id="lf-source">${sourceOptions}</select>
          </div>
          <div class="form-field">
            <label for="lf-budget">Budget (${esc(st.settings.currency)})</label>
            <input class="input" id="lf-budget" type="number" min="0" value="${esc(lead.budget || "")}" placeholder="e.g. 2500000" />
          </div>
          <div class="form-field">
            <label for="lf-assigned">Assign To</label>
            <select class="select" id="lf-assigned">${repOptions}</select>
          </div>
          <div class="form-field full">
            <label for="lf-plot">Plot Preference / Size</label>
            <input class="input" id="lf-plot" value="${esc(lead.plotInterest)}" placeholder="e.g. East-facing 1500 sq.ft corner plot" />
          </div>
          <div class="form-field full">
            <label for="lf-remarks">Remarks</label>
            <textarea class="textarea" id="lf-remarks" placeholder="Sales follow-up remarks...">${esc(lead.remarks || "")}</textarea>
          </div>
          ${!isEdit ? `
            <div class="form-field full">
              <label for="lf-note">Initial Note</label>
              <textarea class="textarea" id="lf-note" placeholder="Add call summary, campaign name, or buyer requirements..."></textarea>
            </div>
            <div class="form-field full">
              <label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-weight:500">
                <input type="checkbox" id="lf-meta" ${st.meta.autoSync ? "checked" : ""} />
                Send mapped Meta Ads Dataset event automatically
              </label>
            </div>
          ` : ""}
        </form>
      `,
      footer: `
        <button type="button" class="btn" id="lf-cancel">Cancel</button>
        <button type="button" class="btn primary" id="lf-save"><i class="fa-solid fa-check"></i>${isEdit ? "Save Changes" : "Create Lead"}</button>
      `,
      onMount: () => {
        document.getElementById("lf-cancel").onclick = UI().closeModal;
        document.getElementById("lf-save").onclick = async () => {
          const name = document.getElementById("lf-name").value.trim();
          const phone = document.getElementById("lf-phone").value.trim();
          if (!name || !phone) {
            UI().toast("Please enter both name and phone number.", "warning");
            return;
          }
          const data = {
            name,
            phone,
            email: document.getElementById("lf-email").value.trim(),
            projectId: document.getElementById("lf-project").value,
            stage: document.getElementById("lf-stage").value,
            source: document.getElementById("lf-source").value,
            budget: Number(document.getElementById("lf-budget").value) || 0,
            assignedTo: document.getElementById("lf-assigned").value,
            plotInterest: document.getElementById("lf-plot").value.trim(),
            remarks: document.getElementById("lf-remarks").value.trim()
          };
          if (isEdit) {
            const res = await store.updateLead(lead.id, data);
            UI().closeModal();
            if (res && res.evt) {
              UI().toast(`Updated ${name} & sent Meta ${res.evt.eventName} (${res.evt.status})`, res.evt.status === "Sent" ? "success" : "warning");
            } else {
              UI().toast(`Lead "${name}" updated.`, "success");
            }
          } else {
            data.noteText = document.getElementById("lf-note").value.trim();
            const fireMeta = document.getElementById("lf-meta").checked;
            const res = await store.addLead(data, { fireMeta });
            UI().closeModal();
            if (res.evt) {
              UI().toast(`Added ${name} · Meta event ${res.evt.eventName}: ${res.evt.status}`, res.evt.status === "Sent" ? "success" : "warning");
            } else {
              UI().toast(`Lead "${name}" added successfully.`, "success");
            }
          }
          if (onDone) onDone();
        };
      }
    });
  }

  function openFollowupForm(preselectedLeadId, onDone, existingFollowup) {
    const store = S();
    const st = store.getState();
    const isEdit = !!existingFollowup;
    const fu = existingFollowup || {
      leadId: preselectedLeadId || "",
      title: "",
      type: "Call",
      priority: "High",
      dueAt: store.todayLocalDateTime(17, 0),
      assignedTo: (st.team[0] && st.team[0].id) || "rep_1",
      notes: ""
    };

    const leadOpts = st.leads.map(l =>
      `<option value="${esc(l.id)}" ${l.id === fu.leadId ? "selected" : ""}>${esc(l.name)} — ${esc(l.phone)}</option>`
    ).join("");
    const repOpts = st.team.map(r =>
      `<option value="${esc(r.id)}" ${r.id === fu.assignedTo ? "selected" : ""}>${esc(r.name)}</option>`
    ).join("");
    const typeOpts = store.FOLLOWUP_TYPES.map(t => `<option value="${esc(t)}" ${t === fu.type ? "selected" : ""}>${esc(t)}</option>`).join("");

    UI().openModal({
      title: isEdit ? "Edit Follow-up" : "Schedule Follow-up",
      body: `
        <div class="form-grid">
          <div class="form-field full">
            <label for="fu-lead">Lead *</label>
            <select class="select" id="fu-lead" ${isEdit ? "disabled" : ""}>${leadOpts || '<option value="">No leads available</option>'}</select>
          </div>
          <div class="form-field full">
            <label for="fu-title">Task Title *</label>
            <input class="input" id="fu-title" value="${esc(fu.title)}" placeholder="e.g. Call to confirm Saturday site visit" />
          </div>
          <div class="form-field">
            <label for="fu-type">Activity Type</label>
            <select class="select" id="fu-type">${typeOpts}</select>
          </div>
          <div class="form-field">
            <label for="fu-priority">Priority</label>
            <select class="select" id="fu-priority">
              <option value="High" ${fu.priority === "High" ? "selected" : ""}>High</option>
              <option value="Medium" ${fu.priority === "Medium" ? "selected" : ""}>Medium</option>
              <option value="Low" ${fu.priority === "Low" ? "selected" : ""}>Low</option>
            </select>
          </div>
          <div class="form-field full">
            <label for="fu-due">Due Date & Time</label>
            <input class="input" type="datetime-local" id="fu-due" value="${esc(String(fu.dueAt || "").slice(0, 16))}" />
            <div class="preset-pills">
              <button type="button" class="btn xs" data-fu-preset="0">Today</button>
              <button type="button" class="btn xs" data-fu-preset="1">Tomorrow</button>
              <button type="button" class="btn xs" data-fu-preset="3">+3 Days</button>
              <button type="button" class="btn xs" data-fu-preset="7">Next Week</button>
            </div>
          </div>
          <div class="form-field full">
            <label for="fu-rep">Assigned To</label>
            <select class="select" id="fu-rep">${repOpts}</select>
          </div>
          <div class="form-field full">
            <label for="fu-notes">Notes</label>
            <textarea class="textarea" id="fu-notes" placeholder="Talking points or site visit directions...">${esc(fu.notes || "")}</textarea>
          </div>
        </div>
      `,
      footer: `
        <button type="button" class="btn" id="fu-cancel">Cancel</button>
        <button type="button" class="btn primary" id="fu-save"><i class="fa-solid ${isEdit ? "fa-check" : "fa-calendar-plus"}"></i>${isEdit ? "Save Changes" : "Schedule"}</button>
      `,
      onMount: () => {
        const dueInp = document.getElementById("fu-due");
        document.querySelectorAll("[data-fu-preset]").forEach(btn => {
          btn.onclick = () => {
            const days = Number(btn.dataset.fuPreset);
            const d = new Date();
            d.setDate(d.getDate() + days);
            if (days === 0) {
              d.setHours(Math.min(20, Math.max(10, d.getHours() + 1)), 0, 0, 0);
            } else {
              d.setHours(11, 0, 0, 0);
            }
            dueInp.value = store.toLocalDateTimeInput(d);
          };
        });
        document.getElementById("fu-cancel").onclick = UI().closeModal;
        document.getElementById("fu-save").onclick = () => {
          const leadId = document.getElementById("fu-lead").value;
          const title = document.getElementById("fu-title").value.trim();
          if ((!isEdit && !leadId) || !title) {
            UI().toast("Select a lead and enter a task title.", "warning");
            return;
          }
          const data = {
            title,
            type: document.getElementById("fu-type").value,
            priority: document.getElementById("fu-priority").value,
            dueAt: document.getElementById("fu-due").value,
            assignedTo: document.getElementById("fu-rep").value,
            notes: document.getElementById("fu-notes").value
          };
          if (isEdit) {
            store.updateFollowup(fu.id, data);
            UI().toast("Follow-up updated.", "success");
          } else {
            data.leadId = leadId;
            store.addFollowup(data);
            UI().toast("Follow-up scheduled.", "success");
          }
          UI().closeModal();
          if (onDone) onDone();
        };
      }
    });
  }

  function openLeadDrawer(leadId, onRefresh) {
    const store = S();
    const lead = store.getLead(leadId);
    if (!lead) return;
    const proj = store.getProject(lead.projectId);
    const rep = store.getRep(lead.assignedTo);
    const stageMeta = store.getStageMeta(lead.stage);
    const cleanPhone = (lead.phone || "").replace(/\D/g, "");
    const leadEvents = store.getState().metaEvents.filter(e => e.leadId === lead.id);
    const leadTasks = store.getState().followups.filter(f => f.leadId === lead.id);

    const stageOpts = store.STAGES.map(s =>
      `<option value="${esc(s.key)}" ${s.key === lead.stage ? "selected" : ""}>${esc(s.label)}</option>`
    ).join("");

    UI().openDrawer({
      title: lead.name,
      subtitle: `${proj ? proj.name : "Unassigned Project"} · Added ${store.formatTimeAgo(lead.createdAt)}`,
      body: `
        <div class="flex items-center justify-between gap-2 flex-wrap mb-4">
          <span class="pill ${stageMeta.pill}">${esc(lead.stage)}</span>
          <div class="flex gap-2">
            ${cleanPhone ? `<a class="btn sm" href="tel:${esc(cleanPhone)}"><i class="fa-solid fa-phone"></i>Call</a>` : ""}
            ${cleanPhone ? `<a class="btn sm" href="https://wa.me/${esc(cleanPhone)}" target="_blank" rel="noopener"><i class="fa-brands fa-whatsapp" style="color:#16a34a"></i>WhatsApp</a>` : ""}
            <button type="button" class="btn sm" id="dr-edit"><i class="fa-solid fa-pen"></i>Edit</button>
          </div>
        </div>

        <div class="form-field mb-3">
          <label>Quick Stage Change</label>
          <select class="select" id="dr-stage">${stageOpts}</select>
        </div>

        <div class="card mb-4" style="padding:14px;box-shadow:none;background:#f8fbf9">
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;font-size:12px">
            <div><span class="sub-text">Phone</span><b>${esc(lead.phone)}</b></div>
            <div><span class="sub-text">Email</span><b>${esc(lead.email || "—")}</b></div>
            <div><span class="sub-text">Budget</span><b class="positive">${store.formatCurrency(lead.budget)}</b></div>
            <div><span class="sub-text">Source</span><b>${esc(lead.source)}${lead.platform ? ` (${esc(lead.platform)})` : ""}</b></div>
            <div><span class="sub-text">Assigned To</span><b>${esc(rep.name)}</b></div>
            <div><span class="sub-text">Plot Interest</span><b>${esc(lead.plotInterest || "—")}</b></div>
          </div>
          ${(lead.campaignName || lead.adName || lead.formName || lead.sheetLabel) ? `
            <div style="margin-top:11px;padding-top:10px;border-top:1px solid var(--line);font-size:11px;color:var(--muted);display:flex;flex-wrap:wrap;gap:6px">
              ${lead.sheetLabel ? `<span class="tag"><i class="fa-solid fa-table"></i> ${esc(lead.sheetLabel)}</span>` : ""}
              ${lead.campaignName ? `<span class="tag">Campaign: ${esc(lead.campaignName)}</span>` : ""}
              ${lead.formName ? `<span class="tag">Form: ${esc(lead.formName)}</span>` : ""}
              ${lead.adName ? `<span class="tag">Ad: ${esc(lead.adName)}</span>` : ""}
            </div>
          ` : ""}
        </div>

        ${lead.remarks ? `
          <div class="mb-4" style="padding:11px 13px;border-radius:10px;background:var(--amber-soft);border:1px solid #f4dcb2">
            <b style="font-size:11.5px;color:#8a5308;display:flex;align-items:center;gap:6px;margin-bottom:4px">
              <i class="fa-solid fa-comment-dots"></i>Remarks from Sheet
            </b>
            <div style="font-size:12.2px;color:#4f3209;line-height:1.5;white-space:pre-wrap">${esc(lead.remarks)}</div>
          </div>
        ` : ""}

        ${(lead.questions && lead.questions.length) ? `
          <div class="mb-4">
            <b style="font-size:13px;display:block;margin-bottom:8px">Form Questions & Answers (${lead.questions.length})</b>
            <div class="card" style="padding:11px 13px;box-shadow:none;background:#f5faf7;display:grid;gap:10px">
              ${lead.questions.map(qa => `
                <div style="font-size:12px;border-bottom:1px solid var(--line-soft);padding-bottom:8px">
                  <div style="color:var(--muted);font-size:11px;margin-bottom:2px;line-height:1.4">${esc(qa.question)}</div>
                  <div style="color:var(--ink);font-weight:600;line-height:1.4">${esc(qa.answer)}</div>
                </div>
              `).join("")}
            </div>
          </div>
        ` : ""}

        <div class="flex items-center justify-between mb-2">
          <b style="font-size:13px">Follow-ups (${leadTasks.length})</b>
          <button type="button" class="btn xs primary" id="dr-add-fu"><i class="fa-solid fa-plus"></i>Add Task</button>
        </div>
        <div class="mb-4" style="display:grid;gap:7px">
          ${leadTasks.length ? leadTasks.map(t => `
            <div style="display:flex;align-items:center;justify-content:space-between;padding:9px 11px;border:1px solid var(--line);border-radius:8px;font-size:12px;${t.completed ? "opacity:.6" : ""}">
              <div>
                <b style="${t.completed ? "text-decoration:line-through" : ""}">${esc(t.title)}</b>
                <span class="sub-text">${esc(t.type)} · Due ${store.formatDateTime(t.dueAt)}</span>
              </div>
              <div class="flex items-center gap-2">
                <span class="pill ${t.completed ? "completed" : t.priority.toLowerCase()}">${t.completed ? "Done" : esc(t.priority)}</span>
                <button type="button" class="icon-btn" data-dr-edit-fu="${esc(t.id)}" title="Edit follow-up"><i class="fa-solid fa-pen"></i></button>
              </div>
            </div>
          `).join("") : '<small class="text-muted">No follow-ups scheduled yet.</small>'}
        </div>

        <div class="flex items-center justify-between mb-2">
          <b style="font-size:13px">Meta Ads Events (${leadEvents.length})</b>
          <button type="button" class="btn xs" id="dr-send-meta"><i class="fa-brands fa-meta"></i>Send Event</button>
        </div>
        <div class="mb-4" style="display:grid;gap:7px">
          ${leadEvents.length ? leadEvents.map(ev => `
            <div style="display:flex;align-items:center;justify-content:space-between;padding:9px 11px;border:1px solid var(--line);border-radius:8px;font-size:12px">
              <div><b>${esc(ev.eventName)}</b><span class="sub-text">${store.formatDateTime(ev.createdAt)}</span></div>
              <span class="pill ${ev.status.toLowerCase()}">${esc(ev.status)}</span>
            </div>
          `).join("") : '<small class="text-muted">No Meta events sent for this lead yet.</small>'}
        </div>

        <b style="font-size:13px;display:block;margin-bottom:8px">Notes & Activity</b>
        <div class="flex gap-2 mb-3">
          <input class="input" id="dr-note-input" placeholder="Log a call note or update..." style="flex:1" />
          <button type="button" class="btn primary sm" id="dr-note-add">Add</button>
        </div>
        <div class="timeline">
          ${(lead.notes || []).length ? lead.notes.map(n => `
            <div class="timeline-item">
              <div>${esc(n.text)}</div>
              <small>${esc(n.by || "Admin")} · ${store.formatDateTime(n.at)}</small>
            </div>
          `).join("") : '<small class="text-muted">No activity recorded yet.</small>'}
        </div>
      `,
      footer: `
        <button type="button" class="btn danger" id="dr-delete" style="margin-right:auto"><i class="fa-solid fa-trash"></i>Delete</button>
        <button type="button" class="btn" id="dr-close">Close</button>
      `,
      onMount: () => {
        document.getElementById("dr-close").onclick = UI().closeDrawer;
        document.getElementById("dr-edit").onclick = () => {
          UI().closeDrawer();
          openLeadForm(lead, onRefresh);
        };
        document.getElementById("dr-delete").onclick = () => {
          UI().confirmDialog("Delete Lead", `Delete "${lead.name}" and its follow-ups permanently?`, "Delete", () => {
            store.deleteLead(lead.id);
            UI().closeDrawer();
            UI().toast("Lead deleted.", "info");
            if (onRefresh) onRefresh();
          });
        };
        document.getElementById("dr-stage").onchange = async (e) => {
          const res = await store.updateLead(lead.id, { stage: e.target.value });
          if (res && res.evt) {
            UI().toast(`Moved to ${e.target.value} · Meta ${res.evt.eventName}: ${res.evt.status}`, res.evt.status === "Sent" ? "success" : "warning");
          } else {
            UI().toast(`Moved to ${e.target.value}.`, "success");
          }
          openLeadDrawer(lead.id, onRefresh);
          if (onRefresh) onRefresh();
        };
        document.getElementById("dr-add-fu").onclick = () => {
          openFollowupForm(lead.id, () => {
            openLeadDrawer(lead.id, onRefresh);
            if (onRefresh) onRefresh();
          });
        };
        document.querySelectorAll("[data-dr-edit-fu]").forEach(btn => {
          btn.onclick = () => {
            const fu = store.getState().followups.find(x => x.id === btn.dataset.drEditFu);
            if (!fu) return;
            openFollowupForm(lead.id, () => {
              openLeadDrawer(lead.id, onRefresh);
              if (onRefresh) onRefresh();
            }, fu);
          };
        });
        document.getElementById("dr-send-meta").onclick = async () => {
          const projObj = store.getProject(lead.projectId);
          const ev = await store.sendTestEvent({
            leadId: lead.id,
            leadName: lead.name,
            projectName: projObj ? projObj.code : "Unassigned",
            eventName: "QualifiedLead",
            value: lead.budget,
            email: lead.email,
            phone: lead.phone
          });
          UI().toast(`Sent ${ev.eventName}: ${ev.status}`, ev.status === "Sent" ? "success" : "warning");
          openLeadDrawer(lead.id, onRefresh);
          if (onRefresh) onRefresh();
        };
        document.getElementById("dr-note-add").onclick = () => {
          const inp = document.getElementById("dr-note-input");
          if (!inp.value.trim()) return;
          store.addLeadNote(lead.id, inp.value);
          UI().toast("Note added.", "success");
          openLeadDrawer(lead.id, onRefresh);
          if (onRefresh) onRefresh();
        };
      }
    });
  }

  function renderAllLeads(container, rerender) {
    const store = S();
    const st = store.getState();

    let rows = st.leads.slice();
    if (filterState.search.trim()) {
      const q = filterState.search.trim().toLowerCase();
      rows = rows.filter(l =>
        (l.name || "").toLowerCase().includes(q) ||
        (l.phone || "").toLowerCase().includes(q) ||
        (l.email || "").toLowerCase().includes(q) ||
        (l.plotInterest || "").toLowerCase().includes(q) ||
        (l.remarks || "").toLowerCase().includes(q) ||
        (l.campaignName || "").toLowerCase().includes(q) ||
        (l.questions || []).some(qa => (qa.answer || "").toLowerCase().includes(q) || (qa.question || "").toLowerCase().includes(q))
      );
    }
    if (filterState.stage !== "all") rows = rows.filter(l => l.stage === filterState.stage);
    if (filterState.projectId !== "all") rows = rows.filter(l => l.projectId === filterState.projectId);
    if (filterState.source !== "all") rows = rows.filter(l => l.source === filterState.source);
    if (filterState.sheetId !== "all") rows = rows.filter(l => l.sheetId === filterState.sheetId);

    const dir = filterState.sortDir === "asc" ? 1 : -1;
    rows.sort((a, b) => {
      const f = filterState.sortField;
      if (f === "budget") return ((Number(a.budget) || 0) - (Number(b.budget) || 0)) * dir;
      if (f === "name") return String(a.name).localeCompare(String(b.name)) * dir;
      if (f === "stage") return String(a.stage).localeCompare(String(b.stage)) * dir;
      return (new Date(a.createdAt) - new Date(b.createdAt)) * dir;
    });

    const selectedCount = filterState.selectedIds.size;
    const allChecked = rows.length > 0 && rows.every(r => filterState.selectedIds.has(r.id));
    const totalBudget = rows.reduce((s, l) => s + (Number(l.budget) || 0), 0);

    container.innerHTML = `
      <header class="topbar">
        <div class="heading-wrap">
          <button type="button" class="mobile-menu" data-toggle-sidebar><i class="fa-solid fa-bars"></i></button>
          <div class="heading">
            <h1>All Leads</h1>
            <p>${rows.length} matching leads · Pipeline value ${store.formatCurrency(totalBudget, true)}</p>
          </div>
        </div>
        <div class="top-actions">
          <button type="button" class="btn" id="leads-export-btn"><i class="fa-solid fa-download"></i>Export CSV</button>
          <button type="button" class="btn primary" id="leads-add-btn"><i class="fa-solid fa-plus"></i>Add Lead</button>
        </div>
      </header>

      <section class="card panel">
        <div class="panel-head">
          <div class="filters">
            <div class="search-box">
              <i class="fa-solid fa-magnifying-glass"></i>
              <input class="input" id="leads-search" placeholder="Search name, phone, email..." value="${esc(filterState.search)}" />
            </div>
            <select id="leads-filter-stage">
              <option value="all">All stages</option>
              ${store.STAGES.map(s => `<option value="${esc(s.key)}" ${filterState.stage === s.key ? "selected" : ""}>${esc(s.label)}</option>`).join("")}
            </select>
            <select id="leads-filter-project">
              <option value="all">All projects</option>
              ${st.projects.map(p => `<option value="${esc(p.id)}" ${filterState.projectId === p.id ? "selected" : ""}>${esc(p.code)} — ${esc(p.name)}</option>`).join("")}
            </select>
            <select id="leads-filter-source">
              <option value="all">All sources</option>
              ${store.SOURCES.map(src => `<option value="${esc(src)}" ${filterState.source === src ? "selected" : ""}>${esc(src)}</option>`).join("")}
            </select>
            ${(st.sheetConnections || []).length ? `
              <select id="leads-filter-sheet">
                <option value="all">All Google Sheets</option>
                ${st.sheetConnections.map(sh => `<option value="${esc(sh.id)}" ${filterState.sheetId === sh.id ? "selected" : ""}>${esc(sh.label)}</option>`).join("")}
              </select>
            ` : ""}
            ${(filterState.search || filterState.stage !== "all" || filterState.projectId !== "all" || filterState.source !== "all" || filterState.sheetId !== "all")
              ? `<button type="button" class="btn sm ghost" id="leads-clear-filters">Clear</button>` : ""}
          </div>
        </div>

        ${selectedCount > 0 ? `
          <div class="bulk-bar">
            <span><b>${selectedCount}</b> lead${selectedCount > 1 ? "s" : ""} selected</span>
            <div class="flex gap-2 flex-wrap">
              <select class="select" id="bulk-stage-select" style="padding:5px 8px;font-size:11.5px">
                <option value="">Move to stage...</option>
                ${store.STAGES.map(s => `<option value="${esc(s.key)}">${esc(s.label)}</option>`).join("")}
              </select>
              ${st.projects.length ? `
                <select class="select" id="bulk-project-select" style="padding:5px 8px;font-size:11.5px">
                  <option value="">Connect to project...</option>
                  ${st.projects.map(p => `<option value="${esc(p.id)}">${esc(p.code)} — ${esc(p.name)}</option>`).join("")}
                </select>
              ` : ""}
              <button type="button" class="btn sm danger" id="bulk-delete-btn"><i class="fa-solid fa-trash"></i>Delete Selected</button>
              <button type="button" class="btn sm ghost" id="bulk-clear-btn">Cancel</button>
            </div>
          </div>
        ` : ""}

        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th style="width:34px"><input type="checkbox" id="leads-check-all" ${allChecked ? "checked" : ""} aria-label="Select all leads" /></th>
                <th class="sortable" data-sort="name">Buyer ${filterState.sortField === "name" ? (filterState.sortDir === "asc" ? "↑" : "↓") : ""}</th>
                <th>Project</th>
                <th class="sortable" data-sort="stage">Stage ${filterState.sortField === "stage" ? (filterState.sortDir === "asc" ? "↑" : "↓") : ""}</th>
                <th>Source</th>
                <th class="sortable" data-sort="budget">Budget ${filterState.sortField === "budget" ? (filterState.sortDir === "asc" ? "↑" : "↓") : ""}</th>
                <th>Owner</th>
                <th class="sortable" data-sort="createdAt">Added ${filterState.sortField === "createdAt" ? (filterState.sortDir === "asc" ? "↑" : "↓") : ""}</th>
                <th class="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              ${rows.length ? rows.map(l => {
                const proj = store.getProject(l.projectId);
                const rep = store.getRep(l.assignedTo);
                const sm = store.getStageMeta(l.stage);
                return `
                  <tr class="clickable-row" data-lead-row="${esc(l.id)}">
                    <td data-stop><input type="checkbox" class="lead-row-check" value="${esc(l.id)}" ${filterState.selectedIds.has(l.id) ? "checked" : ""} aria-label="Select ${esc(l.name)}" /></td>
                    <td><b>${esc(l.name)}</b><span class="sub-text">${esc(l.phone)}${l.email ? ` · ${esc(l.email)}` : ""}</span></td>
                    <td>${proj ? esc(proj.name) : (l.campaignName ? esc(l.campaignName) : "—")}<span class="sub-text">${esc(l.remarks ? (l.remarks.length > 44 ? l.remarks.slice(0, 44) + "…" : l.remarks) : (l.plotInterest || ""))}</span></td>
                    <td><span class="pill ${sm.pill}">${esc(l.stage)}</span></td>
                    <td><span class="tag">${esc(l.source)}</span>${l.sheetLabel ? `<span class="sub-text"><i class="fa-solid fa-table" style="font-size:9px"></i> ${esc(l.sheetLabel)}</span>` : ""}</td>
                    <td><b>${store.formatCurrency(l.budget, true)}</b></td>
                    <td>${esc(rep.name)}</td>
                    <td>${store.formatTimeAgo(l.createdAt)}</td>
                    <td class="text-right" data-stop>
                      <button type="button" class="icon-btn" data-edit-lead="${esc(l.id)}" title="Edit"><i class="fa-solid fa-pen"></i></button>
                      <button type="button" class="icon-btn danger" data-del-lead="${esc(l.id)}" title="Delete"><i class="fa-solid fa-trash"></i></button>
                    </td>
                  </tr>
                `;
              }).join("") : `
                <tr><td colspan="9">
                  <div class="empty-state">
                    <i class="fa-solid fa-users-slash"></i>
                    <p>${st.leads.length ? "No leads match your current filters." : "No leads yet. Connect your Google Sheets, upload a CSV, or add a lead manually."}</p>
                    <div class="flex gap-2 justify-between" style="justify-content:center;flex-wrap:wrap">
                      <a href="#google-sheets" class="btn sm"><i class="fa-solid fa-table"></i>Connect Google Sheets</a>
                      <button type="button" class="btn primary sm" id="empty-add-lead"><i class="fa-solid fa-plus"></i>Add Lead</button>
                    </div>
                  </div>
                </td></tr>
              `}
            </tbody>
          </table>
        </div>
      </section>
    `;

    document.getElementById("leads-add-btn").onclick = () => openLeadForm(null, rerender);
    const emptyAdd = document.getElementById("empty-add-lead");
    if (emptyAdd) emptyAdd.onclick = () => openLeadForm(null, rerender);

    document.getElementById("leads-export-btn").onclick = () => {
      const headers = ["Name", "Phone", "Email", "Project", "Stage", "Source", "Google Sheet", "Campaign", "Budget", "Plot Interest", "Remarks", "Form Answers", "Assigned To", "Created"];
      const csvRows = rows.map(l => {
        const proj = store.getProject(l.projectId);
        const rep = store.getRep(l.assignedTo);
        const qaText = (l.questions || []).map(qa => `${qa.question}: ${qa.answer}`).join(" | ");
        return [l.name, l.phone, l.email, proj ? proj.name : "", l.stage, l.source, l.sheetLabel || "", l.campaignName || "", l.budget, l.plotInterest, l.remarks || "", qaText, rep.name, l.createdAt];
      });
      store.exportCSV("plotlead_leads.csv", headers, csvRows);
      UI().toast(`Exported ${rows.length} leads to CSV.`, "success");
    };

    const searchInp = document.getElementById("leads-search");
    searchInp.oninput = (e) => {
      filterState.search = e.target.value;
      const pos = e.target.selectionStart;
      rerender();
      const ref = document.getElementById("leads-search");
      if (ref) { ref.focus(); ref.setSelectionRange(pos, pos); }
    };
    document.getElementById("leads-filter-stage").onchange = (e) => { filterState.stage = e.target.value; rerender(); };
    document.getElementById("leads-filter-project").onchange = (e) => { filterState.projectId = e.target.value; rerender(); };
    document.getElementById("leads-filter-source").onchange = (e) => { filterState.source = e.target.value; rerender(); };
    const sheetFilterEl = document.getElementById("leads-filter-sheet");
    if (sheetFilterEl) sheetFilterEl.onchange = (e) => { filterState.sheetId = e.target.value; rerender(); };
    const clearBtn = document.getElementById("leads-clear-filters");
    if (clearBtn) clearBtn.onclick = () => {
      filterState.search = ""; filterState.stage = "all"; filterState.projectId = "all"; filterState.source = "all"; filterState.sheetId = "all";
      rerender();
    };

    container.querySelectorAll("th.sortable").forEach(th => {
      th.onclick = () => {
        const f = th.dataset.sort;
        if (filterState.sortField === f) {
          filterState.sortDir = filterState.sortDir === "asc" ? "desc" : "asc";
        } else {
          filterState.sortField = f;
          filterState.sortDir = "asc";
        }
        rerender();
      };
    });

    const checkAll = document.getElementById("leads-check-all");
    if (checkAll) checkAll.onchange = (e) => {
      if (e.target.checked) rows.forEach(r => filterState.selectedIds.add(r.id));
      else rows.forEach(r => filterState.selectedIds.delete(r.id));
      rerender();
    };

    container.querySelectorAll(".lead-row-check").forEach(cb => {
      cb.onchange = () => {
        if (cb.checked) filterState.selectedIds.add(cb.value);
        else filterState.selectedIds.delete(cb.value);
        rerender();
      };
    });

    container.querySelectorAll("[data-stop]").forEach(td => {
      td.addEventListener("click", (e) => e.stopPropagation());
    });

    container.querySelectorAll("[data-lead-row]").forEach(tr => {
      tr.onclick = () => openLeadDrawer(tr.dataset.leadRow, rerender);
    });

    container.querySelectorAll("[data-edit-lead]").forEach(btn => {
      btn.onclick = () => openLeadForm(store.getLead(btn.dataset.editLead), rerender);
    });

    container.querySelectorAll("[data-del-lead]").forEach(btn => {
      btn.onclick = () => {
        const l = store.getLead(btn.dataset.delLead);
        if (!l) return;
        UI().confirmDialog("Delete Lead", `Remove "${l.name}" from PlotLead CRM?`, "Delete", () => {
          store.deleteLead(l.id);
          filterState.selectedIds.delete(l.id);
          UI().toast("Lead deleted.", "info");
          rerender();
        });
      };
    });

    const bulkStage = document.getElementById("bulk-stage-select");
    if (bulkStage) bulkStage.onchange = async (e) => {
      if (!e.target.value) return;
      const ids = Array.from(filterState.selectedIds);
      await store.bulkUpdateStage(ids, e.target.value);
      filterState.selectedIds.clear();
      UI().toast(`Moved ${ids.length} leads to ${e.target.value}.`, "success");
      rerender();
    };
    const bulkProj = document.getElementById("bulk-project-select");
    if (bulkProj) bulkProj.onchange = (e) => {
      if (!e.target.value) return;
      const ids = Array.from(filterState.selectedIds);
      const count = store.assignLeadsToProject(ids, e.target.value);
      const proj = store.getProject(e.target.value);
      filterState.selectedIds.clear();
      UI().toast(`Connected ${count} lead(s) to ${proj ? proj.name : "project"}.`, "success");
      rerender();
    };
    const bulkDel = document.getElementById("bulk-delete-btn");
    if (bulkDel) bulkDel.onclick = () => {
      const ids = Array.from(filterState.selectedIds);
      UI().confirmDialog("Delete Selected Leads", `Permanently delete ${ids.length} selected leads?`, "Delete All", () => {
        store.bulkDeleteLeads(ids);
        filterState.selectedIds.clear();
        UI().toast(`Deleted ${ids.length} leads.`, "info");
        rerender();
      });
    };
    const bulkClear = document.getElementById("bulk-clear-btn");
    if (bulkClear) bulkClear.onclick = () => { filterState.selectedIds.clear(); rerender(); };
  }

  function renderPipeline(container, rerender) {
    const store = S();
    const st = store.getState();
    const filtered = filterState.pipelineProject === "all"
      ? st.leads
      : st.leads.filter(l => l.projectId === filterState.pipelineProject);

    const columnsHtml = store.STAGES.map(stage => {
      const items = filtered.filter(l => l.stage === stage.key);
      const sum = items.reduce((acc, l) => acc + (Number(l.budget) || 0), 0);
      return `
        <div class="kanban-col" data-stage-col="${esc(stage.key)}">
          <div class="kanban-head">
            <span class="kanban-title"><span class="stage-dot" style="background:${stage.color}"></span>${esc(stage.label)}</span>
            <span class="kanban-count">${items.length}</span>
          </div>
          <div class="kanban-sum">${store.formatCurrency(sum, true)} value</div>
          ${items.length ? items.map(l => {
            const proj = store.getProject(l.projectId);
            const rep = store.getRep(l.assignedTo);
            return `
              <div class="kanban-card" draggable="true" data-lead-card="${esc(l.id)}">
                <div class="kanban-card-top">
                  <h4>${esc(l.name)}</h4>
                  <span class="tag">${esc(l.source)}</span>
                </div>
                <div class="project-line">${proj ? esc(proj.name) : "Unassigned"} · ${esc(l.phone)}</div>
                <div class="kanban-card-meta">
                  <b>${store.formatCurrency(l.budget, true)}</b>
                  <span>${store.formatTimeAgo(l.updatedAt)}</span>
                </div>
                <div class="kanban-card-foot">
                  <span><i class="fa-regular fa-user"></i> ${esc(rep.name)}</span>
                  <button type="button" class="btn xs ghost" data-open-drawer="${esc(l.id)}">Details</button>
                </div>
              </div>
            `;
          }).join("") : '<div class="kanban-empty">Drop lead here</div>'}
        </div>
      `;
    }).join("");

    container.innerHTML = `
      <header class="topbar">
        <div class="heading-wrap">
          <button type="button" class="mobile-menu" data-toggle-sidebar><i class="fa-solid fa-bars"></i></button>
          <div class="heading">
            <h1>Lead Pipeline</h1>
            <p>Drag cards between stages. ${st.meta.autoSync ? "Auto-sync sends mapped Meta Dataset events on move." : "Meta auto-sync is currently off."}</p>
          </div>
        </div>
        <div class="top-actions">
          <select class="select" id="pipe-proj-filter">
            <option value="all">All projects</option>
            ${st.projects.map(p => `<option value="${esc(p.id)}" ${filterState.pipelineProject === p.id ? "selected" : ""}>${esc(p.code)} — ${esc(p.name)}</option>`).join("")}
          </select>
          <button type="button" class="btn primary" id="pipe-add-lead"><i class="fa-solid fa-plus"></i>Add Lead</button>
        </div>
      </header>
      <div class="kanban-board">${columnsHtml}</div>
    `;

    document.getElementById("pipe-proj-filter").onchange = (e) => {
      filterState.pipelineProject = e.target.value;
      rerender();
    };
    document.getElementById("pipe-add-lead").onclick = () => openLeadForm(null, rerender);

    container.querySelectorAll("[data-open-drawer]").forEach(btn => {
      btn.onclick = (e) => {
        e.stopPropagation();
        openLeadDrawer(btn.dataset.openDrawer, rerender);
      };
    });

    let draggedId = null;
    container.querySelectorAll(".kanban-card").forEach(card => {
      card.addEventListener("dragstart", (e) => {
        draggedId = card.dataset.leadCard;
        card.classList.add("dragging");
        if (e.dataTransfer) e.dataTransfer.setData("text/plain", draggedId);
      });
      card.addEventListener("dragend", () => {
        card.classList.remove("dragging");
        container.querySelectorAll(".kanban-col").forEach(c => c.classList.remove("drag-over"));
      });
      card.addEventListener("click", () => openLeadDrawer(card.dataset.leadCard, rerender));
    });

    container.querySelectorAll(".kanban-col").forEach(col => {
      col.addEventListener("dragover", (e) => {
        e.preventDefault();
        col.classList.add("drag-over");
      });
      col.addEventListener("dragleave", () => col.classList.remove("drag-over"));
      col.addEventListener("drop", async (e) => {
        e.preventDefault();
        col.classList.remove("drag-over");
        const id = draggedId || (e.dataTransfer && e.dataTransfer.getData("text/plain"));
        const targetStage = col.dataset.stageCol;
        if (!id || !targetStage) return;
        const lead = store.getLead(id);
        if (!lead || lead.stage === targetStage) return;
        const res = await store.updateLead(id, { stage: targetStage });
        if (res && res.evt) {
          UI().toast(`Moved ${lead.name} → ${targetStage} · Meta ${res.evt.eventName} (${res.evt.status})`, res.evt.status === "Sent" ? "success" : "warning");
        } else {
          UI().toast(`Moved ${lead.name} → ${targetStage}.`, "success");
        }
        rerender();
      });
    });
  }

  function renderFollowups(container, rerender) {
    const store = S();
    const st = store.getState();
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const endOfToday = startOfToday + 86400000;

    let list = st.followups.slice();
    if (filterState.fuPriority !== "all") {
      list = list.filter(f => f.priority === filterState.fuPriority);
    }

    const overdue = list.filter(f => {
      if (f.completed) return false;
      const t = new Date(f.dueAt).getTime();
      return !isNaN(t) && t < startOfToday;
    });
    const today = list.filter(f => {
      if (f.completed) return false;
      const t = new Date(f.dueAt).getTime();
      return !isNaN(t) && t >= startOfToday && t < endOfToday;
    });
    const upcoming = list.filter(f => {
      if (f.completed) return false;
      const t = new Date(f.dueAt).getTime();
      return !isNaN(t) && t >= endOfToday;
    });
    const completed = list.filter(f => f.completed);

    function renderGroup(title, items, badgeCls) {
      if (!items.length) return "";
      return `
        <div class="card panel mb-3">
          <div class="panel-head" style="margin-bottom:12px">
            <h3>${esc(title)} <span class="pill ${badgeCls}">${items.length}</span></h3>
          </div>
          <div class="followup-list">
            ${items.map(f => {
              const lead = store.getLead(f.leadId);
              const rep = store.getRep(f.assignedTo);
              const typeIcon = f.type === "Call" ? "fa-phone" : f.type === "Site visit" ? "fa-location-dot" : f.type === "WhatsApp" ? "fa-brands fa-whatsapp" : "fa-envelope";
              return `
                <div class="followup-item ${f.completed ? "done" : ""}">
                  <button type="button" class="followup-check" data-toggle-fu="${esc(f.id)}" aria-label="Toggle completed">
                    ${f.completed ? '<i class="fa-solid fa-check" style="font-size:11px"></i>' : ""}
                  </button>
                  <div class="followup-body">
                    <b>${esc(f.title)}</b>${f.autoCreated ? ' <span class="tag" style="font-size:9.5px">Auto</span>' : ""}
                    <div class="followup-meta">
                      <span><i class="${typeIcon.startsWith("fa-brands") ? typeIcon : "fa-solid " + typeIcon}"></i> ${esc(f.type)}</span>
                      <span><i class="fa-regular fa-user"></i> ${lead ? esc(lead.name) : "Deleted lead"}</span>
                      <span><i class="fa-regular fa-clock"></i> ${store.formatDateTime(f.dueAt)}</span>
                      <span>Owner: ${esc(rep.name)}</span>
                    </div>
                  </div>
                  <span class="pill ${f.priority.toLowerCase()}">${esc(f.priority)}</span>
                  ${!f.completed ? `<button type="button" class="btn xs" data-snooze-fu="${esc(f.id)}" title="Postpone 1 day">+1d</button>` : ""}
                  <button type="button" class="icon-btn" data-edit-fu="${esc(f.id)}" title="Edit / Change Date"><i class="fa-solid fa-pen"></i></button>
                  ${lead ? `<button type="button" class="icon-btn" data-fu-lead="${esc(lead.id)}" title="Open lead"><i class="fa-solid fa-arrow-up-right-from-square"></i></button>` : ""}
                  <button type="button" class="icon-btn danger" data-del-fu="${esc(f.id)}" title="Delete"><i class="fa-solid fa-trash"></i></button>
                </div>
              `;
            }).join("")}
          </div>
        </div>
      `;
    }

    const openTotal = overdue.length + today.length + upcoming.length;

    container.innerHTML = `
      <header class="topbar">
        <div class="heading-wrap">
          <button type="button" class="mobile-menu" data-toggle-sidebar><i class="fa-solid fa-bars"></i></button>
          <div class="heading">
            <h1>Follow-ups</h1>
            <p>${today.length} due today · ${overdue.length} overdue · ${upcoming.length} upcoming</p>
          </div>
        </div>
        <div class="top-actions">
          <button type="button" class="btn primary" id="fu-add-btn"><i class="fa-solid fa-plus"></i>Schedule Follow-up</button>
        </div>
      </header>

      <div class="flex items-center justify-between gap-3 flex-wrap mb-4">
        <div class="tabs">
          <button type="button" class="tab-btn ${filterState.fuTab === "today" ? "active" : ""}" data-fu-tab="today">Today (${today.length})</button>
          <button type="button" class="tab-btn ${filterState.fuTab === "overdue" ? "active" : ""}" data-fu-tab="overdue">Overdue (${overdue.length})</button>
          <button type="button" class="tab-btn ${filterState.fuTab === "upcoming" ? "active" : ""}" data-fu-tab="upcoming">Upcoming (${upcoming.length})</button>
          <button type="button" class="tab-btn ${filterState.fuTab === "open" ? "active" : ""}" data-fu-tab="open">All Open (${openTotal})</button>
          <button type="button" class="tab-btn ${filterState.fuTab === "completed" ? "active" : ""}" data-fu-tab="completed">Completed (${completed.length})</button>
        </div>
        <select class="select" id="fu-priority-filter">
          <option value="all">All priorities</option>
          <option value="High" ${filterState.fuPriority === "High" ? "selected" : ""}>High</option>
          <option value="Medium" ${filterState.fuPriority === "Medium" ? "selected" : ""}>Medium</option>
          <option value="Low" ${filterState.fuPriority === "Low" ? "selected" : ""}>Low</option>
        </select>
      </div>

      ${filterState.fuTab === "today" ? (
        renderGroup("Due Today", today, "pending") ||
        '<div class="card empty-state"><i class="fa-regular fa-circle-check"></i><p>No follow-ups scheduled for today.</p><p>New leads imported from Google Sheets automatically appear here.</p></div>'
      ) : ""}
      ${filterState.fuTab === "overdue" ? (
        renderGroup("Overdue Follow-ups", overdue, "overdue") ||
        '<div class="card empty-state"><i class="fa-regular fa-circle-check"></i><p>No overdue follow-ups!</p></div>'
      ) : ""}
      ${filterState.fuTab === "upcoming" ? (
        renderGroup("Upcoming Follow-ups", upcoming, "scheduled") ||
        '<div class="card empty-state"><i class="fa-regular fa-calendar"></i><p>No upcoming follow-ups scheduled.</p></div>'
      ) : ""}
      ${filterState.fuTab === "open" ? (
        renderGroup("Due Today", today, "pending") +
        renderGroup("Overdue", overdue, "overdue") +
        renderGroup("Upcoming", upcoming, "scheduled") +
        (!openTotal ? '<div class="card empty-state"><i class="fa-regular fa-circle-check"></i><p>All caught up! No pending follow-ups.</p></div>' : "")
      ) : ""}
      ${filterState.fuTab === "completed" ? (
        renderGroup("Completed", completed, "completed") ||
        '<div class="card empty-state"><i class="fa-regular fa-folder-open"></i><p>No completed tasks yet.</p></div>'
      ) : ""}
    `;

    document.getElementById("fu-add-btn").onclick = () => openFollowupForm(null, rerender);
    document.getElementById("fu-priority-filter").onchange = (e) => { filterState.fuPriority = e.target.value; rerender(); };
    container.querySelectorAll("[data-edit-fu]").forEach(btn => {
      btn.onclick = () => {
        const fu = st.followups.find(x => x.id === btn.dataset.editFu);
        if (fu) openFollowupForm(fu.leadId, rerender, fu);
      };
    });
    container.querySelectorAll("[data-fu-tab]").forEach(btn => {
      btn.onclick = () => { filterState.fuTab = btn.dataset.fuTab; rerender(); };
    });
    container.querySelectorAll("[data-toggle-fu]").forEach(btn => {
      btn.onclick = () => {
        const res = store.toggleFollowup(btn.dataset.toggleFu);
        if (res) UI().toast(res.completed ? "Marked as completed." : "Reopened follow-up.", "success");
        rerender();
      };
    });
    container.querySelectorAll("[data-snooze-fu]").forEach(btn => {
      btn.onclick = () => {
        store.snoozeFollowup(btn.dataset.snoozeFu, 1);
        UI().toast("Snoozed by 1 day.", "info");
        rerender();
      };
    });
    container.querySelectorAll("[data-fu-lead]").forEach(btn => {
      btn.onclick = () => openLeadDrawer(btn.dataset.fuLead, rerender);
    });
    container.querySelectorAll("[data-del-fu]").forEach(btn => {
      btn.onclick = () => {
        store.deleteFollowup(btn.dataset.delFu);
        UI().toast("Follow-up removed.", "info");
        rerender();
      };
    });
  }

  window.PlotLeadViewsLeads = {
    openLeadForm,
    openLeadDrawer,
    openFollowupForm,
    renderAllLeads,
    renderPipeline,
    renderFollowups,
    filterByProject: (projectId) => {
      filterState.projectId = projectId;
      filterState.stage = "all";
      filterState.source = "all";
      filterState.sheetId = "all";
      filterState.search = "";
    },
    getFilterState: () => Object.assign({}, filterState)
  };
})();
