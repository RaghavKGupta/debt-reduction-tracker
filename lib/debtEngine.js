export const DEFAULT_DEBTS = [
  {
    id: "cap-1-card",
    name: "Cap 1 Card",
    balance: 15444,
    apr: 0.04,
    minimumPayment: 1500,
    customRank: 1,
  },
  {
    id: "patelco",
    name: "Patelco",
    balance: 10548,
    apr: 0.09,
    minimumPayment: 575,
    customRank: 4,
  },
  {
    id: "car",
    name: "Car",
    balance: 8800,
    apr: 0.07,
    minimumPayment: 300,
    customRank: 5,
  },
  {
    id: "pnb",
    name: "PNB",
    balance: 61000,
    apr: 0.105,
    minimumPayment: 750,
    customRank: 6,
  },
  {
    id: "chase-new-card",
    name: "Chase New Card",
    balance: 4900,
    apr: 0.03,
    minimumPayment: 100,
    customRank: 3,
  },
  {
    id: "amex-loan",
    name: "Amex Loan",
    balance: 4917,
    apr: 0.05,
    minimumPayment: 500,
    customRank: 2,
  },
];

export const DEFAULT_PLAN = {
  startDate: "2026-06-01",
  monthlyBudget: 5000,
  strategy: "custom-lowest-first",
};

export const STAIR_STEPS = [
  0, 2500, 5000, 7500, 10000, 20000, 40000, 70000, 100000, Number.POSITIVE_INFINITY,
];

export const STRATEGIES = [
  {
    id: "snowball",
    label: "Snowball",
    shortLabel: "Lowest balance",
    description: "Pays the lowest balances first for faster visible wins.",
  },
  {
    id: "avalanche",
    label: "Avalanche",
    shortLabel: "Highest APR",
    description: "Targets the highest rates first to usually minimize interest.",
  },
  {
    id: "stair-stepper",
    label: "Stair-Stepper",
    shortLabel: "Balance bands",
    description: "Groups debts by balance, then attacks the highest APR in each band.",
  },
  {
    id: "entered-order",
    label: "Order Entered",
    shortLabel: "Table order",
    description: "Uses the exact order shown in the debt table.",
  },
  {
    id: "no-snowball",
    label: "No Snowball",
    shortLabel: "Minimums only",
    description: "Pays scheduled payments only and ignores the monthly payoff budget.",
  },
  {
    id: "custom-highest-first",
    label: "Custom - Highest First",
    shortLabel: "High custom rank",
    description: "Pays the highest custom priority value first.",
  },
  {
    id: "custom-lowest-first",
    label: "Custom - Lowest First",
    shortLabel: "Low custom rank",
    description: "Pays the lowest custom priority value first.",
  },
];

const MONTH_LIMIT = 600;
const CENT_EPSILON = 0.005;

export function roundCurrency(value) {
  return Math.round((Number(value || 0) + Number.EPSILON) * 100) / 100;
}

function clampNumber(value, fallback = 0) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export function normalizeDebt(debt, index = 0) {
  const balance = Math.max(0, clampNumber(debt.balance));
  const minimumPayment = Math.max(0, clampNumber(debt.minimumPayment));
  const apr = Math.max(0, clampNumber(debt.apr));

  return {
    id: debt.id || `debt-${index + 1}`,
    name: debt.name?.trim() || `Debt ${index + 1}`,
    balance: roundCurrency(balance),
    apr,
    minimumPayment: roundCurrency(minimumPayment),
    customRank: clampNumber(debt.customRank, index + 1),
    originalIndex: index,
  };
}

export function normalizeDebts(debts) {
  return debts.map(normalizeDebt).filter((debt) => debt.balance > 0);
}

function getStairStepIndex(balance) {
  return STAIR_STEPS.findIndex((step, index) => balance >= step && balance < STAIR_STEPS[index + 1]);
}

function tieByOriginalIndex(a, b) {
  return a.originalIndex - b.originalIndex;
}

