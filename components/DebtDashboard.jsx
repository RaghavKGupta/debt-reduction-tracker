"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  Calendar,
  DollarSign,
  Gauge,
  GitCompare,
  ListChecks,
  Plus,
  RotateCcw,
  Sparkles,
  Target,
  Trash2,
  TrendingDown,
  Wallet,
} from "lucide-react";
import {
  DEFAULT_DEBTS,
  DEFAULT_PLAN,
  STRATEGIES,
  buildInsights,
  buildScenarioSet,
  compareStrategies,
  formatMoney,
  formatMoneyExact,
  formatMonths,
  formatPercent,
  getStrategyLabel,
  normalizeDebts,
  simulatePlan,
} from "../lib/debtEngine";

const moneyFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

const monthFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

function formatMonth(dateString) {
  if (!dateString) return "Not reached";
  return monthFormatter.format(new Date(`${dateString}T00:00:00Z`));
}

function toNumber(value) {
  if (value === "") return 0;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function fieldNumber(value, decimals = 0) {
  const fixed = Number(value || 0).toFixed(decimals);
  return fixed.replace(/\.0+$/, "").replace(/(\.\d*?)0+$/, "$1");
}

export default function DebtDashboard() {
  const [debts, setDebts] = useState(DEFAULT_DEBTS);
  const [plan, setPlan] = useState(DEFAULT_PLAN);

  const modelInput = useMemo(
    () => ({
      debts,
      monthlyBudget: plan.monthlyBudget,
      startDate: plan.startDate,
      strategy: plan.strategy,
    }),
    [debts, plan],
  );

  const result = useMemo(() => simulatePlan(modelInput), [modelInput]);
  const comparisons = useMemo(() => compareStrategies(modelInput), [modelInput]);
  const scenarios = useMemo(() => buildScenarioSet(modelInput), [modelInput]);
  const insights = useMemo(() => buildInsights(result, comparisons, scenarios), [result, comparisons, scenarios]);
  const normalizedDebts = useMemo(() => normalizeDebts(debts), [debts]);

  const bestStrategy = comparisons.find((comparison) => comparison.isComplete);
  const baselineScenario = scenarios[0]?.result;

  function updatePlanField(field, value) {
    setPlan((current) => ({ ...current, [field]: value }));
  }

  function updateDebt(id, patch) {
    setDebts((current) => current.map((debt) => (debt.id === id ? { ...debt, ...patch } : debt)));
  }

  function addDebt() {
    const nextIndex = debts.length + 1;
    setDebts((current) => [
      ...current,
      {
        id: `debt-${Date.now()}`,
        name: `Debt ${nextIndex}`,
        balance: 1000,
        apr: 0.1999,
        minimumPayment: 50,
        customRank: nextIndex,
      },
    ]);
  }

  function removeDebt(id) {
    setDebts((current) => (current.length > 1 ? current.filter((debt) => debt.id !== id) : current));
  }

  function resetModel() {
    setDebts(DEFAULT_DEBTS);
    setPlan(DEFAULT_PLAN);
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <div>
          <p className="eyebrow">Debt payoff planner</p>
          <h1>Debt Reduction Studio</h1>
        </div>
        <button className="icon-button" type="button" onClick={resetModel} title="Reset workbook defaults" aria-label="Reset workbook defaults">
          <RotateCcw size={18} />
        </button>
      </header>

      <section className="dashboard-grid">
        <aside className="control-rail">
          <section className="surface">
            <div className="section-heading">
              <div>
                <p className="eyebrow">Plan inputs</p>
                <h2>Payment model</h2>
              </div>
              <Gauge size={20} />
            </div>

            <div className="input-grid two">
              <label>
                <span>Balance date</span>
                <input
                  type="date"
                  value={plan.startDate}
                  onChange={(event) => updatePlanField("startDate", event.target.value)}
                />
              </label>
              <label>
                <span>Monthly payment</span>
                <input
                  type="number"
                  min="0"
                  step="50"
                  value={fieldNumber(plan.monthlyBudget)}
                  onChange={(event) => updatePlanField("monthlyBudget", toNumber(event.target.value))}
                />
              </label>
            </div>

            <div className="strategy-grid" role="tablist" aria-label="Payoff strategy">
              {STRATEGIES.map((strategy) => (
                <button
                  key={strategy.id}
                  type="button"
                  className={strategy.id === plan.strategy ? "strategy-pill active" : "strategy-pill"}
                  onClick={() => updatePlanField("strategy", strategy.id)}
                  title={strategy.description}
                >
                  <span>{strategy.label}</span>
                  <small>{strategy.shortLabel}</small>
                </button>
              ))}
            </div>
          </section>

          <section className="surface debt-editor">
            <div className="section-heading">
              <div>
                <p className="eyebrow">Workbook defaults</p>
                <h2>Debt table</h2>
              </div>
              <button className="icon-button" type="button" onClick={addDebt} title="Add debt" aria-label="Add debt">
                <Plus size={18} />
              </button>
            </div>

            <div className="debt-table" role="table">
              <div className="debt-row debt-header" role="row">
                <span>Name</span>
                <span>Balance</span>
                <span>APR</span>
                <span>Min</span>
                <span>Rank</span>
                <span />
              </div>
              {debts.map((debt) => (
                <div className="debt-row" role="row" key={debt.id}>
                  <input
                    aria-label={`${debt.name} name`}
                    value={debt.name}
                    onChange={(event) => updateDebt(debt.id, { name: event.target.value })}
                  />
                  <input
                    aria-label={`${debt.name} balance`}
                    type="number"
                    min="0"
                    step="100"
                    value={fieldNumber(debt.balance)}
                    onChange={(event) => updateDebt(debt.id, { balance: toNumber(event.target.value) })}
                  />
                  <input
                    aria-label={`${debt.name} annual percentage rate`}
                    type="number"
                    min="0"
                    step="0.1"
                    value={fieldNumber(debt.apr * 100, 2)}
                    onChange={(event) => updateDebt(debt.id, { apr: toNumber(event.target.value) / 100 })}
                  />
                  <input
                    aria-label={`${debt.name} minimum payment`}
                    type="number"
                    min="0"
                    step="25"
                    value={fieldNumber(debt.minimumPayment)}
                    onChange={(event) => updateDebt(debt.id, { minimumPayment: toNumber(event.target.value) })}
                  />
                  <input
                    aria-label={`${debt.name} custom rank`}
                    type="number"
                    min="1"
                    step="1"
                    value={fieldNumber(debt.customRank)}
                    onChange={(event) => updateDebt(debt.id, { customRank: toNumber(event.target.value) })}
                  />
                  <button
                    className="icon-button subtle"
                    type="button"
                    onClick={() => removeDebt(debt.id)}
                    title="Remove debt"
                    aria-label={`Remove ${debt.name}`}
                    disabled={debts.length === 1}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              ))}
            </div>
          </section>
        </aside>

        <section className="analysis-stack">
          <div className="metric-grid">
            <Metric
              icon={<Wallet size={20} />}
              label="Total debt"
              value={formatMoney(result.startingBalance)}
              detail={`${normalizedDebts.length} active debts`}
            />
            <Metric
              icon={<Calendar size={20} />}
              label="Debt-free date"
              value={formatMonth(result.payoffDate)}
              detail={result.isComplete ? formatMonths(result.payoffMonths) : "Beyond 600 months"}
            />
            <Metric
              icon={<TrendingDown size={20} />}
              label="Interest"
              value={formatMoney(result.totalInterest)}
              detail={`${formatMoney(result.firstMonthMinimumTotal)} first minimums`}
            />
            <Metric
              icon={<Target size={20} />}
              label="Best strategy"
              value={bestStrategy ? getStrategyLabel(bestStrategy.strategy) : "Not found"}
              detail={bestStrategy ? `${formatMoney(bestStrategy.totalInterest)} interest` : "Increase payment"}
            />
          </div>

          <section className="surface hero-panel">
            <div className="section-heading">
              <div>
                <p className="eyebrow">Selected strategy</p>
                <h2>{getStrategyLabel(plan.strategy)}</h2>
              </div>
              <Sparkles size={20} />
            </div>
            <PayoffCurve history={result.history} />
          </section>

          <div className="split-grid">
            <section className="surface">
              <div className="section-heading">
                <div>
                  <p className="eyebrow">Strategy spread</p>
                  <h2>Interest comparison</h2>
                </div>
                <GitCompare size={20} />
              </div>
              <StrategyComparison comparisons={comparisons} selectedStrategy={plan.strategy} />
            </section>

            <section className="surface">
              <div className="section-heading">
                <div>
                  <p className="eyebrow">Debt mix</p>
                  <h2>Balance exposure</h2>
                </div>
                <DollarSign size={20} />
              </div>
              <DebtComposition debts={normalizedDebts} />
            </section>
          </div>

          <div className="split-grid">
            <section className="surface">
              <div className="section-heading">
                <div>
                  <p className="eyebrow">Scenarios</p>
                  <h2>What changes the date</h2>
                </div>
                <ListChecks size={20} />
              </div>
              <ScenarioCards scenarios={scenarios} baseline={baselineScenario} />
            </section>

            <section className="surface">
              <div className="section-heading">
                <div>
                  <p className="eyebrow">Insights</p>
                  <h2>Signals</h2>
                </div>
                <AlertTriangle size={20} />
              </div>
              <InsightList insights={insights} />
            </section>
          </div>

          <div className="split-grid">
            <section className="surface">
              <div className="section-heading">
                <div>
                  <p className="eyebrow">Payoff order</p>
                  <h2>Milestones</h2>
                </div>
                <Target size={20} />
              </div>
              <PayoffTimeline result={result} />
            </section>

            <section className="surface">
              <div className="section-heading">
                <div>
                  <p className="eyebrow">Cash flow</p>
                  <h2>First 12 months</h2>
                </div>
                <TrendingDown size={20} />
              </div>
              <SchedulePreview history={result.history} />
            </section>
          </div>
        </section>
      </section>
    </main>
  );
}

function Metric({ icon, label, value, detail }) {
  return (
    <article className="metric">
      <div className="metric-icon">{icon}</div>
      <div>
        <p>{label}</p>
        <strong>{value}</strong>
        <span>{detail}</span>
      </div>
    </article>
  );
}

function PayoffCurve({ history }) {
  const width = 760;
  const height = 260;
  const padding = 30;
  const usableWidth = width - padding * 2;
  const usableHeight = height - padding * 2;
  const maxBalance = Math.max(...history.map((point) => point.totalBalance), 1);
  const maxMonth = Math.max(history[history.length - 1]?.monthIndex || 1, 1);
  const points = history.map((point) => {
    const x = padding + (point.monthIndex / maxMonth) * usableWidth;
    const y = padding + usableHeight - (point.totalBalance / maxBalance) * usableHeight;
    return { ...point, x, y };
  });
  const linePath = points.map((point, index) => `${index === 0 ? "M" : "L"} ${point.x} ${point.y}`).join(" ");
  const areaPath = `${linePath} L ${points[points.length - 1]?.x || padding} ${height - padding} L ${padding} ${
    height - padding
  } Z`;
  const midPoint = points[Math.floor(points.length / 2)] || points[0];
  const lastPoint = points[points.length - 1] || points[0];

  return (
    <div className="chart-shell">
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Debt balance payoff curve">
        <defs>
          <linearGradient id="balance-area" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#67e8a5" stopOpacity="0.42" />
            <stop offset="100%" stopColor="#67e8a5" stopOpacity="0.03" />
          </linearGradient>
        </defs>
        <path className="chart-grid-line" d={`M ${padding} ${padding} H ${width - padding}`} />
        <path className="chart-grid-line" d={`M ${padding} ${height / 2} H ${width - padding}`} />
        <path className="chart-grid-line" d={`M ${padding} ${height - padding} H ${width - padding}`} />
        <path className="chart-area" d={areaPath} />
        <path className="chart-line" d={linePath} />
        {midPoint && <circle className="chart-dot muted-dot" cx={midPoint.x} cy={midPoint.y} r="4" />}
        {lastPoint && <circle className="chart-dot" cx={lastPoint.x} cy={lastPoint.y} r="5" />}
        <text x={padding} y={height - 8} className="chart-label">
          {formatMonth(history[0]?.date)}
        </text>
        <text x={width - padding} y={height - 8} textAnchor="end" className="chart-label">
          {formatMonth(lastPoint?.date)}
        </text>
        <text x={padding} y={20} className="chart-label">
          {formatMoney(maxBalance)}
        </text>
      </svg>
    </div>
  );
}

function StrategyComparison({ comparisons, selectedStrategy }) {
  const maxInterest = Math.max(...comparisons.map((comparison) => comparison.totalInterest), 1);

  return (
    <div className="comparison-list">
      {comparisons.map((comparison) => {
        const width = `${Math.max(4, (comparison.totalInterest / maxInterest) * 100)}%`;
        const isSelected = comparison.strategy === selectedStrategy;

        return (
          <article className={isSelected ? "comparison-row selected" : "comparison-row"} key={comparison.strategy}>
            <div className="comparison-copy">
              <strong>{getStrategyLabel(comparison.strategy)}</strong>
              <span>{comparison.isComplete ? formatMonths(comparison.payoffMonths) : "Open balance"}</span>
            </div>
            <div className="bar-track" aria-hidden="true">
              <div className="bar-fill" style={{ width }} />
            </div>
            <b>{comparison.isComplete ? formatMoney(comparison.totalInterest) : formatMoney(comparison.finalBalance)}</b>
          </article>
        );
      })}
    </div>
  );
}

function DebtComposition({ debts }) {
  const totalBalance = debts.reduce((total, debt) => total + debt.balance, 0) || 1;
  const sortedDebts = [...debts].sort((a, b) => b.balance - a.balance);

  return (
    <div className="composition-list">
      {sortedDebts.map((debt) => {
        const share = debt.balance / totalBalance;
        return (
          <article className="composition-row" key={debt.id}>
            <div>
              <strong>{debt.name}</strong>
              <span>{formatPercent(debt.apr)} APR</span>
            </div>
            <div className="bar-track" aria-hidden="true">
              <div className="bar-fill warm" style={{ width: `${Math.max(2, share * 100)}%` }} />
            </div>
            <b>{moneyFormatter.format(debt.balance)}</b>
          </article>
        );
      })}
    </div>
  );
}

function ScenarioCards({ scenarios, baseline }) {
  return (
    <div className="scenario-grid">
      {scenarios.map((scenario) => {
        const monthsSaved =
          baseline?.isComplete && scenario.result.isComplete
            ? baseline.payoffMonths - scenario.result.payoffMonths
            : 0;
        const interestSaved =
          baseline?.isComplete && scenario.result.isComplete
            ? baseline.totalInterest - scenario.result.totalInterest
            : 0;

        return (
          <article className={scenario.id === "baseline" ? "scenario-card baseline" : "scenario-card"} key={scenario.id}>
            <p>{scenario.label}</p>
            <strong>{formatMonth(scenario.result.payoffDate)}</strong>
            <span>{scenario.result.isComplete ? formatMoney(scenario.result.totalInterest) : "Open balance"}</span>
            {scenario.id !== "baseline" && (
              <small>
                {monthsSaved > 0 ? `${formatMonths(monthsSaved)} faster` : "No time gain"} ·{" "}
                {interestSaved > 0 ? `${formatMoney(interestSaved)} saved` : "No interest gain"}
              </small>
            )}
          </article>
        );
      })}
    </div>
  );
}

function InsightList({ insights }) {
  if (!insights.length) {
    return <p className="empty-state">The current model is stable.</p>;
  }

  return (
    <div className="insight-list">
      {insights.map((insight) => (
        <article className={`insight ${insight.tone}`} key={`${insight.title}-${insight.body}`}>
          <strong>{insight.title}</strong>
          <p>{insight.body}</p>
        </article>
      ))}
    </div>
  );
}

function PayoffTimeline({ result }) {
  const payoffRows = result.payoffByDebt;

  if (!payoffRows.length) {
    return <p className="empty-state">No payoff milestones within the model horizon.</p>;
  }

  return (
    <div className="timeline">
      {payoffRows.map((payoff, index) => (
        <article className="timeline-row" key={payoff.id}>
          <span>{index + 1}</span>
          <div>
            <strong>{payoff.name}</strong>
            <p>{formatMonth(payoff.date)}</p>
          </div>
          <b>{formatMoney(payoff.interestPaid)}</b>
        </article>
      ))}
    </div>
  );
}

function SchedulePreview({ history }) {
  const rows = history.slice(1, 13);
  const finalRow = history[history.length - 1];
  const displayRows = finalRow && finalRow.monthIndex > 12 ? [...rows, finalRow] : rows;

  return (
    <div className="schedule-table">
      <div className="schedule-row schedule-header">
        <span>Month</span>
        <span>Paid</span>
        <span>Interest</span>
        <span>Balance</span>
      </div>
      {displayRows.map((row) => (
        <div className="schedule-row" key={`${row.monthIndex}-${row.date}`}>
          <span>{row.monthIndex}</span>
          <strong>{formatMoneyExact(row.payment)}</strong>
          <span>{formatMoneyExact(row.interest)}</span>
          <span>{formatMoneyExact(row.totalBalance)}</span>
        </div>
      ))}
    </div>
  );
}
