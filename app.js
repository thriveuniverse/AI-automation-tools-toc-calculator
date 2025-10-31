import * as TCO from './tco.js';

const form = document.getElementById('tco-form');
const horizonRadios = Array.from(form.querySelectorAll('input[name="horizonMonths"]'));
const numberInputs = Array.from(form.querySelectorAll('input[type="number"]'));
const selectInputs = Array.from(form.querySelectorAll('select'));
const errorElements = new Map();
form.querySelectorAll('.error').forEach((el) => {
  const key = el.id.replace('error-', '');
  errorElements.set(key, el);
});

const inputElements = new Map();
[...numberInputs, ...selectInputs].forEach((el) => {
  inputElements.set(el.id, el);
});

const horizonErrorKey = 'horizonMonths';
const kpis = {
  oneTime: document.getElementById('kpiOneTime'),
  opex: document.getElementById('kpiOpex'),
  tco: document.getElementById('kpiTCO'),
  npv: document.getElementById('kpiNPV'),
  effRun: document.getElementById('kpiEffRun'),
  effOp: document.getElementById('kpiEffOp'),
};

const totalsTableBody = document.querySelector('#totals-table tbody');
const monthlyTableBody = document.querySelector('#monthly-table tbody');
const downloadCsvBtn = document.getElementById('downloadCsv');
const exportJsonBtn = document.getElementById('exportJson');
const resetBtn = document.getElementById('resetExample');
const loadPresetBtn = document.getElementById('loadPreset');
const providerSelect = document.getElementById('orchestration.provider');

const percentageFields = new Set([
  'seats.annualIncreasePct',
  'llm.cachingSavingsPct',
  'growth.monthlyUsageGrowthPct',
  'finance.discountRateAnnualPct',
]);

let vendorPresets = { ...TCO.presets.orchestrationDefaults };
let currentInputs = null;
let currentResult = null;
let totalsByHorizon = null;

fetch('./vendors.example.json')
  .then((res) => (res.ok ? res.json() : null))
  .then((json) => {
    if (json && typeof json === 'object') {
      vendorPresets = { ...vendorPresets, ...json };
    }
  })
  .catch(() => {
    // Ignore fetch errors, fall back to bundled presets.
  });

function sanitizeInputElement(el) {
  if (el.value === '') return;
  let numeric = Number(el.value);
  if (!Number.isFinite(numeric)) return;
  if (percentageFields.has(el.id)) {
    numeric = Math.min(100, Math.max(0, numeric));
  } else {
    numeric = Math.max(0, numeric);
  }
  el.value = Number.isInteger(numeric) ? String(numeric) : String(parseFloat(numeric.toFixed(6)));
}

function getNumericValue(id) {
  if (id === horizonErrorKey) {
    const checked = horizonRadios.find((radio) => radio.checked);
    if (!checked) return NaN;
    return Number(checked.value);
  }
  const el = inputElements.get(id);
  if (!el) return NaN;
  const trimmed = el.value.trim();
  if (trimmed === '') return NaN;
  const numeric = Number(trimmed);
  return Number.isFinite(numeric) ? numeric : NaN;
}

