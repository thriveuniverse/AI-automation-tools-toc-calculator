/**
 * tco.js
 * * Dependency-free ES module for calculating Total Cost of Ownership (TCO)
 * for an automation stack.
 * * Exports:
 * - validateInputs(i): { ok: boolean, errors: Record<string, string> }
 * - compute(i): { months, totals, componentTotals }
 * - formatters: { toMoney, toInt, toPct }
 * - presets: { defaultExampleInput, orchestrationDefaults }
 */

// --- Internal Helpers ---

/**
 * Clamps a number between a min and max value.
 * @param {number} num - The number to clamp.
 * @param {number} [min=0] - The minimum value.
 * @param {number} [max=Infinity] - The maximum value.
 * @returns {number} The clamped number.
 */
const clamp = (num, min = 0, max = Infinity) => Math.max(min, Math.min(num || 0, max));

/**
 * Ensures a number is positive (or zero).
 * @param {number} num - The number to check.
 * @returns {number} The number, or 0 if it was negative.
 */
const pos = (num) => Math.max(0, num || 0);

/**
 * Creates a sanitized, robust input object from the user-provided one,
 * applying defaults and clamping values to prevent calculation errors.
 * @param {object} i - The raw input object.
 * @returns {object} A sanitized copy of the input object.
 */
function getSanitizedInputs(i) {
  return {
    horizonMonths: [12, 24, 36].includes(i?.horizonMonths) ? i.horizonMonths : 12,
    
    seats: {
      count: pos(i?.seats?.count),
      costPerSeatMonthly: pos(i?.seats?.costPerSeatMonthly),
      annualIncreasePct: clamp(i?.seats?.annualIncreasePct, 0, 100),
    },
    orchestration: {
      provider: i?.orchestration?.provider || 'Custom',
      planBaseMonthly: pos(i?.orchestration?.planBaseMonthly),
      operationsPerMonth: pos(i?.orchestration?.operationsPerMonth),
      includedOperations: pos(i?.orchestration?.includedOperations),
      overageCostPerOperation: pos(i?.orchestration?.overageCostPerOperation),
      selfHostInfraMonthly: pos(i?.orchestration?.selfHostInfraMonthly),
      adminHoursPerMonth: pos(i?.orchestration?.adminHoursPerMonth),
      adminHourlyRate: pos(i?.orchestration?.adminHourlyRate),
    },
    llm: {
      runsPerMonth: pos(i?.llm?.runsPerMonth),
      inputTokensPerRun: pos(i?.llm?.inputTokensPerRun),
      outputTokensPerRun: pos(i?.llm?.outputTokensPerRun),
      pricePer1kInput: pos(i?.llm?.pricePer1kInput),
      pricePer1kOutput: pos(i?.llm?.pricePer1kOutput),
      embeddingTokensPerMonth: pos(i?.llm?.embeddingTokensPerMonth),
      embeddingPricePer1k: pos(i?.llm?.embeddingPricePer1k),
      cachingSavingsPct: clamp(i?.llm?.cachingSavingsPct, 0, 100),
      evalHoursPerMonth: pos(i?.llm?.evalHoursPerMonth),
      evalHourlyRate: pos(i?.llm?.evalHourlyRate),
    },
    storage: {
      gbStored: pos(i?.storage?.gbStored),
      pricePerGbPerMonth: pos(i?.storage?.pricePerGbPerMonth),
      gbEgressPerMonth: pos(i?.storage?.gbEgressPerMonth),
      pricePerGbEgress: pos(i?.storage?.pricePerGbEgress),
    },
    monitoring: {
      baseMonthly: pos(i?.monitoring?.baseMonthly),
      eventsPerMonth: pos(i?.monitoring?.eventsPerMonth),
      pricePer1kEvents: pos(i?.monitoring?.pricePer1kEvents),
    },
    qa: {
      hoursPerMonth: pos(i?.qa?.hoursPerMonth),
      hourlyRate: pos(i?.qa?.hourlyRate),
    },
    oneTime: {
      implementationCost: pos(i?.oneTime?.implementationCost),
      trainingCost: pos(i?.oneTime?.trainingCost),
      migrationCost: pos(i?.oneTime?.migrationCost),
    },
    growth: {
      // Allow high growth, just ensure it's a positive number
      monthlyUsageGrowthPct: pos(i?.growth?.monthlyUsageGrowthPct),
    },
    finance: {
      discountRateAnnualPct: clamp(i?.finance?.discountRateAnnualPct, 0, 100),
    },
  };
}


