"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  BarChart3,
  Calendar,
  CheckCircle2,
  CircleDollarSign,
  Flame,
  GitCompare,
  LineChart,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Target,
  Trash2,
  TrendingDown,
  Wallet,
  Zap,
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

const currencyCompact = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  notation: "compact",
  maximumFractionDigits: 1,
});

const monthFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

const debtColors = ["#60f2ad", "#7dd3fc", "#f7c66c", "#fb8a7a", "#b8a4ff", "#86efac", "#f0abfc", "#fdba74"];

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
  const [activeScenario, setActiveScenario] = useState("baseline");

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
  const selectedScenario = scenarios.find((scenario) => scenario.id === activeScenario) || scenarios[0];
  const nextPayoff = result.payoffByDebt[0];
  const budgetPressure =
    result.firstMonthMinimumTotal > 0 ? Math.min(1.25, plan.monthlyBudget / result.firstMonthMinimumTotal) : 1;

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
    setActiveScenario("baseline");
  }

  return (
    <main className="app-shell">
      <header className="app-header">
        <div className="brand-block">
          <p className="eyebrow">Debt payoff planner</p>
          <h1>Debt Reduction Studio</h1>
          <p className="header-meta">
            {normalizedDebts.length} debts · {formatMoney(result.startingBalance)} starting balance ·{" "}
            {getStrategyLabel(plan.strategy)}
          </p>
        </div>

        <div className="header-actions">
          <div className="status-chip">
            <Sparkles size={16} />
            <span>{bestStrategy ? `${getStrategyLabel(bestStrategy.strategy)} leads` : "Plan ready"}</span>
          </div>
          <button className="icon-button" type="button" onClick={resetModel} title="Reset workbook defaults" aria-label="Reset workbook defaults">
            <RotateCcw size={18} />
          </button>
        </div>
      </header>

      <section className="command-panel">
        <div className="command-fields">
          <label className="field-shell">
            <span>Balance date</span>
            <input
              type="date"
              value={plan.startDate}
              onChange={(event) => updatePlanField("startDate", event.target.value)}
            />
          </label>
          <label className="field-shell">
            <span>Monthly payment</span>
            <input
              type="number"
              min="0"
              step="50"
              value={fieldNumber(plan.monthlyBudget)}
              onChange={(event) => updatePlanField("monthlyBudget", toNumber(event.target.value))}
            />
          </label>
          <div className="budget-meter" aria-label="Budget pressure">
            <div>
              <span>Minimums</span>
              <strong>{formatMoney(result.firstMonthMinimumTotal)}</strong>
            </div>
            <div className="meter-track">
              <div className={budgetPressure < 1 ? "meter-fill warning" : "meter-fill"} style={{ width: `${Math.min(100, budgetPressure * 100)}%` }} />
            </div>
          </div>
        </div>

        <div className="strategy-strip" aria-label="Payoff strategy">
          {STRATEGIES.map((strategy) => (
            <button
              key={strategy.id}
              type="button"
              className={strategy.id === plan.strategy ? "strategy-card active" : "strategy-card"}
              aria-pressed={strategy.id === plan.strategy}
              onClick={() => updatePlanField("strategy", strategy.id)}
              title={strategy.description}
            >
              <span>{strategy.label}</span>
              <small>{strategy.shortLabel}</small>
            </button>
          ))}
        </div>
      </section>

      <section className="metric-grid">
        <Metric icon={<Wallet size={20} />} label="Total debt" value={formatMoney(result.startingBalance)} detail={`${normalizedDebts.length} active debts`} />
        <Metric
          icon={<Calendar size={20} />}
          label="Debt-free date"
          value={formatMonth(result.payoffDate)}
          detail={result.isComplete ? formatMonths(result.payoffMonths) : "Beyond 600 months"}
        />
        <Metric icon={<TrendingDown size={20} />} label="Interest" value={formatMoney(result.totalInterest)} detail={`${formatMoney(result.totalPaid)} total paid`} />
        <Metric
          icon={<Target size={20} />}
          label="Best strategy"
          value={bestStrategy ? getStrategyLabel(bestStrategy.strategy) : "Not found"}
          detail={bestStrategy ? `${formatMoney(bestStrategy.totalInterest)} interest` : "Increase payment"}
        />
      </section>

      <section className="hero-grid">
        <section className="panel payoff-panel">
          <PanelHeader eyebrow="Selected plan" title={`${getStrategyLabel(plan.strategy)} payoff`} icon={<LineChart size={20} />} />
          <PayoffCurve result={result} />
          <div className="payoff-stats">
            <MiniStat label="Monthly target" value={formatMoney(plan.monthlyBudget)} />
            <MiniStat label="Estimated interest" value={formatMoney(result.totalInterest)} />
            <MiniStat label="Last payoff" value={formatMonth(result.payoffDate)} />
          </div>
        </section>

        <aside className="panel focus-panel">
          <PanelHeader eyebrow="Signals" title="Plan intelligence" icon={<Zap size={20} />} />
          {nextPayoff && (
            <div className="next-card">
              <span>Next milestone</span>
              <strong>{nextPayoff.name}</strong>
              <p>{formatMonth(nextPayoff.date)} · {formatMoney(nextPayoff.interestPaid)} interest</p>
            </div>
          )}
          <InsightList insights={insights} />
        </aside>
      </section>

      <section className="panel inventory-panel">
        <div className="inventory-heading">
          <PanelHeader eyebrow="Inputs" title="Debt inventory" icon={<SlidersHorizontal size={20} />} />
          <button className="primary-button" type="button" onClick={addDebt}>
            <Plus size={17} />
            <span>Add debt</span>
          </button>
        </div>
        <div className="debt-card-grid">
          {debts.map((debt) => (
            <DebtCard key={debt.id} debt={debt} totalDebt={result.startingBalance} debtCount={debts.length} updateDebt={updateDebt} removeDebt={removeDebt} />
          ))}
        </div>
      </section>

      <section className="analysis-grid">
        <section className="panel scenario-panel">
          <PanelHeader eyebrow="Scenarios" title="What changes the finish line" icon={<Flame size={20} />} />
          <ScenarioExplorer
            scenarios={scenarios}
            baseline={baselineScenario}
            activeScenario={activeScenario}
            setActiveScenario={setActiveScenario}
          />
          {selectedScenario && (
            <div className="scenario-summary">
              <span>{selectedScenario.label}</span>
              <strong>{formatMonth(selectedScenario.result.payoffDate)}</strong>
              <p>{selectedScenario.result.isComplete ? `${formatMoney(selectedScenario.result.totalInterest)} interest` : "Open balance"}</p>
            </div>
          )}
        </section>

        <section className="panel strategy-panel">
          <PanelHeader eyebrow="Strategies" title="Interest leaderboard" icon={<GitCompare size={20} />} />
          <StrategyComparison comparisons={comparisons} selectedStrategy={plan.strategy} />
        </section>
      </section>

      <section className="detail-grid">
        <section className="panel">
          <PanelHeader eyebrow="Exposure" title="Debt mix" icon={<CircleDollarSign size={20} />} />
          <DebtComposition debts={normalizedDebts} />
        </section>

        <section className="panel">
          <PanelHeader eyebrow="Cash flow" title="Principal vs interest" icon={<BarChart3 size={20} />} />
          <MonthlyFlowChart history={result.history} />
        </section>

        <section className="panel">
          <PanelHeader eyebrow="Milestones" title="Payoff order" icon={<CheckCircle2 size={20} />} />
          <PayoffTimeline result={result} />
        </section>
      </section>
    </main>
  );
}