function gatherInputs() {
  const horizon = getNumericValue(horizonErrorKey);
  return {
    horizonMonths: Number.isFinite(horizon) ? horizon : NaN,
    seats: {
      count: getNumericValue('seats.count'),
      costPerSeatMonthly: getNumericValue('seats.costPerSeatMonthly'),
      annualIncreasePct: getNumericValue('seats.annualIncreasePct'),
    },
    orchestration: {
      provider: providerSelect.value,
      planBaseMonthly: getNumericValue('orchestration.planBaseMonthly'),
      operationsPerMonth: getNumericValue('orchestration.operationsPerMonth'),
      includedOperations: getNumericValue('orchestration.includedOperations'),
      overageCostPerOperation: getNumericValue('orchestration.overageCostPerOperation'),
      selfHostInfraMonthly: getNumericValue('orchestration.selfHostInfraMonthly'),
      adminHoursPerMonth: getNumericValue('orchestration.adminHoursPerMonth'),
      adminHourlyRate: getNumericValue('orchestration.adminHourlyRate'),
    },
    llm: {
      runsPerMonth: getNumericValue('llm.runsPerMonth'),
      inputTokensPerRun: getNumericValue('llm.inputTokensPerRun'),
      outputTokensPerRun: getNumericValue('llm.outputTokensPerRun'),
      pricePer1kInput: getNumericValue('llm.pricePer1kInput'),
      pricePer1kOutput: getNumericValue('llm.pricePer1kOutput'),
      embeddingTokensPerMonth: getNumericValue('llm.embeddingTokensPerMonth'),
      embeddingPricePer1k: getNumericValue('llm.embeddingPricePer1k'),
      cachingSavingsPct: getNumericValue('llm.cachingSavingsPct'),
      evalHoursPerMonth: getNumericValue('llm.evalHoursPerMonth'),
      evalHourlyRate: getNumericValue('llm.evalHourlyRate'),
    },
    storage: {
      gbStored: getNumericValue('storage.gbStored'),
      pricePerGbPerMonth: getNumericValue('storage.pricePerGbPerMonth'),
      gbEgressPerMonth: getNumericValue('storage.gbEgressPerMonth'),
      pricePerGbEgress: getNumericValue('storage.pricePerGbEgress'),
    },
    monitoring: {
      baseMonthly: getNumericValue('monitoring.baseMonthly'),
      eventsPerMonth: getNumericValue('monitoring.eventsPerMonth'),
      pricePer1kEvents: getNumericValue('monitoring.pricePer1kEvents'),
    },
    qa: {
      hoursPerMonth: getNumericValue('qa.hoursPerMonth'),
      hourlyRate: getNumericValue('qa.hourlyRate'),
    },
    oneTime: {
      implementationCost: getNumericValue('oneTime.implementationCost'),
      trainingCost: getNumericValue('oneTime.trainingCost'),
      migrationCost: getNumericValue('oneTime.migrationCost'),
    },
    growth: {
      monthlyUsageGrowthPct: getNumericValue('growth.monthlyUsageGrowthPct'),
    },
    finance: {
      discountRateAnnualPct: getNumericValue('finance.discountRateAnnualPct'),
    },
  };
}

function clearErrors() {
  errorElements.forEach((el) => {
    el.textContent = '';
  });
  inputElements.forEach((el) => el.classList.remove('error-state'));
  horizonRadios.forEach((radio) => radio.classList.remove('error-state'));
}

function renderErrors(errors) {
  clearErrors();
  Object.entries(errors).forEach(([key, message]) => {
    const errorEl = errorElements.get(key);
    if (errorEl) {
      errorEl.textContent = message;
    }
    if (key === horizonErrorKey) {
      horizonRadios.forEach((radio) => radio.classList.add('error-state'));
    } else {
      const input = inputElements.get(key);
      if (input) {
        input.classList.add('error-state');
      }
    }
  });
}

const money = (value, maxFractionDigits = 2) =>
  TCO.formatters.toMoney(value, 'USD', 'en-US', maxFractionDigits);
const integer = (value) => TCO.formatters.toInt(value, 'en-US');

function renderInvalidState() {
  kpis.oneTime.innerHTML = '<span>One-time</span><strong>—</strong>';
  kpis.opex.innerHTML = '<span>Operating expenses</span><strong>—</strong>';
  kpis.tco.innerHTML = '<span>Total cost of ownership</span><strong>—</strong>';
  kpis.npv.innerHTML = '<span>Net present value</span><strong>—</strong>';
  kpis.effRun.innerHTML = '<span>Effective cost / run</span><strong>—</strong>';
  kpis.effOp.innerHTML = '<span>Effective cost / operation</span><strong>—</strong>';
  totalsTableBody.innerHTML = '';
  monthlyTableBody.innerHTML = '';
}

function cloneInputs(inputs) {
  return JSON.parse(JSON.stringify(inputs));
}