// --- Exported Functions & Objects ---

/**
 * A collection of simple formatting utilities.
 */
const formatters = {
  /**
   * Formats a number as currency.
   * @param {number} val - The number.
   * @param {string} [currency='€'] - The currency code.
   * @param {string} [locale='de-DE'] - The locale.
   * @param {number} [maxFractionDigits=2] - Max decimal places.
   * @returns {string} The formatted currency string.
   */
  toMoney: (val, currency = '€', locale = 'de-DE', maxFractionDigits = 2) => {
    return new Intl.NumberFormat(locale, { 
      style: 'currency', 
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: maxFractionDigits
    }).format(val);
  },

  /**
   * Formats a number as a rounded integer.
   * @param {number} val - The number.
   * @param {string} [locale='en-US'] - The locale.
   * @returns {string} The formatted integer string.
   */
  toInt: (val, locale = 'en-US') => {
    return new Intl.NumberFormat(locale, { 
      style: 'decimal', 
      maximumFractionDigits: 0 
    }).format(val);
  },

  /**
   * Formats a number (0-100) as a percentage.
   * @param {number} val - The number (e.g., 5.5 for 5.5%).
   * @param {string} [locale='en-US'] - The locale.
   * @returns {string} The formatted percentage string.
   */
  toPct: (val, locale = 'en-US') => {
    return new Intl.NumberFormat(locale, { 
      style: 'percent', 
      minimumFractionDigits: 1, 
      maximumFractionDigits: 1 
    }).format((val || 0) / 100);
  }
};

/**
 * Contains default input data and orchestration provider placeholders.
 */
const presets = {
  /**
   * Placeholder defaults for various orchestration providers.
   * These are not real prices.
   */
  orchestrationDefaults: {
    'Zapier': {
      planBaseMonthly: 100,
      includedOperations: 10000,
      overageCostPerOperation: 0.001,
      selfHostInfraMonthly: 0,
    },
    'Make': {
      planBaseMonthly: 99,
      includedOperations: 200000,
      overageCostPerOperation: 0.0004,
      selfHostInfraMonthly: 0,
    },
    'n8n': {
      planBaseMonthly: 50,
      includedOperations: 50000,
      overageCostPerOperation: 0.0005,
      selfHostInfraMonthly: 25, // Placeholder for self-host infra
    },
    'Workato': {
      planBaseMonthly: 1000,
      includedOperations: 1000000,
      overageCostPerOperation: 0.0001,
      selfHostInfraMonthly: 0,
    },
    'Custom': {
      planBaseMonthly: 0,
      includedOperations: 0,
      overageCostPerOperation: 0,
      selfHostInfraMonthly: 200, // Placeholder for custom infra
    }
  },

  /**
   * A complete, default example input object for testing.
   */
  defaultExampleInput: {
    horizonMonths: 24,
    seats: { count: 15, costPerSeatMonthly: 12, annualIncreasePct: 3 },
    orchestration: {
      provider: 'Make',
      planBaseMonthly: 99, operationsPerMonth: 250000,
      includedOperations: 200000, overageCostPerOperation: 0.0004,
      selfHostInfraMonthly: 0,
      adminHoursPerMonth: 10, adminHourlyRate: 45
    },
    llm: {
      runsPerMonth: 20000,
      inputTokensPerRun: 1200, outputTokensPerRun: 800,
      pricePer1kInput: 0.003, pricePer1kOutput: 0.006,
      embeddingTokensPerMonth: 5_000_000, embeddingPricePer1k: 0.0001,
      cachingSavingsPct: 25,
      evalHoursPerMonth: 15, evalHourlyRate: 55
    },
    storage: { gbStored: 500, pricePerGbPerMonth: 0.018, gbEgressPerMonth: 50, pricePerGbEgress: 0.08 },
    monitoring: { baseMonthly: 20, eventsPerMonth: 1_200_000, pricePer1kEvents: 0.0007 },
    qa: { hoursPerMonth: 12, hourlyRate: 50 },
    oneTime: { implementationCost: 9500, trainingCost: 2500, migrationCost: 1500 },
    growth: { monthlyUsageGrowthPct: 4 },
    finance: { discountRateAnnualPct: 8 }
  }
};