function PanelHeader({ eyebrow, title, icon }) {
  return (
    <div className="panel-heading">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h2>{title}</h2>
      </div>
      <div className="heading-icon">{icon}</div>
    </div>
  );
}

function Metric({ icon, label, value, detail }) {
  return (
    <article className="metric-card">
      <div className="metric-icon">{icon}</div>
      <div>
        <p>{label}</p>
        <strong>{value}</strong>
        <span>{detail}</span>
      </div>
    </article>
  );
}

function MiniStat({ label, value }) {
  return (
    <div className="mini-stat">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function DebtCard({ debt, totalDebt, debtCount, updateDebt, removeDebt }) {
  const share = totalDebt > 0 ? debt.balance / totalDebt : 0;

  return (
    <article className="debt-card">
      <div className="debt-card-top">
        <input
          className="debt-name-input"
          aria-label={`${debt.name} name`}
          value={debt.name}
          onChange={(event) => updateDebt(debt.id, { name: event.target.value })}
        />
        <button
          className="icon-button ghost"
          type="button"
          onClick={() => removeDebt(debt.id)}
          title="Remove debt"
          aria-label={`Remove ${debt.name}`}
          disabled={debtCount === 1}
        >
          <Trash2 size={16} />
        </button>
      </div>

      <div className="debt-share">
        <div style={{ width: `${Math.max(3, share * 100)}%` }} />
      </div>

      <div className="debt-input-grid">
        <label className="field-shell compact">
          <span>Balance</span>
          <input
            aria-label={`${debt.name} balance`}
            type="number"
            min="0"
            step="100"
            value={fieldNumber(debt.balance)}
            onChange={(event) => updateDebt(debt.id, { balance: toNumber(event.target.value) })}
          />
        </label>
        <label className="field-shell compact">
          <span>APR</span>
          <input
            aria-label={`${debt.name} annual percentage rate`}
            type="number"
            min="0"
            step="0.1"
            value={fieldNumber(debt.apr * 100, 2)}
            onChange={(event) => updateDebt(debt.id, { apr: toNumber(event.target.value) / 100 })}
          />
        </label>
        <label className="field-shell compact">
          <span>Minimum</span>
          <input
            aria-label={`${debt.name} minimum payment`}
            type="number"
            min="0"
            step="25"
            value={fieldNumber(debt.minimumPayment)}
            onChange={(event) => updateDebt(debt.id, { minimumPayment: toNumber(event.target.value) })}
          />
        </label>
        <label className="field-shell compact">
          <span>Rank</span>
          <input
            aria-label={`${debt.name} custom rank`}
            type="number"
            min="1"
            step="1"
            value={fieldNumber(debt.customRank)}
            onChange={(event) => updateDebt(debt.id, { customRank: toNumber(event.target.value) })}
          />
        </label>
      </div>

      <div className="debt-card-footer">
        <span>{formatPercent(debt.apr)} APR</span>
        <strong>{formatMoney(debt.balance)}</strong>
      </div>
    </article>
  );
}

function PayoffCurve({ result }) {
  const history = result.history;
  const width = 920;
  const height = 360;
  const padding = { top: 30, right: 34, bottom: 42, left: 56 };
  const usableWidth = width - padding.left - padding.right;
  const usableHeight = height - padding.top - padding.bottom;
  const maxBalance = Math.max(...history.map((point) => point.totalBalance), 1);
  const maxMonth = Math.max(history[history.length - 1]?.monthIndex || 1, 1);
  const points = history.map((point) => {
    const x = padding.left + (point.monthIndex / maxMonth) * usableWidth;
    const y = padding.top + usableHeight - (point.totalBalance / maxBalance) * usableHeight;
    return { ...point, x, y };
  });
  const linePath = points.map((point, index) => `${index === 0 ? "M" : "L"} ${point.x} ${point.y}`).join(" ");
  const areaPath = `${linePath} L ${points[points.length - 1]?.x || padding.left} ${height - padding.bottom} L ${padding.left} ${height - padding.bottom} Z`;
  const milestoneRows = result.payoffByDebt.slice(0, 6).map((payoff) => {
    const point = points.find((row) => row.monthIndex === payoff.monthIndex) || points[points.length - 1];
    return { ...payoff, point };
  });

  return (
    <div className="curve-wrap">
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Debt balance over time">
        <defs>
          <linearGradient id="curveArea" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#60f2ad" stopOpacity="0.38" />
            <stop offset="100%" stopColor="#60f2ad" stopOpacity="0.02" />
          </linearGradient>
          <linearGradient id="curveStroke" x1="0" x2="1" y1="0" y2="0">
            <stop offset="0%" stopColor="#60f2ad" />
            <stop offset="60%" stopColor="#7dd3fc" />
            <stop offset="100%" stopColor="#f7c66c" />
          </linearGradient>
        </defs>
        {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
          const y = padding.top + usableHeight * ratio;
          return <path key={ratio} className="chart-grid-line" d={`M ${padding.left} ${y} H ${width - padding.right}`} />;
        })}
        <path className="curve-area" d={areaPath} />
        <path className="curve-line" d={linePath} />
        {milestoneRows.map((milestone, index) => (
          <g key={milestone.id}>
            <path className="milestone-line" d={`M ${milestone.point.x} ${padding.top} V ${height - padding.bottom}`} />
            <circle className="milestone-dot" cx={milestone.point.x} cy={milestone.point.y} r="6" />
            {index < 3 && (
              <text className="milestone-label" x={milestone.point.x + 8} y={Math.max(22, milestone.point.y - 10)}>
                {milestone.name}
              </text>
            )}
          </g>
        ))}
        <text x={padding.left} y={height - 12} className="axis-label">
          {formatMonth(history[0]?.date)}
        </text>
        <text x={width - padding.right} y={height - 12} textAnchor="end" className="axis-label">
          {formatMonth(result.payoffDate)}
        </text>
        <text x={padding.left} y={20} className="axis-label">
          {currencyCompact.format(maxBalance)}
        </text>
      </svg>
    </div>
  );
}

