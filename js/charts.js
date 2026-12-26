(function () {
  const esc = (s) => window.PlotLeadStore.escapeHtml(s);

  function renderDualLineChart(labels, seriesA, seriesB, opts) {
    const o = opts || {};
    const w = 640;
    const h = 230;
    const padL = 38;
    const padR = 16;
    const padT = 18;
    const padB = 34;
    const cw = w - padL - padR;
    const ch = h - padT - padB;

    const allVals = seriesA.data.concat(seriesB ? seriesB.data : []).concat([1]);
    const maxVal = Math.max(4, Math.ceil(Math.max.apply(null, allVals) * 1.18));
    const stepX = labels.length > 1 ? cw / (labels.length - 1) : cw;

    const pts = (arr) =>
      arr.map((v, i) => [
        padL + (labels.length > 1 ? i * stepX : cw / 2),
        padT + ch - (v / maxVal) * ch
      ]);

    const linePath = (points) =>
      points.map((p, i) => (i === 0 ? `M ${p[0].toFixed(1)} ${p[1].toFixed(1)}` : `L ${p[0].toFixed(1)} ${p[1].toFixed(1)}`)).join(" ");

    const areaPath = (points) => {
      if (!points.length) return "";
      const base = padT + ch;
      return `${linePath(points)} L ${points[points.length - 1][0].toFixed(1)} ${base} L ${points[0][0].toFixed(1)} ${base} Z`;
    };

    const gridLines = [];
    for (let i = 0; i <= 4; i++) {
      const y = padT + (ch / 4) * i;
      const val = Math.round(maxVal - (maxVal / 4) * i);
      gridLines.push(`
        <line x1="${padL}" y1="${y}" x2="${w - padR}" y2="${y}" stroke="#eaf0ec" stroke-width="1" />
        <text x="${padL - 8}" y="${y + 4}" text-anchor="end" fill="#829289" font-size="10">${val}</text>
      `);
    }

    const labelStep = Math.max(1, Math.ceil(labels.length / 8));
    const xLabels = labels.map((lb, i) => {
      if (i % labelStep !== 0 && i !== labels.length - 1) return "";
      const x = padL + (labels.length > 1 ? i * stepX : cw / 2);
      return `<text x="${x.toFixed(1)}" y="${h - 10}" text-anchor="middle" fill="#829289" font-size="10">${esc(lb)}</text>`;
    }).join("");

    const ptsA = pts(seriesA.data);
    const ptsB = seriesB ? pts(seriesB.data) : [];
    const gradId = "grad_" + Math.random().toString(36).slice(2, 7);

    const dotsA = ptsA.map((p, i) =>
      `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="3.2" fill="#fff" stroke="${seriesA.color}" stroke-width="2"><title>${esc(labels[i])}: ${seriesA.data[i]} ${esc(seriesA.label)}</title></circle>`
    ).join("");

    const dotsB = ptsB.map((p, i) =>
      `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="3.2" fill="#fff" stroke="${seriesB.color}" stroke-width="2"><title>${esc(labels[i])}: ${seriesB.data[i]} ${esc(seriesB.label)}</title></circle>`
    ).join("");

    return `
      <svg viewBox="0 0 ${w} ${h}" style="width:100%;height:auto;display:block;" role="img" aria-label="${esc(o.title || 'Trend chart')}">
        <defs>
          <linearGradient id="${gradId}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="${seriesA.color}" stop-opacity="0.22" />
            <stop offset="100%" stop-color="${seriesA.color}" stop-opacity="0.01" />
          </linearGradient>
        </defs>
        ${gridLines.join("")}
        ${xLabels}
        <path d="${areaPath(ptsA)}" fill="url(#${gradId})" />
        <path d="${linePath(ptsA)}" fill="none" stroke="${seriesA.color}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" />
        ${seriesB ? `<path d="${linePath(ptsB)}" fill="none" stroke="${seriesB.color}" stroke-width="2.2" stroke-dasharray="5 4" stroke-linejoin="round" stroke-linecap="round" />` : ""}
        ${dotsA}
        ${dotsB}
      </svg>
      <div class="chart-legend">
        <span class="legend-item"><span class="legend-swatch" style="background:${seriesA.color}"></span>${esc(seriesA.label)}</span>
        ${seriesB ? `<span class="legend-item"><span class="legend-swatch" style="background:${seriesB.color}"></span>${esc(seriesB.label)}</span>` : ""}
      </div>
    `;
  }

  function renderBarChart(labels, values, color, opts) {
    const o = opts || {};
    const w = 540;
    const h = 215;
    const padL = 36;
    const padR = 14;
    const padT = 16;
    const padB = 34;
    const cw = w - padL - padR;
    const ch = h - padT - padB;
    const maxVal = Math.max(2, Math.ceil(Math.max.apply(null, values.concat([1])) * 1.18));
    const slotW = labels.length ? cw / labels.length : cw;
    const barW = Math.min(44, Math.max(12, slotW * 0.56));

    const grid = [];
    for (let i = 0; i <= 4; i++) {
      const y = padT + (ch / 4) * i;
      const val = Math.round(maxVal - (maxVal / 4) * i);
      grid.push(`
        <line x1="${padL}" y1="${y}" x2="${w - padR}" y2="${y}" stroke="#eaf0ec" stroke-width="1" />
        <text x="${padL - 7}" y="${y + 4}" text-anchor="end" fill="#829289" font-size="10">${val}</text>
      `);
    }

    const bars = labels.map((lb, i) => {
      const v = values[i] || 0;
      const bh = Math.max(2, (v / maxVal) * ch);
      const x = padL + i * slotW + (slotW - barW) / 2;
      const y = padT + ch - bh;
      const c = Array.isArray(color) ? color[i % color.length] : (color || "#087f5b");
      return `
        <rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${bh.toFixed(1)}" rx="5" fill="${c}">
          <title>${esc(lb)}: ${o.format ? esc(o.format(v)) : v}</title>
        </rect>
        <text x="${(x + barW / 2).toFixed(1)}" y="${(y - 5).toFixed(1)}" text-anchor="middle" fill="#405149" font-size="10" font-weight="600">${v}</text>
        <text x="${(x + barW / 2).toFixed(1)}" y="${h - 11}" text-anchor="middle" fill="#7c8c83" font-size="10">${esc(lb.length > 10 ? lb.slice(0, 9) + "…" : lb)}</text>
      `;
    }).join("");

    return `<svg viewBox="0 0 ${w} ${h}" style="width:100%;height:auto;display:block;" role="img" aria-label="${esc(o.title || 'Bar chart')}">${grid.join("")}${bars}</svg>`;
  }

  function renderDonutChart(segments, centerLabel, centerValue) {
    const total = segments.reduce((s, seg) => s + seg.value, 0) || 1;
    const size = 166;
    const r = 60;
    const cx = size / 2;
    const cy = size / 2;
    const circ = 2 * Math.PI * r;
    let offset = 0;

    const arcs = segments.filter(s => s.value > 0).map(seg => {
      const pct = seg.value / total;
      const dash = pct * circ;
      const html = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${seg.color}" stroke-width="20" stroke-dasharray="${dash.toFixed(2)} ${(circ - dash).toFixed(2)}" stroke-dashoffset="${(-offset).toFixed(2)}" transform="rotate(-90 ${cx} ${cy})"><title>${esc(seg.label)}: ${seg.value} (${Math.round(pct * 100)}%)</title></circle>`;
      offset += dash;
      return html;
    }).join("");

    const list = segments.map(seg => {
      const pct = Math.round((seg.value / total) * 100);
      return `
        <div class="donut-item">
          <span class="legend-item"><span class="legend-swatch" style="background:${seg.color}"></span>${esc(seg.label)}</span>
          <span><b>${seg.value}</b> <small class="text-muted">(${pct}%)</small></span>
        </div>
      `;
    }).join("");

    return `
      <div class="donut-wrap">
        <svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" style="flex-shrink:0">
          <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#edf2ef" stroke-width="20" />
          ${arcs}
          <text x="${cx}" y="${cy - 3}" text-anchor="middle" fill="#172b24" font-size="22" font-weight="800">${esc(centerValue)}</text>
          <text x="${cx}" y="${cy + 14}" text-anchor="middle" fill="#7c8c83" font-size="10">${esc(centerLabel)}</text>
        </svg>
        <div class="donut-list">${list}</div>
      </div>
    `;
  }

  window.PlotLeadCharts = {
    renderDualLineChart,
    renderBarChart,
    renderDonutChart
  };
})();