/**
 * Validates the input object for correct types and ranges.
 * @param {object} i - The raw input object.
 * @returns {{ok: boolean, errors: Record<string, string>}} Validation result.
 */
function validateInputs(i) {
  const errors = {};
  if (!i) return { ok: false, errors: { global: 'Input object is null or undefined.' } };

  /**
   * @param {any} val
   * @param {string} path
   * @param {number} [min=0]
   * @param {number} [max=Infinity]
   * @param {boolean} [isPct=false]
   */
  const check = (val, path, min = 0, max = Infinity, isPct = false) => {
    if (typeof val !== 'number' || val < min || val > max) {
      errors[path] = `Must be a number${isPct ? ' between 0-100' : ' >= ' + min}${max === Infinity ? '' : ' and <= ' + max}.`;
    }
  };

  /**
   * @param {any} val
   * @param {string} path
   * @param {Array<any>} [values=[]]
   */
  const checkEnum = (val, path, values = []) => {
    if (!values.includes(val)) {
      errors[path] = `Invalid value. Must be one of: ${values.join(', ')}`;
    }
  };

  // --- Start Checks ---
  checkEnum(i.horizonMonths, 'horizonMonths', [12, 24, 36]);

  // Seats
  check(i.seats?.count, 'seats.count');
  check(i.seats?.costPerSeatMonthly, 'seats.costPerSeatMonthly');
  check(i.seats?.annualIncreasePct, 'seats.annualIncreasePct', 0, 100, true);

  // Orchestration
  checkEnum(i.orchestration?.provider, 'orchestration.provider', ['Zapier', 'Make', 'n8n', 'Workato', 'Custom']);
  check(i.orchestration?.planBaseMonthly, 'orchestration.planBaseMonthly');
  check(i.orchestration?.operationsPerMonth, 'orchestration.operationsPerMonth');
  check(i.orchestration?.includedOperations, 'orchestration.includedOperations');
  check(i.orchestration?.overageCostPerOperation, 'orchestration.overageCostPerOperation');
  check(i.orchestration?.selfHostInfraMonthly, 'orchestration.selfHostInfraMonthly');
  check(i.orchestration?.adminHoursPerMonth, 'orchestration.adminHoursPerMonth');
  check(i.orchestration?.adminHourlyRate, 'orchestration.adminHourlyRate');

  // LLM
  check(i.llm?.runsPerMonth, 'llm.runsPerMonth');
  check(i.llm?.inputTokensPerRun, 'llm.inputTokensPerRun');
  check(i.llm?.outputTokensPerRun, 'llm.outputTokensPerRun');
  check(i.llm?.pricePer1kInput, 'llm.pricePer1kInput');
  check(i.llm?.pricePer1kOutput, 'llm.pricePer1kOutput');
  check(i.llm?.embeddingTokensPerMonth, 'llm.embeddingTokensPerMonth');
  check(i.llm?.embeddingPricePer1k, 'llm.embeddingPricePer1k');
  check(i.llm?.cachingSavingsPct, 'llm.cachingSavingsPct', 0, 100, true);
  check(i.llm?.evalHoursPerMonth, 'llm.evalHoursPerMonth');
  check(i.llm?.evalHourlyRate, 'llm.evalHourlyRate');

  // Storage
  check(i.storage?.gbStored, 'storage.gbStored');
  check(i.storage?.pricePerGbPerMonth, 'storage.pricePerGbPerMonth');
  check(i.storage?.gbEgressPerMonth, 'storage.gbEgressPerMonth');
  check(i.storage?.pricePerGbEgress, 'storage.pricePerGbEgress');

  // Monitoring
  check(i.monitoring?.baseMonthly, 'monitoring.baseMonthly');
  check(i.monitoring?.eventsPerMonth, 'monitoring.eventsPerMonth');
  check(i.monitoring?.pricePer1kEvents, 'monitoring.pricePer1kEvents');

  // QA
  check(i.qa?.hoursPerMonth, 'qa.hoursPerMonth');
  check(i.qa?.hourlyRate, 'qa.hourlyRate');
  
  // OneTime
  check(i.oneTime?.implementationCost, 'oneTime.implementationCost');
  check(i.oneTime?.trainingCost, 'oneTime.trainingCost');
  check(i.oneTime?.migrationCost, 'oneTime.migrationCost');

  // Growth
  check(i.growth?.monthlyUsageGrowthPct, 'growth.monthlyUsageGrowthPct');
  
  // Finance
  check(i.finance?.discountRateAnnualPct, 'finance.discountRateAnnualPct', 0, 100, true);

  return { ok: Object.keys(errors).length === 0, errors };
}