function ScenarioExplorer({ scenarios, baseline, activeScenario, setActiveScenario }) {
  const maxMonths = Math.max(...scenarios.map((scenario) => scenario.result.payoffMonths || 600), 1);

  return (
    <div className="scenario-list">
      {scenarios.map((scenario) => {
        const months = scenario.result.payoffMonths || maxMonths;
        const width = `${Math.max(5, (months / maxMonths) * 100)}%`;
        const monthsSaved =
          baseline?.isComplete && scenario.result.isComplete ? baseline.payoffMonths - scenario.result.payoffMonths : 0;
        const interestSaved =
          baseline?.isComplete && scenario.result.isComplete ? baseline.totalInterest - scenario.result.totalInterest : 0;

        return (
          <button
            className={scenario.id === activeScenario ? "scenario-row active" : "scenario-row"}
            key={scenario.id}
            type="button"
            aria-pressed={scenario.id === activeScenario}
            onClick={() => setActiveScenario(scenario.id)}
          >
            <span className="scenario-name">{scenario.label}</span>
            <span className="scenario-track">
              <i style={{ width }} />
            </span>
            <strong>{scenario.result.isComplete ? formatMonths(scenario.result.payoffMonths) : "Open"}</strong>
            <small>
              {scenario.id === "baseline"
                ? formatMoney(scenario.result.totalInterest)
                : `${monthsSaved > 0 ? formatMonths(monthsSaved) : "0 months"} · ${
                    interestSaved > 0 ? formatMoney(interestSaved) : "$0"
                  }`}
            </small>
          </button>
        );
      })}
    </div>
  );
}

