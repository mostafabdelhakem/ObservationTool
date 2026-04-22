(function () {
  "use strict";

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const debounce = (fn, ms) => {
    let t;
    return (...a) => {
      clearTimeout(t);
      t = setTimeout(() => fn(...a), ms);
    };
  };

  const QC = {
    1: [
      "Objectives clearly visible",
      "Success criteria shared",
      "Pacing was appropriate",
      "Consider making objectives explicit",
      "Revisit success criteria",
    ],
    2: [
      "Students highly engaged",
      "Effective questioning techniques",
      "Activities well-suited to online",
      "Some students disengaged",
      "Consider more interactive tasks",
    ],
    3: [
      "Differentiated tasks for levels",
      "SEN students had support",
      "Extension activities provided",
      "Limited differentiation observed",
      "More tailored activities needed",
    ],
    4: [
      "Clear behaviour expectations",
      "Positive reinforcement used",
      "Wellbeing check-in integrated",
      "Some behaviour challenges",
      "Classroom routines could be firmer",
    ],
    5: [
      "Technology used effectively",
      "Online platform features utilised",
      "Digital tools enhanced understanding",
      "Technology integration could develop further",
      "Consider more interactive digital tools",
    ],
    6: [
      "Smooth transitions observed",
      "Classroom routines well-established",
      "Overall structure was positive",
      "Some confusion during transitions",
      "Routines need clearer communication",
    ],
    7: [
      "Additional strengths noted",
      "Commendable practice demonstrated",
      "Area for professional development",
      "Further discussion recommended",
    ],
  };

  function fillDateTime() {
    const now = new Date();
    const d = $("#obs-date"),
      t = $("#obs-time");
    if (d) d.value = now.toISOString().split("T")[0];
    if (t)
      t.value = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  }

  function renderStatusButtons() {
    $$(".obs-row .col-status").forEach((col) => {
      col.innerHTML =
        `<button class="status-btn observed" data-val="observed">&#10004; Observed</button>` +
        `<button class="status-btn not-observed" data-val="not-observed">&#10008; Not Observed</button>` +
        `<button class="status-btn partial" data-val="partial">&#9680; Partial</button>`;
    });
  }

  function populateQuickComments() {
    $$(".quick-comment-select").forEach((sel) => {
      sel.innerHTML = '<option value="">Insert Quick Comment\u2026</option>';
      (QC[sel.dataset.row] || []).forEach((c) => {
        const o = document.createElement("option");
        o.value = o.textContent = c;
        sel.appendChild(o);
      });
    });
  }

  function updateSummary() {
    let obs = 0,
      par = 0,
      not = 0,
      pen = 0;
    $$(".obs-row").forEach((row) => {
      const a = row.querySelector(".status-btn.active");
      if (!a) return pen++;
      if (a.dataset.val === "observed") obs++;
      if (a.dataset.val === "partial") par++;
      if (a.dataset.val === "not-observed") not++;
    });
    [
      ["count-observed", obs],
      ["count-partial", par],
      ["count-not", not],
      ["count-pending", pen],
    ].forEach(([id, v]) => {
      if (document.getElementById(id))
        document.getElementById(id).textContent = v;
    });
  }

  function updateProgress() {
    const rows = $$(".obs-row").length;
    const rated = $$(".obs-row .status-btn.active").length;
    const metas = [
      "#teacher-name",
      "#observer-name",
      "#obs-date",
      "#obs-time",
      "#subject-grade",
    ];
    const ms = metas.filter((s) => $(s)?.value.trim()).length;
    const hr = $(".rating-btn.active") ? 1 : 0;
    const nc = ($("#final-comments")?.value.trim().length || 0) > 15 ? 1 : 0;
    const pct = Math.min(
      100,
      Math.round(((rated + ms + hr + nc) / (rows + metas.length + 2)) * 100),
    );
    if ($("#progress-bar")) $("#progress-bar").style.width = pct + "%";
    if ($("#pct")) $("#pct").textContent = pct + "%";
  }

  function resetForm() {
    if (
      !confirm(
        "Reset the entire form?\nAll data and signatures will be permanently lost.",
      )
    )
      return;
    $$("input:not([type=date]):not([type=time]), textarea").forEach(
      (el) => (el.value = ""),
    );
    $$(".status-btn, .rating-btn").forEach((b) => b.classList.remove("active"));
    clearCanvas($("#sig-teacher"));
    clearCanvas($("#sig-observer"));
    fillDateTime();
    updateSummary();
    updateProgress();
    showToast("Form has been reset.");
  }

  function initCanvas(id) {
    const c = document.getElementById(id);
    if (!c) return;
    const ctx = c.getContext("2d");
    let on = false,
      lx = 0,
      ly = 0;
    const pos = (e) => {
      const r = c.getBoundingClientRect(),
        sx = c.width / r.width,
        sy = c.height / r.height;
      const s = e.touches ? e.touches[0] : e;
      return { x: (s.clientX - r.left) * sx, y: (s.clientY - r.top) * sy };
    };
    const start = (e) => {
      on = true;
      let p = pos(e);
      lx = p.x;
      ly = p.y;
      e.preventDefault();
    };
    const draw = (e) => {
      if (!on) return;
      e.preventDefault();
      let p = pos(e);
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.lineTo(p.x, p.y);
      ctx.strokeStyle = "#162458";
      ctx.lineWidth = 1.8;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.stroke();
      lx = p.x;
      ly = p.y;
    };
    c.addEventListener("mousedown", start, { passive: false });
    c.addEventListener("touchstart", start, { passive: false });
    c.addEventListener("mousemove", draw, { passive: false });
    c.addEventListener("touchmove", draw, { passive: false });
    ["mouseup", "mouseleave", "touchend"].forEach((ev) =>
      c.addEventListener(ev, () => (on = false)),
    );
  }

  function clearCanvas(c) {
    if (c) c.getContext("2d").clearRect(0, 0, c.width, c.height);
  }

  /* Renders typed names onto canvas if canvas is blank, returns list of painted canvases */
  function applyTypedSigs() {
    const painted = [];
    [
      ["sig-teacher", "sig-teacher-typed"],
      ["sig-observer", "sig-observer-typed"],
    ].forEach((pair) => {
      const c = document.getElementById(pair[0]),
        inp = document.getElementById(pair[1]);
      if (!c || !inp || !inp.value.trim()) return;
      const ctx = c.getContext("2d"),
        data = ctx.getImageData(0, 0, c.width, c.height).data;
      let isEmpty = true;
      for (let i = 0; i < data.length; i++) {
        if (data[i] > 0) {
          isEmpty = false;
          break;
        }
      }
      if (isEmpty) {
        ctx.font = `italic ${Math.round(c.height * 0.4)}px "Playfair Display",Georgia,serif`;
        ctx.fillStyle = "#162458";
        ctx.fillText(inp.value.trim(), 10, c.height * 0.63);
        painted.push(c);
      }
    });
    return painted;
  }

  function buildFilename() {
    let name =
      ($("#teacher-name") ? $("#teacher-name").value.trim() : "") || "Form";
    name = name
      .replace(/[^\w\s-]/g, "")
      .replace(/\s+/g, "_")
      .slice(0, 40);
    const date = $("#obs-date")
      ? $("#obs-date").value
      : new Date().toISOString().split("T")[0];
    return `Observation_${name}_${date}`;
  }

  /* ─── PRINT / SAVE AS PDF ─── */
  function printForm() {
    if (
      !$("#teacher-name")?.value.trim() ||
      !$("#observer-name")?.value.trim()
    ) {
      if (
        !confirm(
          "Teacher or Observer name is empty.\nContinue printing anyway?",
        )
      )
        return;
    }
    const painted = applyTypedSigs();
    const oldTitle = document.title;
    document.title = buildFilename();
    window.print();
    document.title = oldTitle;
    // Restore cleared typed-sig canvases after print dialog closes
    painted.forEach((c) => clearCanvas(c));
    showToast("Print dialog opened — choose 'Save as PDF' to export.");
  }

  let toastT;
  function showToast(msg) {
    const t = $("#toast");
    if (!t) return;
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toastT);
    toastT = setTimeout(() => t.classList.remove("show"), 3200);
  }

  /* ─── EVENT DELEGATION ─── */
  document.addEventListener("click", (e) => {
    let btn = e.target.closest(".status-btn");
    if (btn) {
      const col = btn.closest(".col-status");
      if (col) {
        col
          .querySelectorAll(".status-btn")
          .forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        updateSummary();
        updateProgress();
      }
      return;
    }
    btn = e.target.closest(".rating-btn");
    if (btn) {
      $$(".rating-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      updateProgress();
      return;
    }
    if (e.target.matches(".sig-clear-btn")) {
      clearCanvas(document.getElementById(e.target.dataset.canvas));
    }
  });

  document.addEventListener("change", (e) => {
    if (!e.target.matches(".quick-comment-select")) return;
    const row = e.target.closest(".obs-row"),
      ta = row ? row.querySelector(".col-comments textarea") : null;
    if (!ta || !e.target.value) return;
    ta.value = ta.value.trim()
      ? ta.value.trim() + "\n" + e.target.value
      : e.target.value;
    e.target.value = "";
    updateProgress();
  });

  document.addEventListener("input", debounce(updateProgress, 300));

  if ($("#btn-clear")) $("#btn-clear").addEventListener("click", resetForm);
  if ($("#btn-print")) $("#btn-print").addEventListener("click", printForm);

  document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === "S") {
      e.preventDefault();
      printForm();
    }
  });

  fillDateTime();
  renderStatusButtons();
  populateQuickComments();
  initCanvas("sig-teacher");
  initCanvas("sig-observer");
  updateSummary();
  updateProgress();
})();