/**
 * Computes the TCO based on the provided input object.
 * @param {object} inputs - The raw input object.
 * @returns {{
 * months: Array<{m: number, seats: number, orchestration: number, llm: number, storage: number, monitoring: number, qa: number, opex: number, runs: number, ops: number}>,
 * totals: {oneTime: number, opex: number, tco: number, npv: number, runs: number, ops: number, effectiveCostPerRun: number, effectiveCostPerOp: number},
 * componentTotals: {seats: number, orchestration: number, llm: number, storage: number, monitoring: number, qa: number}
 * }}
 */
function compute(inputs) {
  // Use sanitized inputs to prevent crashes and NaN values
  const i = getSanitizedInputs(inputs);

  // --- Setup ---
  const months = [];
  const componentTotals = { seats: 0, orchestration: 0, llm: 0, storage: 0, monitoring: 0, qa: 0 };
  let totalRuns = 0;
  let totalOps = 0;
  let opexTotal = 0;
  let npvOpexTotal = 0; // Accumulator for the discounted opex sum

  // --- Financial & Growth Factors ---
  // Let g = monthlyUsageGrowthPct / 100.
  const g = i.growth.monthlyUsageGrowthPct / 100;
  // r_annual = discountRateAnnualPct / 100
  const r_annual = i.finance.discountRateAnnualPct / 100;
  // r_monthly = (1 + r_annual) ** (1/12) - 1
  const r_monthly = (1 + r_annual) ** (1 / 12) - 1;
  const annualSeatIncrease = i.seats.annualIncreasePct / 100;
  const cachingSavings = i.llm.cachingSavingsPct / 100;

  // --- One Time Costs ---
  // oneTimeTotal = implementationCost + trainingCost + migrationCost
  const oneTimeTotal = i.oneTime.implementationCost + i.oneTime.trainingCost + i.oneTime.migrationCost;

  // --- Monthly Loop (m = 1..horizonMonths) ---
  for (let m = 1; m <= i.horizonMonths; m++) {
    
    // --- Seats (with annual uplift) ---
    // seatsMultiplier = (1 + annualIncreasePct/100) ** floor((m-1)/12)
    const seatsMultiplier = (1 + annualSeatIncrease) ** Math.floor((m - 1) / 12);
    // seatsCost_m = count * costPerSeatMonthly * seatsMultiplier
    const seatsCost_m = i.seats.count * i.seats.costPerSeatMonthly * seatsMultiplier;
    
    // --- Orchestration (with usage growth) ---
    // ops_m = operationsPerMonth * (1 + g) ** (m - 1)
    const ops_m = i.orchestration.operationsPerMonth * ((1 + g) ** (m - 1));
    // overageOps_m = max(0, ops_m - includedOperations)
    const overageOps_m = Math.max(0, ops_m - i.orchestration.includedOperations);
    // overageCost_m = overageOps_m * overageCostPerOperation
    const overageCost_m = overageOps_m * i.orchestration.overageCostPerOperation;
    const adminCost_m = i.orchestration.adminHoursPerMonth * i.orchestration.adminHourlyRate;
    // orchestrationCost_m = planBaseMonthly + overageCost_m + selfHostInfraMonthly + (adminHoursPerMonth * adminHourlyRate)
    const orchestrationCost_m = i.orchestration.planBaseMonthly + overageCost_m + i.orchestration.selfHostInfraMonthly + adminCost_m;
    
    // --- LLM/API (with caching on input only) ---
    // runs_m = runsPerMonth * (1 + g) ** (m - 1)
    const runs_m = i.llm.runsPerMonth * ((1 + g) ** (m - 1));
    // inputTokens_m = runs_m * max(inputTokensPerRun * (1 - cachingSavingsPct/100), 0)
    const inputTokens_m = runs_m * Math.max(0, i.llm.inputTokensPerRun * (1 - cachingSavings));
    // outputTokens_m = runs_m * outputTokensPerRun
    const outputTokens_m = runs_m * i.llm.outputTokensPerRun;
    const evalCost_m = i.llm.evalHoursPerMonth * i.llm.evalHourlyRate;
    // llmCost_m = (inputTokens_m/1000)*pricePer1kInput + (outputTokens_m/1000)*pricePer1kOutput + (embeddingTokensPerMonth/1000)*embeddingPricePer1k + (evalHoursPerMonth * evalHourlyRate)
    const llmCost_m = (inputTokens_m / 1000) * i.llm.pricePer1kInput +
                    (outputTokens_m / 1000) * i.llm.pricePer1kOutput +
                    (i.llm.embeddingTokensPerMonth / 1000) * i.llm.embeddingPricePer1k +
                    evalCost_m;
    
    // --- Storage ---
    // storageCost_m = (gbStored * pricePerGbPerMonth) + (gbEgressPerMonth * pricePerGbEgress)
    const storageCost_m = (i.storage.gbStored * i.storage.pricePerGbPerMonth) + (i.storage.gbEgressPerMonth * i.storage.pricePerGbEgress);

    // --- Monitoring ---
    // monitoringCost_m = baseMonthly + (eventsPerMonth/1000) * pricePer1kEvents
    const monitoringCost_m = i.monitoring.baseMonthly + (i.monitoring.eventsPerMonth / 1000) * i.monitoring.pricePer1kEvents;

    // --- QA ---
    // qaCost_m = hoursPerMonth * hourlyRate
    const qaCost_m = i.qa.hoursPerMonth * i.qa.hourlyRate;
    
    // --- Monthly Opex ---
    // opex_m = seatsCost_m + orchestrationCost_m + llmCost_m + storageCost_m + monitoringCost_m + qaCost_m
    const opex_m = seatsCost_m + orchestrationCost_m + llmCost_m + storageCost_m + monitoringCost_m + qaCost_m;

    // --- Store Monthly Data ---
    months.push({
      m,
      seats: seatsCost_m,
      orchestration: orchestrationCost_m,
      llm: llmCost_m,
      storage: storageCost_m,
      monitoring: monitoringCost_m,
      qa: qaCost_m,
      opex: opex_m,
      runs: runs_m,
      ops: ops_m,
    });

    // --- Accumulate Totals ---
    componentTotals.seats += seatsCost_m;
    componentTotals.orchestration += orchestrationCost_m;
    componentTotals.llm += llmCost_m;
    componentTotals.storage += storageCost_m;
    componentTotals.monitoring += monitoringCost_m;
    componentTotals.qa += qaCost_m;

    totalRuns += runs_m;
    totalOps += ops_m;
    // opexTotal = sum(opex_m)
    opexTotal += opex_m;
    
    // --- Accumulate NPV Total ---
    // sum( opex_m / (1 + r_monthly) ** m )
    npvOpexTotal += opex_m / ((1 + r_monthly) ** m);
  }
  
  // --- Final Calculations ---
  
  // tco = oneTimeTotal + opexTotal
  const tco = oneTimeTotal + opexTotal;
  
  // npv = oneTimeTotal + sum( opex_m / (1 + r_monthly) ** m )
  const npv = oneTimeTotal + npvOpexTotal;
  
  // effectiveCostPerRun = (opexTotal) / max(totalRuns, 1)
  const effectiveCostPerRun = opexTotal / Math.max(1, totalRuns);
  // effectiveCostPerOp  = (opexTotal) / max(totalOps, 1)
  const effectiveCostPerOp = opexTotal / Math.max(1, totalOps);

  // --- Return Structure ---
  return {
    months,
    totals: {
      oneTime: oneTimeTotal,
      opex: opexTotal,
      tco,
      npv,
      runs: totalRuns,
      ops: totalOps,
      effectiveCostPerRun,
      effectiveCostPerOp,
    },
    componentTotals,
  };
}