export function getPayoffOrder(debts, strategy) {
  const normalized = normalizeDebts(debts);
  const comparators = {
    snowball: (a, b) =>
      a.balance - b.balance || b.apr - a.apr || tieByOriginalIndex(a, b),
    avalanche: (a, b) =>
      b.apr - a.apr || a.balance - b.balance || tieByOriginalIndex(a, b),
    "stair-stepper": (a, b) =>
      getStairStepIndex(a.balance) - getStairStepIndex(b.balance) ||
      b.apr - a.apr ||
      a.balance - b.balance ||
      tieByOriginalIndex(a, b),
    "entered-order": tieByOriginalIndex,
    "no-snowball": tieByOriginalIndex,
    "custom-highest-first": (a, b) =>
      b.customRank - a.customRank || b.apr - a.apr || tieByOriginalIndex(a, b),
    "custom-lowest-first": (a, b) =>
      a.customRank - b.customRank || b.apr - a.apr || tieByOriginalIndex(a, b),
  };

  return [...normalized].sort(comparators[strategy] || comparators.snowball);
}

function addMonths(dateString, months) {
  const [year, month, day] = dateString.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1 + months, day || 1));
  return date.toISOString().slice(0, 10);
}

function buildBalanceSnapshot(debts, balances) {
  return debts.map((debt) => ({
    id: debt.id,
    name: debt.name,
    balance: roundCurrency(balances.get(debt.id) || 0),
  }));
}