function renderResults(inputs, result) {
  kpis.oneTime.innerHTML = `<span>One-time</span><strong>${money(result.totals.oneTime)}</strong>`;
  kpis.opex.innerHTML = `<span>Operating expenses</span><strong>${money(result.totals.opex)}</strong>`;
  kpis.tco.innerHTML = `<span>Total cost of ownership</span><strong>${money(result.totals.tco)}</strong>`;
  kpis.npv.innerHTML = `<span>Net present value</span><strong>${money(result.totals.npv)}</strong>`;
  kpis.effRun.innerHTML = `<span>Effective cost / run</span><strong>${money(result.totals.effectiveCostPerRun, 4)}</strong><span class="kpi-meta">${integer(result.totals.runs)} runs</span>`;
  kpis.effOp.innerHTML = `<span>Effective cost / operation</span><strong>${money(result.totals.effectiveCostPerOp, 6)}</strong><span class="kpi-meta">${integer(result.totals.ops)} ops</span>`;

  const horizons = [12, 24, 36];
  totalsByHorizon = {};
  horizons.forEach((h) => {
    const clone = cloneInputs(inputs);
    clone.horizonMonths = h;
    totalsByHorizon[h] = TCO.compute(clone);
  });

  const componentLabels = [
    ['seats', 'Seats'],
    ['orchestration', 'Orchestration'],
    ['llm', 'LLM'],
    ['storage', 'Storage'],
    ['monitoring', 'Monitoring'],
    ['qa', 'QA'],
  ];
  const specialRows = [
    ['oneTime', 'One-time'],
    ['opex', 'Operating expenses'],
    ['tco', 'Total cost of ownership'],
    ['npv', 'Net present value'],
  ];

  const rows = [];
  componentLabels.forEach(([key, label]) => {
    const cells = horizons.map((h) => money(totalsByHorizon[h].componentTotals[key]));
    rows.push({ label, cells });
  });
  specialRows.forEach(([key, label]) => {
    const cells = horizons.map((h) => money(totalsByHorizon[h].totals[key]));
    rows.push({ label, cells });
  });

  totalsTableBody.innerHTML = rows
    .map(
      (row) =>
        `<tr><th scope="row">${row.label}</th>${row.cells
          .map((cell) => `<td>${cell}</td>`)
          .join('')}</tr>`
    )
    .join('');

  monthlyTableBody.innerHTML = result.months
    .map((month) => {
      const cells = [
        month.m,
        money(month.seats),
        money(month.orchestration),
        money(month.llm),
        money(month.storage),
        money(month.monitoring),
        money(month.qa),
        money(month.opex),
        integer(month.runs),
        integer(month.ops),
      ];
      return `<tr>${cells
        .map((cell, index) =>
          index === 0 ? `<th scope="row">${cell}</th>` : `<td>${cell}</td>`
        )
        .join('')}</tr>`;
    })
    .join('');
}

function flattenInputs(obj, prefix = '') {
  const entries = [];
  Object.entries(obj).forEach(([key, value]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      entries.push(...flattenInputs(value, path));
    } else {
      entries.push([path, value]);
    }
  });
  return entries;
}