// --- Main Exports ---
export {
  validateInputs,
  compute,
  formatters,
  presets
};


// --- Self-Test Block (runs in Node.js) ---
if (typeof window === 'undefined' && typeof process !== 'undefined') {
  console.log('Running TCO module self-test...');
  
  const testInput = presets.defaultExampleInput;
  
  // Test Validation
  const validation = validateInputs(testInput);
  console.assert(validation.ok, 'Validation failed on default preset', validation.errors);
  
  const badValidation = validateInputs({ horizonMonths: 13, seats: { count: -1 }});
  console.assert(!badValidation.ok, 'Validation passed on bad input');
  console.assert(badValidation.errors.horizonMonths, 'Missing horizon error');
  console.assert(badValidation.errors['seats.count'], 'Missing seats.count error');

  // Test Computation
  try {
    const result = compute(testInput);
    const { months, totals, componentTotals } = result;

    console.assert(totals.tco > totals.oneTime, 'TCO should be greater than One-Time cost');
    console.assert(totals.tco === totals.oneTime + totals.opex, 'TCO = OneTime + Opex failed');
    console.assert(months.length === testInput.horizonMonths, 'Months array length mismatch');
    
    const hasNaN = months.some(m => Object.values(m).some(v => isNaN(v)));
    console.assert(!hasNaN, 'NaN found in monthly results');
    
    const totalsHasNaN = Object.values(totals).some(isNaN);
    console.assert(!totalsHasNaN, 'NaN found in totals');

    const componentSum = Object.values(componentTotals).reduce((a, b) => a + b, 0);
    console.assert(Math.abs(componentSum - totals.opex) < 0.001, 'Component total sum != Opex total');

    console.log('\n--- Self-Test Passed ---');
    console.log(`Example Input: ${testInput.horizonMonths} months, ${testInput.growth.monthlyUsageGrowthPct}% growth, ${testInput.finance.discountRateAnnualPct}% discount rate`);
    console.log(`TCO: ${formatters.toMoney(totals.tco)}`);
    console.log(`NPV: ${formatters.toMoney(totals.npv)}`);
    console.log(`Total Opex: ${formatters.toMoney(totals.opex)}`);
    console.log(`Total One-Time: ${formatters.toMoney(totals.oneTime)}`);
    console.log(`Total Runs: ${formatters.toInt(totals.runs)} (Eff. Cost: ${formatters.toMoney(totals.effectiveCostPerRun, '€', 'de-DE', 6)})`);
    console.log(`Total Ops: ${formatters.toInt(totals.ops)} (Eff. Cost: ${formatters.toMoney(totals.effectiveCostPerOp, '€', 'de-DE', 6)})`);
    console.log('--------------------------\n');

  } catch (e) {
    console.error('Self-test computation failed:', e);
  }
}