export function simulatePlan({
  debts,
  monthlyBudget,
  startDate = DEFAULT_PLAN.startDate,
  strategy = DEFAULT_PLAN.strategy,
  extraMonthly = 0,
  oneTimeExtra = 0,
  aprDelta = 0,
  maxMonths = MONTH_LIMIT,
}) {
  const normalized = normalizeDebts(debts);
  if (!normalized.length) {
    const emptyHistory = [
      {
        monthIndex: 0,
        date: startDate,
        payment: 0,
        principal: 0,
        interest: 0,
        snowball: 0,
        totalBalance: 0,
        balances: [],
      },
    ];

    return {
      strategy,
      order: [],
      history: emptyHistory,
      payoffDate: startDate,
      payoffMonths: 0,
      isComplete: true,
      stalled: false,
      totalInterest: 0,
      totalPaid: 0,
      maxMonthlyPayment: 0,
      minimumPaymentTotal: 0,
      firstMonthMinimumTotal: 0,
      interestOnlyTotal: 0,
      startingBalance: 0,
      finalBalance: 0,
      payoffByDebt: [],
      warnings: [],
    };
  }

  const budget = Math.max(0, clampNumber(monthlyBudget));
  const effectiveBudget = strategy === "no-snowball" ? 0 : budget + Math.max(0, clampNumber(extraMonthly));
  const order = getPayoffOrder(normalized, strategy);
  const orderIds = order.map((debt) => debt.id);
  const balances = new Map(normalized.map((debt) => [debt.id, debt.balance]));
  const payoffByDebt = new Map();
  const history = [
    {
      monthIndex: 0,
      date: startDate,
      payment: 0,
      principal: 0,
      interest: 0,
      snowball: 0,
      totalBalance: roundCurrency(normalized.reduce((total, debt) => total + debt.balance, 0)),
      balances: buildBalanceSnapshot(normalized, balances),
    },
  ];

  let totalInterest = 0;
  let totalPaid = 0;
  let firstMonthMinimumTotal = 0;
  let maxMonthlyPayment = 0;
  let stalled = false;

  for (let monthIndex = 1; monthIndex <= maxMonths; monthIndex += 1) {
    const interestByDebt = new Map();
    const basePayments = new Map();
    const extraPayments = new Map(normalized.map((debt) => [debt.id, 0]));
    let baseTotal = 0;
    let monthInterest = 0;

    normalized.forEach((debt) => {
      const balance = balances.get(debt.id) || 0;
      const adjustedApr = Math.max(0, debt.apr + aprDelta);
      const interest = balance > CENT_EPSILON ? roundCurrency((balance * adjustedApr) / 12) : 0;
      const basePayment =
        balance > CENT_EPSILON
          ? roundCurrency(Math.min(balance + interest, debt.minimumPayment))
          : 0;

      interestByDebt.set(debt.id, interest);
      basePayments.set(debt.id, basePayment);
      baseTotal = roundCurrency(baseTotal + basePayment);
      monthInterest = roundCurrency(monthInterest + interest);
    });

    if (monthIndex === 1) {
      firstMonthMinimumTotal = baseTotal;
    }

    let extraPool =
      strategy === "no-snowball" ? 0 : Math.max(0, roundCurrency(effectiveBudget - baseTotal));
    if (monthIndex === 1) {
      extraPool = roundCurrency(extraPool + Math.max(0, clampNumber(oneTimeExtra)));
    }

    orderIds.forEach((id) => {
      if (extraPool <= CENT_EPSILON) {
        return;
      }

      const balance = balances.get(id) || 0;
      if (balance <= CENT_EPSILON) {
        return;
      }

      const interest = interestByDebt.get(id) || 0;
      const basePayment = basePayments.get(id) || 0;
      const payoffCapacity = Math.max(0, roundCurrency(balance + interest - basePayment));
      const extraPayment = roundCurrency(Math.min(extraPool, payoffCapacity));

      extraPayments.set(id, extraPayment);
      extraPool = roundCurrency(extraPool - extraPayment);
    });

    let monthPayment = 0;
    let monthPrincipal = 0;
    let monthSnowball = 0;

    normalized.forEach((debt) => {
      const previousBalance = balances.get(debt.id) || 0;
      const interest = interestByDebt.get(debt.id) || 0;
      const payment = roundCurrency((basePayments.get(debt.id) || 0) + (extraPayments.get(debt.id) || 0));
      const nextBalance = roundCurrency(Math.max(0, previousBalance + interest - payment));
      const principal = roundCurrency(previousBalance - nextBalance);

      balances.set(debt.id, nextBalance);
      monthPayment = roundCurrency(monthPayment + payment);
      monthPrincipal = roundCurrency(monthPrincipal + principal);
      monthSnowball = roundCurrency(monthSnowball + (extraPayments.get(debt.id) || 0));

      if (previousBalance > CENT_EPSILON && nextBalance <= CENT_EPSILON && !payoffByDebt.has(debt.id)) {
        payoffByDebt.set(debt.id, {
          id: debt.id,
          name: debt.name,
          date: addMonths(startDate, monthIndex),
          monthIndex,
          interestPaid: 0,
          originalBalance: debt.balance,
        });
      }
    });

    totalInterest = roundCurrency(totalInterest + monthInterest);
    totalPaid = roundCurrency(totalPaid + monthPayment);
    maxMonthlyPayment = Math.max(maxMonthlyPayment, monthPayment);

    const totalBalance = roundCurrency(
      normalized.reduce((total, debt) => total + (balances.get(debt.id) || 0), 0),
    );

    history.push({
      monthIndex,
      date: addMonths(startDate, monthIndex),
      payment: monthPayment,
      principal: monthPrincipal,
      interest: monthInterest,
      snowball: monthSnowball,
      totalBalance,
      balances: buildBalanceSnapshot(normalized, balances),
      payments: normalized.map((debt) => ({
        id: debt.id,
        name: debt.name,
        payment: roundCurrency((basePayments.get(debt.id) || 0) + (extraPayments.get(debt.id) || 0)),
        interest: interestByDebt.get(debt.id) || 0,
        extra: extraPayments.get(debt.id) || 0,
      })),
    });

    if (totalBalance <= CENT_EPSILON) {
      break;
    }

    if (monthPayment <= monthInterest && monthIndex > 12) {
      stalled = true;
      break;
    }
  }

  normalized.forEach((debt) => {
    const payoff = payoffByDebt.get(debt.id);
    if (!payoff) {
      return;
    }

    payoff.interestPaid = roundCurrency(
      history.reduce((total, month) => {
        const row = month.payments?.find((payment) => payment.id === debt.id);
        return total + (row?.interest || 0);
      }, 0),
    );
  });

  const finalRow = history[history.length - 1];
  const isComplete = finalRow.totalBalance <= CENT_EPSILON;
  const payoffDate = isComplete ? finalRow.date : null;
  const minimumTotal = normalized.reduce((total, debt) => total + debt.minimumPayment, 0);
  const interestOnlyTotal = normalized.reduce((total, debt) => total + (debt.balance * debt.apr) / 12, 0);

  return {
    strategy,
    order,
    history,
    payoffDate,
    payoffMonths: isComplete ? finalRow.monthIndex : null,
    isComplete,
    stalled,
    totalInterest,
    totalPaid,
    maxMonthlyPayment: roundCurrency(maxMonthlyPayment),
    minimumPaymentTotal: roundCurrency(minimumTotal),
    firstMonthMinimumTotal: roundCurrency(firstMonthMinimumTotal),
    interestOnlyTotal: roundCurrency(interestOnlyTotal),
    startingBalance: roundCurrency(normalized.reduce((total, debt) => total + debt.balance, 0)),
    finalBalance: finalRow.totalBalance,
    payoffByDebt: order.map((debt) => payoffByDebt.get(debt.id)).filter(Boolean),
    warnings: buildWarnings(normalized, {
      monthlyBudget: budget,
      firstMonthMinimumTotal,
      effectiveBudget,
      interestOnlyTotal,
      isComplete,
      stalled,
    }),
  };
}

