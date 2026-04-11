// main.js
// One-page wizard: renders steps from WIZARD_STEPS (wizard-config.js),
// validates fields, then uses docxtemplater to fill and download template.docx.

(function () {
  'use strict';

  // ── State ──────────────────────────────────────────────────────────────────
  let currentStep = 0;
  const formData = {};   // accumulated values keyed by field id

  // ── Autosave state ────────────────────────────────────────────────────────
  const storageKeyPrefix = 'formHelper_' + (window.FORM_ID || 'default');
  const storageKeyData   = storageKeyPrefix + '_data';
  const storageKeyStep   = storageKeyPrefix + '_step';
  let autosaveEnabled = false;
  let autosaveTimer   = null;

  // ── DOM refs ───────────────────────────────────────────────────────────────
  const progressEl  = document.getElementById('progress');
  const titleEl     = document.getElementById('step-title');
  const instrEl     = document.getElementById('instructions');
  const formEl      = document.getElementById('step-form');
  const prevBtn     = document.getElementById('btn-prev');
  const nextBtn     = document.getElementById('btn-next');
  const counterEl   = document.getElementById('step-counter');
  const bannerEl    = document.getElementById('banner');

  // Autosave DOM refs
  const autosaveToggle = document.getElementById('autosave-toggle');
  const autosaveLabel  = document.getElementById('autosave-label');
  const modalOverlay   = document.getElementById('autosave-modal');
  const modalCancel    = document.getElementById('modal-cancel');
  const modalConfirm   = document.getElementById('modal-confirm');

  // ── Render ─────────────────────────────────────────────────────────────────
  function render() {
    const step  = WIZARD_STEPS[currentStep];
    const total = WIZARD_STEPS.length;
    const isLast = currentStep === total - 1;

    renderProgress(total);
    renderStep(step);
    renderNav(isLast, total);
  }

  function renderProgress(total) {
    const parts = [];
    WIZARD_STEPS.forEach((s, i) => {
      const isDone   = i < currentStep;
      const isActive = i === currentStep;
      const cls = isDone ? 'done' : isActive ? 'active' : '';

      parts.push(`
        <div class="step-dot ${cls}" role="listitem" aria-label="Step ${i + 1}: ${s.title}${isDone ? ' (complete)' : isActive ? ' (current)' : ''}">
          <div class="dot-circle">
            <span class="dot-number">${i + 1}</span>
          </div>
          <span class="dot-label">${s.title}</span>
        </div>
      `);

      if (i < total - 1) {
        parts.push(`<div class="step-connector ${isDone ? 'done' : ''}"></div>`);
      }
    });

    progressEl.innerHTML = parts.join('');
  }

  function renderStep(step) {
    titleEl.textContent = step.title;
    instrEl.textContent = step.instructions;
    formEl.innerHTML = step.fields.map(buildFieldHTML).join('');

    // Restore previously entered values
    step.fields.forEach(field => {
      if (formData[field.id] !== undefined) {
        const el = document.getElementById(`field-${field.id}`);
        if (el) el.value = formData[field.id];
      }
    });

    // Focus first field
    const first = formEl.querySelector('input, textarea, select');
    if (first) first.focus();
  }

  function buildFieldHTML(field) {
    const req = field.required
      ? '<span class="required-mark" aria-hidden="true">*</span>'
      : '';

    const labelHTML = `<label for="field-${field.id}">${field.label}${req}</label>`;
    let inputHTML;

    switch (field.type) {
      case 'textarea':
        inputHTML = `<textarea
          id="field-${field.id}"
          name="${field.id}"
          placeholder="${escAttr(field.placeholder || '')}"
          ${field.required ? 'required aria-required="true"' : ''}
        ></textarea>`;
        break;

      case 'select':
        const opts = (field.options || [])
          .map(o => `<option value="${escAttr(o.value)}">${escText(o.label)}</option>`)
          .join('');
        inputHTML = `<select
          id="field-${field.id}"
          name="${field.id}"
          ${field.required ? 'required aria-required="true"' : ''}
        ><option value="">Select…</option>${opts}</select>`;
        break;

      default:
        inputHTML = `<input
          type="${escAttr(field.type || 'text')}"
          id="field-${field.id}"
          name="${field.id}"
          placeholder="${escAttr(field.placeholder || '')}"
          ${field.required ? 'required aria-required="true"' : ''}
        >`;
    }

    return `
      <div class="field-group">
        ${labelHTML}
        ${inputHTML}
        <div class="field-error" id="error-${field.id}" role="alert"></div>
      </div>
    `;
  }

  function renderNav(isLast, total) {
    prevBtn.disabled    = currentStep === 0;
    nextBtn.textContent = isLast ? 'Generate & Download' : 'Next →';
    counterEl.textContent = `Step ${currentStep + 1} of ${total}`;
    bannerEl.hidden = true;
  }

  // ── Collect & validate current step ────────────────────────────────────────
  function collectAndValidate() {
    const step  = WIZARD_STEPS[currentStep];
    let valid   = true;

    step.fields.forEach(field => {
      const el       = document.getElementById(`field-${field.id}`);
      const errorEl  = document.getElementById(`error-${field.id}`);
      const value    = el ? el.value.trim() : '';

      formData[field.id] = el ? el.value : '';   // save raw value

      if (field.required && !value) {
        errorEl.textContent = 'This field is required.';
        el.classList.add('field-invalid');
        valid = false;
      } else {
        errorEl.textContent = '';
        el.classList.remove('field-invalid');
      }
    });

    if (!valid) {
      // Focus first invalid field
      const first = formEl.querySelector('.field-invalid');
      if (first) first.focus();
    }

    return valid;
  }

  /** Save values without validating (used on Back navigation) */
  function collectSilently() {
    const step = WIZARD_STEPS[currentStep];
    step.fields.forEach(field => {
      const el = document.getElementById(`field-${field.id}`);
      if (el) formData[field.id] = el.value;
    });
  }

  // ── Navigation ─────────────────────────────────────────────────────────────
  prevBtn.addEventListener('click', () => {
    collectSilently();
    currentStep--;
    render();
    saveToStorage();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  nextBtn.addEventListener('click', async () => {
    if (!collectAndValidate()) return;

    if (currentStep < WIZARD_STEPS.length - 1) {
      currentStep++;
      render();
      saveToStorage();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      await generateDocument();
    }
  });

  // ── Generate .docx ─────────────────────────────────────────────────────────
  async function generateDocument() {
    nextBtn.disabled    = true;
    nextBtn.textContent = 'Generating…';

    try {
      const response = await fetch('./template.docx');

      if (!response.ok) {
        throw new Error(
          'template.docx not found. Add your template to the project root and reload.'
        );
      }

      const arrayBuffer = await response.arrayBuffer();
      const zip = new PizZip(arrayBuffer);

      // docxtemplater is exposed as window.docxtemplater in the browser build
      const Docxtemplater = window.docxtemplater;
      const doc = new Docxtemplater(zip, {
        paragraphLoop: true,
        linebreaks: true,
      });

      doc.render(formData);

      const blob = doc.getZip().generate({
        type: 'blob',
        mimeType:
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      });

      triggerDownload(blob, 'completed-form.docx');
      showBanner('success', 'Your document has been downloaded!');

    } catch (err) {
      showBanner('error', err.message || 'An unexpected error occurred.');
    } finally {
      nextBtn.disabled    = false;
      nextBtn.textContent = 'Generate & Download';
    }
  }

  function triggerDownload(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a   = document.createElement('a');
    a.href     = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  // ── Banner ─────────────────────────────────────────────────────────────────
  function showBanner(type, message) {
    bannerEl.className   = `banner ${type}`;
    bannerEl.textContent = message;
    bannerEl.hidden      = false;
    bannerEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  // ── Helpers ────────────────────────────────────────────────────────────────
  function escAttr(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/"/g, '&quot;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function escText(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  // ── Autosave ───────────────────────────────────────────────────────────────

  function setAutosaveUI(enabled) {
    autosaveEnabled = enabled;
    autosaveLabel.textContent = enabled ? 'On' : 'Off';
    autosaveToggle.classList.toggle('active', enabled);
  }

  function showModal() {
    modalOverlay.hidden = false;
    modalConfirm.focus();
  }

  function hideModal() {
    modalOverlay.hidden = true;
  }

  function saveToStorage() {
    if (!autosaveEnabled) return;
    try {
      // Collect current step's fields into formData before saving
      var step = WIZARD_STEPS[currentStep];
      step.fields.forEach(function (field) {
        var el = document.getElementById('field-' + field.id);
        if (el) formData[field.id] = el.value;
      });
      localStorage.setItem(storageKeyData, JSON.stringify(formData));
      localStorage.setItem(storageKeyStep, String(currentStep));
    } catch (e) {
      // Storage full or unavailable – fail silently
    }
  }

  function loadFromStorage() {
    try {
      var raw = localStorage.getItem(storageKeyData);
      if (raw) {
        var saved = JSON.parse(raw);
        Object.keys(saved).forEach(function (key) {
          formData[key] = saved[key];
        });
      }
      var savedStep = localStorage.getItem(storageKeyStep);
      if (savedStep !== null) {
        var idx = parseInt(savedStep, 10);
        if (idx >= 0 && idx < WIZARD_STEPS.length) {
          currentStep = idx;
        }
      }
    } catch (e) {
      // Corrupt data – ignore
    }
  }

  function clearSavedData() {
    try {
      localStorage.removeItem(storageKeyData);
      localStorage.removeItem(storageKeyStep);
    } catch (e) {
      // ignore
    }
  }

  function scheduleSave() {
    if (!autosaveEnabled) return;
    clearTimeout(autosaveTimer);
    autosaveTimer = setTimeout(saveToStorage, 500);
  }

  // Listen for input events on the form to trigger autosave
  formEl.addEventListener('input', scheduleSave);
  formEl.addEventListener('change', scheduleSave);

  // Toggle button
  autosaveToggle.addEventListener('click', function () {
    if (autosaveEnabled) {
      // Turn off – no modal needed
      setAutosaveUI(false);
      clearSavedData();
    } else {
      // Show disclaimer modal before enabling
      showModal();
    }
  });

  // Modal actions
  modalConfirm.addEventListener('click', function () {
    hideModal();
    setAutosaveUI(true);
    saveToStorage();
  });

  modalCancel.addEventListener('click', function () {
    hideModal();
  });

  // Close modal on overlay click
  modalOverlay.addEventListener('click', function (e) {
    if (e.target === modalOverlay) hideModal();
  });

  // Close modal on Escape key
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !modalOverlay.hidden) hideModal();
  });

  // ── Init ───────────────────────────────────────────────────────────────────
  if (!window.WIZARD_STEPS || WIZARD_STEPS.length === 0) {
    document.body.innerHTML =
      '<p style="padding:2rem;color:red">Error: WIZARD_STEPS is empty. Check wizard-config.js.</p>';
    return;
  }

  // Restore autosave data if it exists (user must re-enable autosave each session)
  if (localStorage.getItem(storageKeyData)) {
    loadFromStorage();
  }

  render();
})();
