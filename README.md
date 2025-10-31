# TCO for Automation Stack

A single-page calculator that estimates the total cost of ownership (TCO) for an automation stack by combining licensing, usage, labor, and infrastructure assumptions. The calculator uses the shared `tco.js` module for validation and computation, and exposes CSV/JSON exports for further analysis.

## Getting started

1. Clone or download this repository.
2. Open `tco-automation-stack/index.html` directly in a modern browser **or** serve the folder with any static file server.
   - Example using `npx`: `npx serve tco-automation-stack`

The app runs entirely client-side; no build step or dependencies are required.

## Inputs

All numeric inputs reject negative values and clamp percentages to 0–100.

| Group | Fields |
| --- | --- |
| Horizon | `horizonMonths` (radio: 12 / 24 / 36 months) |
| Seats | `seats.count`, `seats.costPerSeatMonthly`, `seats.annualIncreasePct` |
| Orchestration | `orchestration.provider`, `orchestration.planBaseMonthly`, `orchestration.operationsPerMonth`, `orchestration.includedOperations`, `orchestration.overageCostPerOperation`, `orchestration.selfHostInfraMonthly`, `orchestration.adminHoursPerMonth`, `orchestration.adminHourlyRate` |
| LLM / API | `llm.runsPerMonth`, `llm.inputTokensPerRun`, `llm.outputTokensPerRun`, `llm.pricePer1kInput`, `llm.pricePer1kOutput`, `llm.embeddingTokensPerMonth`, `llm.embeddingPricePer1k`, `llm.cachingSavingsPct`, `llm.evalHoursPerMonth`, `llm.evalHourlyRate` |
| Storage | `storage.gbStored`, `storage.pricePerGbPerMonth`, `storage.gbEgressPerMonth`, `storage.pricePerGbEgress` |
| Monitoring | `monitoring.baseMonthly`, `monitoring.eventsPerMonth`, `monitoring.pricePer1kEvents` |
| QA | `qa.hoursPerMonth`, `qa.hourlyRate` |
| One-time | `oneTime.implementationCost`, `oneTime.trainingCost`, `oneTime.migrationCost` |
| Growth & Finance | `growth.monthlyUsageGrowthPct`, `finance.discountRateAnnualPct` |

## Calculation summary

The module sanitises inputs and applies the following formulas for each month `m` up to the selected horizon:

- **Seat cost**: `seats.count * seats.costPerSeatMonthly * (1 + annualIncreasePct) ^ floor((m-1)/12)`
- **Operations growth**: multiplies orchestration operations and LLM runs by `(1 + growth.monthlyUsageGrowthPct) ^ (m-1)`
- **Orchestration cost**: `planBaseMonthly + max(0, operations - includedOperations) * overageCostPerOperation + selfHostInfraMonthly + adminHoursPerMonth * adminHourlyRate`
- **LLM cost**: billed input tokens after caching, output tokens, embeddings, plus evaluation labour
- **Storage cost**: `gbStored * pricePerGbPerMonth + gbEgressPerMonth * pricePerGbEgress`
- **Monitoring cost**: `baseMonthly + (eventsPerMonth / 1000) * pricePer1kEvents`
- **QA cost**: `hoursPerMonth * hourlyRate`
- **Monthly Opex**: sum of seats + orchestration + LLM + storage + monitoring + QA
- **One-time total**: sum of implementation + training + migration
- **TCO**: `oneTimeTotal + Σ monthly Opex`
- **NPV**: `oneTimeTotal + Σ (Opex_m / (1 + r_monthly)^m)` where `r_monthly = (1 + discountRateAnnualPct/100)^(1/12) - 1`
- **Effective costs**: `Σ Opex / Σ runs` and `Σ Opex / Σ operations`

The results section displays monthly breakdowns, totals per 12/24/36 months, net present value, and effective per-run/operation costs.

## Presets

- **Reset to example** loads `TCO.presets.defaultExampleInput` on page load and when the button is pressed.
- **Load orchestration preset** fills plan details for the selected provider using `vendors.example.json` (if present) or the built-in `TCO.presets.orchestrationDefaults` placeholders. Replace these placeholder numbers with current vendor pricing before using the results.

## Accessibility

All inputs are labeled, keyboard accessible, and provide inline validation messages. Focus styles are visible, and tables use semantic headers to support assistive technologies. The layout collapses to a single column on small screens to remain readable.

## Exporting data

- **Download CSV**: saves the active inputs, monthly breakdown, and summary totals. The filename includes an ISO timestamp for traceability.
- **Export JSON**: saves the current input object for reuse or sharing.

Both exports are enabled only when inputs validate successfully.

## Disclaimer

The bundled vendor prices are illustrative placeholders. Validate all assumptions and replace with accurate numbers before making financial decisions.