function buildWarnings(debts, context) {
  const warnings = [];
  const underInterest = debts.filter(
    (debt) => debt.minimumPayment <= roundCurrency((debt.balance * debt.apr) / 12),
  );

  if (context.monthlyBudget > 0 && context.monthlyBudget < context.firstMonthMinimumTotal) {
    warnings.push({
      level: "critical",
      title: "Budget is below scheduled minimums",
      body: "The calculator still assumes minimum payments are made, so the first month may exceed the target budget.",
    });
  }

  if (underInterest.length) {
    warnings.push({
      level: "critical",
      title: "Negative amortization risk",
      body: `${underInterest.map((debt) => debt.name).join(", ")} may not cover monthly interest with the scheduled payment.`,
    });
  }

  if (!context.isComplete || context.stalled) {
    warnings.push({
      level: "warning",
      title: "Plan exceeds the model horizon",
      body: "At least one debt was not fully paid within 600 months. Increase payment, lower rates, or revise minimums.",
    });
  }

  return warnings;
}

export function compareStrategies(input) {
  return STRATEGIES.map((strategy) => simulatePlan({ ...input, strategy: strategy.id })).sort((a, b) => {
    if (!a.isComplete && !b.isComplete) return a.finalBalance - b.finalBalance;
    if (!a.isComplete) return 1;
    if (!b.isComplete) return -1;
    return a.totalInterest - b.totalInterest || a.payoffMonths - b.payoffMonths;
  });
}

export function buildScenarioSet(input) {
  const baseline = simulatePlan(input);
  return [
    {
      id: "baseline",
      label: "Current plan",
      detail: "Same monthly payment and rates",
      result: baseline,
    },
    {
      id: "plus-250",
      label: "+$250 monthly",
      detail: "Redirect an extra $250 every month",
      result: simulatePlan({ ...input, extraMonthly: 250 }),
    },
    {
      id: "plus-500",
      label: "+$500 monthly",
      detail: "Redirect an extra $500 every month",
      result: simulatePlan({ ...input, extraMonthly: 500 }),
    },
    {
      id: "rate-drop",
      label: "1% APR drop",
      detail: "Simulates a refinance or rate negotiation",
      result: simulatePlan({ ...input, aprDelta: -0.01 }),
    },
    {
      id: "one-time-2000",
      label: "$2k windfall",
      detail: "Applies a one-time extra payment immediately",
      result: simulatePlan({ ...input, oneTimeExtra: 2000 }),
    },
  ];
}