function buildCsv(inputs, result) {
  const lines = [];
  lines.push('Inputs');
  flattenInputs(inputs).forEach(([path, value]) => {
    lines.push(`${path},${value}`);
  });
  lines.push('');
  lines.push('Monthly breakdown');
  lines.push('Month,Seats,Orchestration,LLM,Storage,Monitoring,QA,Opex,Runs,Ops');
  result.months.forEach((month) => {
    lines.push([
      month.m,
      month.seats,
      month.orchestration,
      month.llm,
      month.storage,
      month.monitoring,
      month.qa,
      month.opex,
      month.runs,
      month.ops,
    ].join(','));
  });
  lines.push('');
  lines.push('Totals');
  lines.push('Component,Value');
  lines.push(`One-time,${result.totals.oneTime}`);
  lines.push(`Operating expenses,${result.totals.opex}`);
  lines.push(`Total cost of ownership,${result.totals.tco}`);
  lines.push(`Net present value,${result.totals.npv}`);
  lines.push(`Runs,${result.totals.runs}`);
  lines.push(`Operations,${result.totals.ops}`);
  lines.push(`Effective cost per run,${result.totals.effectiveCostPerRun}`);
  lines.push(`Effective cost per operation,${result.totals.effectiveCostPerOp}`);

  if (totalsByHorizon) {
    lines.push('');
    lines.push('Totals by horizon');
    lines.push('Horizon,One-time,Opex,TCO,NPV');
    Object.entries(totalsByHorizon).forEach(([h, data]) => {
      lines.push([
        `${h} months`,
        data.totals.oneTime,
        data.totals.opex,
        data.totals.tco,
        data.totals.npv,
      ].join(','));
    });
  }
  return lines.join('\n');
}

function triggerDownload(filename, content, type) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function update() {
  const inputs = gatherInputs();
  const validation = TCO.validateInputs(inputs);
  if (!validation.ok) {
    renderErrors(validation.errors);
    renderInvalidState();
    downloadCsvBtn.disabled = true;
    exportJsonBtn.disabled = true;
    currentInputs = null;
    currentResult = null;
    totalsByHorizon = null;
    return;
  }

  renderErrors({});
  const result = TCO.compute(inputs);
  renderResults(inputs, result);
  currentInputs = inputs;
  currentResult = result;
  downloadCsvBtn.disabled = false;
  exportJsonBtn.disabled = false;
}

function applyPreset(preset) {
  Object.entries(preset).forEach(([key, value]) => {
    const el = inputElements.get(`orchestration.${key}`);
    if (el) {
      el.value = value;
      sanitizeInputElement(el);
    }
  });
  update();
}

function resetToExample() {
  const example = TCO.presets.defaultExampleInput;
  horizonRadios.forEach((radio) => {
    radio.checked = Number(radio.value) === example.horizonMonths;
  });

  const assignGroup = (group, values) => {
    Object.entries(values).forEach(([key, value]) => {
      const id = `${group}.${key}`;
      const el = inputElements.get(id);
      if (el) {
        el.value = value;
      }
    });
  };

  assignGroup('seats', example.seats);
  providerSelect.value = example.orchestration.provider;
  assignGroup('orchestration', example.orchestration);
  assignGroup('llm', example.llm);
  assignGroup('storage', example.storage);
  assignGroup('monitoring', example.monitoring);
  assignGroup('qa', example.qa);
  assignGroup('oneTime', example.oneTime);
  assignGroup('growth', example.growth);
  assignGroup('finance', example.finance);

  numberInputs.forEach(sanitizeInputElement);
  update();
}

numberInputs.forEach((input) => {
  input.addEventListener('input', (event) => {
    sanitizeInputElement(event.target);
    update();
  });
});

selectInputs.forEach((select) => {
  select.addEventListener('change', update);
});

horizonRadios.forEach((radio) => {
  radio.addEventListener('change', update);
});

resetBtn.addEventListener('click', resetToExample);

loadPresetBtn.addEventListener('click', () => {
  const provider = providerSelect.value;
  const preset = vendorPresets[provider] || TCO.presets.orchestrationDefaults[provider];
  if (preset) {
    applyPreset(preset);
  }
});

downloadCsvBtn.addEventListener('click', () => {
  if (!currentInputs || !currentResult) return;
  const csv = buildCsv(currentInputs, currentResult);
  const timestamp = new Date().toISOString();
  triggerDownload(`tco-automation-stack-${timestamp}.csv`, csv, 'text/csv');
});

exportJsonBtn.addEventListener('click', () => {
  if (!currentInputs) return;
  const json = JSON.stringify(currentInputs, null, 2);
  const timestamp = new Date().toISOString();
  triggerDownload(`tco-automation-stack-${timestamp}.json`, json, 'application/json');
});

resetToExample();