function StrategyComparison({ comparisons, selectedStrategy }) {
  const completeComparisons = comparisons.filter((comparison) => comparison.isComplete);
  const minInterest = Math.min(...completeComparisons.map((comparison) => comparison.totalInterest), 0);
  const maxInterest = Math.max(...completeComparisons.map((comparison) => comparison.totalInterest), 1);
  const range = Math.max(1, maxInterest - minInterest);

  return (
    <div className="leaderboard">
      {comparisons.map((comparison, index) => {
        const isSelected = comparison.strategy === selectedStrategy;
        const width = comparison.isComplete
          ? `${Math.max(8, 100 - ((comparison.totalInterest - minInterest) / range) * 72)}%`
          : "8%";

        return (
          <article className={isSelected ? "leader-row selected" : "leader-row"} key={comparison.strategy}>
            <span className="rank-badge">{index + 1}</span>
            <div className="leader-copy">
              <strong>{getStrategyLabel(comparison.strategy)}</strong>
              <small>{comparison.isComplete ? formatMonth(comparison.payoffDate) : "Open balance"}</small>
            </div>
            <div className="leader-track" aria-hidden="true">
              <i style={{ width }} />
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
  let cursor = 0;
  const gradientStops = debts
    .map((debt, index) => {
      const start = cursor;
      const end = cursor + (debt.balance / totalBalance) * 100;
      cursor = end;
      const color = debtColors[index % debtColors.length];
      return `${color} ${start}% ${end}%`;
    })
    .join(", ");

  return (
    <div className="composition-layout">
      <div className="donut-shell" style={{ background: `conic-gradient(${gradientStops || "#29302b 0% 100%"})` }}>
        <div>
          <span>Total</span>
          <strong>{formatMoney(totalBalance)}</strong>
        </div>
      </div>
      <div className="composition-list">
        {[...debts].sort((a, b) => b.balance - a.balance).map((debt, index) => {
          const share = debt.balance / totalBalance;
          return (
            <article className="composition-row" key={debt.id}>
              <i style={{ background: debtColors[index % debtColors.length] }} />
              <div>
                <strong>{debt.name}</strong>
                <span>{formatPercent(share)} of balance · {formatPercent(debt.apr)} APR</span>
              </div>
              <b>{formatMoney(debt.balance)}</b>
            </article>
          );
        })}
      </div>
    </div>
  );
}

function MonthlyFlowChart({ history }) {
  const rows = history.slice(1, 13);
  const maxPayment = Math.max(...rows.map((row) => row.payment), 1);

  return (
    <div className="flow-chart">
      {rows.map((row) => {
        const principalWidth = Math.max(0, (row.principal / maxPayment) * 100);
        const interestWidth = Math.max(0, (row.interest / maxPayment) * 100);

        return (
          <div className="flow-row" key={`${row.monthIndex}-${row.date}`}>
            <span>{row.monthIndex}</span>
            <div className="flow-bar" title={`${formatMoneyExact(row.principal)} principal, ${formatMoneyExact(row.interest)} interest`}>
              <i className="principal" style={{ width: `${principalWidth}%` }} />
              <i className="interest" style={{ width: `${interestWidth}%` }} />
            </div>
            <b>{formatMoney(row.payment)}</b>
          </div>
        );
      })}
      <div className="flow-legend">
        <span><i className="principal" /> Principal</span>
        <span><i className="interest" /> Interest</span>
      </div>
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
          {insight.tone === "risk" || insight.tone === "warning" ? <AlertTriangle size={16} /> : <ArrowUpRight size={16} />}
          <div>
            <strong>{insight.title}</strong>
            <p>{insight.body}</p>
          </div>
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