export function buildInsights(plan, comparisons, scenarios) {
  const bestByInterest = comparisons.find((comparison) => comparison.isComplete);
  const selected = comparisons.find((comparison) => comparison.strategy === plan.strategy);
  const worstComplete = [...comparisons].reverse().find((comparison) => comparison.isComplete);
  const fasterScenario = scenarios
    .filter((scenario) => scenario.id !== "baseline" && scenario.result.isComplete)
    .sort((a, b) => a.result.payoffMonths - b.result.payoffMonths)[0];
  const biggestInterestWin = scenarios
    .filter((scenario) => scenario.id !== "baseline" && scenario.result.isComplete)
    .sort(
      (a, b) =>
        baselineInterestDelta(b.result, scenarios[0].result) -
        baselineInterestDelta(a.result, scenarios[0].result),
    )[0];

  const insights = [];

  if (selected && bestByInterest && selected.strategy !== bestByInterest.strategy) {
    insights.push({
      tone: "savings",
      title: `${getStrategyLabel(bestByInterest.strategy)} saves the most interest`,
      body: `It trims ${formatMoney(selected.totalInterest - bestByInterest.totalInterest)} of interest versus the selected strategy.`,
    });
  } else if (selected && bestByInterest) {
    insights.push({
      tone: "savings",
      title: "Selected strategy is interest-efficient",
      body: `${getStrategyLabel(selected.strategy)} is currently the lowest-interest option among the modeled strategies.`,
    });
  }

  if (worstComplete && bestByInterest && worstComplete.strategy !== bestByInterest.strategy) {
    insights.push({
      tone: "contrast",
      title: "Strategy choice matters",
      body: `The gap between best and worst complete strategies is ${formatMoney(
        worstComplete.totalInterest - bestByInterest.totalInterest,
      )} of interest.`,
    });
  }

  if (fasterScenario && scenarios[0].result.isComplete) {
    const monthsSaved = scenarios[0].result.payoffMonths - fasterScenario.result.payoffMonths;
    if (monthsSaved > 0) {
      insights.push({
        tone: "time",
        title: `${fasterScenario.label} is the fastest scenario`,
        body: `It pulls the debt-free date forward by ${formatMonths(monthsSaved)}.`,
      });
    }
  }

  if (biggestInterestWin && scenarios[0].result.isComplete) {
    const savings = baselineInterestDelta(biggestInterestWin.result, scenarios[0].result);
    if (savings > 0) {
      insights.push({
        tone: "savings",
        title: `${biggestInterestWin.label} saves the most interest`,
        body: `This scenario saves ${formatMoney(savings)} compared with the current plan.`,
      });
    }
  }

  selected?.warnings.forEach((warning) => {
    insights.push({
      tone: warning.level === "critical" ? "risk" : "warning",
      title: warning.title,
      body: warning.body,
    });
  });

  return insights.slice(0, 5);
}

function baselineInterestDelta(result, baseline) {
  return baseline.totalInterest - result.totalInterest;
}

export function getStrategyLabel(strategyId) {
  return STRATEGIES.find((strategy) => strategy.id === strategyId)?.label || "Strategy";
}

export function formatMoney(value) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(value || 0);
}

export function formatMoneyExact(value) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value || 0);
}

export function formatPercent(value) {
  return new Intl.NumberFormat("en-US", {
    style: "percent",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value || 0);
}

export function formatMonths(months) {
  if (!Number.isFinite(months) || months <= 0) {
    return "0 months";
  }

  const years = Math.floor(months / 12);
  const remainingMonths = months % 12;

  if (!years) {
    return `${remainingMonths} month${remainingMonths === 1 ? "" : "s"}`;
  }

  if (!remainingMonths) {
    return `${years} year${years === 1 ? "" : "s"}`;
  }

  return `${years} year${years === 1 ? "" : "s"}, ${remainingMonths} month${
    remainingMonths === 1 ? "" : "s"
  }`;
}
