import { CFG } from '@/config';

const round = (n) => Math.round(n);
const round1 = (n) => Math.round(n * 10) / 10;

function simulateTier(tier, traffic) {
  const effCap = tier.cap * CFG.util;
  const needed = traffic.map((rps) =>
    Math.max(CFG.min, rps <= 0 ? CFG.min : Math.ceil(rps / effCap))
  );

  const peakInstances = Math.max(...needed);
  const sumAutoInstances = needed.reduce((s, n) => s + n, 0);

  const autoCompute = sumAutoInstances * tier.price * CFG.days;
  const fixedCompute = peakInstances * tier.price * CFG.hours;
  const reservedFixedCompute = fixedCompute * (1 - CFG.reservedOff);

  // Optimal mixed plan: choose baseline reserved count b in [0..peakInstances]
  let bestMixed = {
    reserved: 0,
    compute: autoCompute,
    burstInstanceHoursPerDay: sumAutoInstances,
  };
  for (let b = 0; b <= peakInstances; b++) {
    const burstPerDay = needed.reduce((s, n) => s + Math.max(0, n - b), 0);
    const cost =
      b * tier.price * CFG.hours * (1 - CFG.reservedOff) +
      burstPerDay * tier.price * CFG.days;
    if (cost < bestMixed.compute) {
      bestMixed = {
        reserved: b,
        compute: cost,
        burstInstanceHoursPerDay: burstPerDay,
      };
    }
  }

  return {
    name: tier.name || 'PaaS',
    price: tier.price,
    cap: tier.cap,
    effCap,
    needed,
    peakInstances,
    avgInstances: round1(sumAutoInstances / 24),
    autoCompute: round(autoCompute),
    fixedCompute: round(fixedCompute),
    reservedFixedCompute: round(reservedFixedCompute),
    mixed: {
      reserved: bestMixed.reserved,
      maxBurst: Math.max(0, peakInstances - bestMixed.reserved),
      burstInstanceHoursPerDay: bestMixed.burstInstanceHoursPerDay,
      compute: round(bestMixed.compute),
    },
  };
}

function buildElasticity(tierSim, traffic) {
  const delay = CFG.scaleDelay;
  const effCap = tierSim.effCap;
  const needed = tierSim.needed;
  const fixedCapRps = tierSim.peakInstances * effCap;

  const hours = traffic.map((needRps, h) => {
    // Cyclic 24h steady state: scaling up lags by `delay` hours; scaling down is immediate
    let delayedCap = needed[h];
    for (let d = 1; d <= delay; d++) {
      const prev = needed[(h - d + 24) % 24];
      if (prev < delayedCap) delayedCap = prev;
    }
    const activeInstances = Math.max(CFG.min, delayedCap);
    const capacityRps = round1(activeInstances * effCap);
    const servedRps = round1(Math.min(needRps, capacityRps));
    const unservedRps = round1(Math.max(0, needRps - capacityRps));

    return {
      hour: h,
      need: needRps,
      neededInstances: needed[h],
      activeInstances,
      capacity: capacityRps,
      served: servedRps,
      unserved: unservedRps,
      fixed: round1(fixedCapRps),
    };
  });

  const totalDemand = traffic.reduce((s, v) => s + v, 0);
  const totalServed = hours.reduce((s, x) => s + x.served, 0);
  const totalUnserved = hours.reduce((s, x) => s + x.unserved, 0);
  const totalCapacityAuto = hours.reduce((s, x) => s + x.capacity, 0);
  const totalCapacityFixed = fixedCapRps * 24;
  const shortfallHours = hours.filter((x) => x.unserved > 0).length;

  return {
    tier: tierSim.name,
    scaleDelayHours: delay,
    effCapPerInstance: effCap,
    fixedInstances: tierSim.peakInstances,
    fixedCapacityRps: round1(fixedCapRps),
    shortfallHours,
    totalDemand: round1(totalDemand),
    totalServed: round1(totalServed),
    totalUnserved: round1(totalUnserved),
    elasticityPct: totalDemand > 0 ? round1((totalServed / totalDemand) * 100) : 100,
    avgUtilAutoPct: totalCapacityAuto > 0 ? round1((totalServed / totalCapacityAuto) * 100) : 0,
    avgUtilFixedPct: totalCapacityFixed > 0 ? round1((totalDemand / totalCapacityFixed) * 100) : 0,
    wasteReductionPct:
      totalCapacityFixed - totalDemand > 0
        ? round1(
            Math.max(
              0,
              (1 -
                (totalCapacityAuto - totalServed) /
                  (totalCapacityFixed - totalDemand)) *
                100
            )
          )
        : 0,
    hours,
  };
}

export function estimate(input) {
  const { users, storage, transfer, osControl, onCampus, shared, traffic } = input;

  const storageCost = round(storage * CFG.storage);
  const transferCost = round(transfer * CFG.transfer);
  const dataCost = storageCost + transferCost;

  const peakRps = Math.max(...traffic);
  const avgRps = round1(traffic.reduce((s, v) => s + v, 0) / 24);
  const peakToAvg = avgRps > 0 ? round1(peakRps / avgRps) : 1;

  // Evaluate IaaS VM tiers; pick lowest autoscale cost (tie-break: smaller tier)
  const vmSims = CFG.vm.map((t) => simulateTier(t, traffic));
  const bestVm = vmSims.reduce((best, cur) =>
    cur.autoCompute < best.autoCompute ? cur : best
  );

  // Evaluate PaaS managed runtime
  const paasSim = simulateTier({ name: 'PaaS', ...CFG.paas }, traffic);

  // SaaS (all-inclusive per-user monthly fee)
  const saasTotal = round(users * CFG.saasUser);

  // On-premise hardware (amortized capex + monthly upkeep + data)
  const onpremAmortized = round(CFG.onprem.cost / CFG.onprem.months);
  const onpremOngoing = round(CFG.onprem.upkeep + dataCost);
  const onpremTotal = round(onpremAmortized + CFG.onprem.upkeep + dataCost);
  const onpremEffCap = round1(CFG.onprem.cap * CFG.util);
  const onpremFitsPeak = peakRps <= CFG.onprem.cap;
  const onpremFitsTarget = peakRps <= onpremEffCap;

  const costs = [
    {
      key: 'iaas-mixed',
      model: 'IaaS',
      plan: `Mixed (${bestVm.name}: ${bestVm.mixed.reserved} reserved + burst)`,
      compute: bestVm.mixed.compute,
      data: dataCost,
      total: bestVm.mixed.compute + dataCost,
      note: `Optimal ${Math.round(CFG.reservedOff * 100)}% reserved discount on base capacity`,
    },
    {
      key: 'iaas-auto',
      model: 'IaaS',
      plan: `On-demand autoscale (${bestVm.name})`,
      compute: bestVm.autoCompute,
      data: dataCost,
      total: bestVm.autoCompute + dataCost,
      note: `Scales up to ${bestVm.peakInstances} × ${bestVm.name} VMs`,
    },
    {
      key: 'iaas-reserved',
      model: 'IaaS',
      plan: `Reserved fixed (${bestVm.name})`,
      compute: bestVm.reservedFixedCompute,
      data: dataCost,
      total: bestVm.reservedFixedCompute + dataCost,
      note: `${bestVm.peakInstances} reserved VMs 24×7`,
    },
    {
      key: 'iaas-fixed',
      model: 'IaaS',
      plan: `On-demand fixed (${bestVm.name})`,
      compute: bestVm.fixedCompute,
      data: dataCost,
      total: bestVm.fixedCompute + dataCost,
      note: `Sized permanently for peak (${bestVm.peakInstances} VMs)`,
    },
    {
      key: 'paas-mixed',
      model: 'PaaS',
      plan: `Mixed (${paasSim.mixed.reserved} reserved + burst)`,
      compute: paasSim.mixed.compute,
      data: dataCost,
      total: paasSim.mixed.compute + dataCost,
      note: 'Managed runtime, zero OS patching',
    },
    {
      key: 'paas-auto',
      model: 'PaaS',
      plan: 'On-demand autoscale',
      compute: paasSim.autoCompute,
      data: dataCost,
      total: paasSim.autoCompute + dataCost,
      note: `Up to ${paasSim.peakInstances} managed instances`,
    },
    {
      key: 'paas-fixed',
      model: 'PaaS',
      plan: 'On-demand fixed',
      compute: paasSim.fixedCompute,
      data: dataCost,
      total: paasSim.fixedCompute + dataCost,
      note: `${paasSim.peakInstances} managed instances 24×7`,
    },
    {
      key: 'saas',
      model: 'SaaS',
      plan: `Per-user (${users} users × ${CFG.currency}${CFG.saasUser})`,
      compute: saasTotal,
      data: 0,
      total: saasTotal,
      note: 'All-inclusive; no servers, storage, or transfer billing',
    },
    {
      key: 'onprem',
      model: 'On-Premise',
      plan: `Hardware (${CFG.onprem.months}-mo amortized + upkeep)`,
      compute: onpremAmortized + CFG.onprem.upkeep,
      data: dataCost,
      total: onpremTotal,
      note: onpremFitsPeak
        ? `Cap ${CFG.onprem.cap} RPS (${onpremEffCap} RPS at 70% target)`
        : `Exceeds single-server cap (${CFG.onprem.cap} RPS)`,
    },
  ];

  // Eligible service models
  const eligibleModels = osControl
    ? ['IaaS']
    : onCampus
      ? ['IaaS', 'PaaS']
      : ['IaaS', 'PaaS', 'SaaS'];

  const bestByModel = {};
  for (const c of costs) {
    if (!bestByModel[c.model] || c.total < bestByModel[c.model].total) {
      bestByModel[c.model] = c;
    }
  }

  const bestEligibleOption = eligibleModels
    .map((m) => bestByModel[m])
    .reduce((best, cur) => (cur.total < best.total ? cur : best));

  const cheapestOverall = costs.reduce((best, cur) =>
    cur.total < best.total ? cur : best
  );

  // Deployment model (NIST taxonomy)
  let deploymentModel = 'Public Cloud';
  const reasons = [];

  if (onCampus && shared) {
    deploymentModel = onpremFitsPeak ? 'Community Cloud' : 'Hybrid Cloud';
    reasons.push(
      'Data must stay on campus and infrastructure is shared with other institutions.'
    );
  } else if (onCampus && !shared) {
    deploymentModel = onpremFitsPeak ? 'Private Cloud' : 'Hybrid Cloud';
    reasons.push('Data sovereignty requires keeping primary workloads on campus.');
  } else if (!onCampus && shared) {
    deploymentModel = 'Community Cloud';
    reasons.push('Shared multi-institution workloads fit a Community Cloud deployment.');
  } else {
    deploymentModel = 'Public Cloud';
    reasons.push('No on-campus residency or multi-institution sharing constraints apply.');
  }

  if (onCampus && !onpremFitsPeak) {
    reasons.push(
      `Peak traffic (${peakRps} RPS) exceeds on-premise capacity (${CFG.onprem.cap} RPS), so cloud bursting (Hybrid) is recommended.`
    );
  } else if (onCampus && !onpremFitsTarget) {
    reasons.push(
      `Peak traffic (${peakRps} RPS) exceeds the 70% utilization target (${onpremEffCap} RPS) on a single on-premise unit.`
    );
  }

  if (osControl) {
    reasons.push('OS-level control requires IaaS; PaaS and SaaS do not expose the operating system.');
  } else if (bestEligibleOption.model === 'SaaS') {
    reasons.push(
      `SaaS is the lowest-cost eligible model at ${CFG.currency}${bestEligibleOption.total.toLocaleString('en-IN')}/mo with zero operations overhead.`
    );
  } else if (bestEligibleOption.model === 'PaaS') {
    reasons.push(
      `PaaS beats IaaS/SaaS on cost (${CFG.currency}${bestEligibleOption.total.toLocaleString('en-IN')}/mo) while removing OS patching and runtime ops.`
    );
  } else {
    reasons.push(
      `IaaS (${bestEligibleOption.plan}) is the lowest-cost eligible model at ${CFG.currency}${bestEligibleOption.total.toLocaleString('en-IN')}/mo.`
    );
  }

  if (peakToAvg >= 2.5) {
    reasons.push(
      `Traffic is spiky (peak-to-average ratio ${peakToAvg}×), favoring autoscaling or a mixed reserved+burst plan over fixed capacity.`
    );
  }

  // Elasticity simulation on recommended cloud tier (PaaS if PaaS chosen, else best VM)
  const simTier = bestEligibleOption.model === 'PaaS' ? paasSim : bestVm;
  const elasticity = buildElasticity(simTier, traffic);

  // Mixed plan details for best VM tier (and PaaS reference)
  const mixedPlan = {
    tier: bestVm.name,
    reservedCount: bestVm.mixed.reserved,
    maxBurstCount: bestVm.mixed.maxBurst,
    burstInstanceHoursPerDay: bestVm.mixed.burstInstanceHoursPerDay,
    monthlyCost: bestVm.mixed.compute + dataCost,
    computeCost: bestVm.mixed.compute,
    dataCost,
    savingsVsOnDemand: bestVm.autoCompute - bestVm.mixed.compute,
    savingsVsReservedFixed: bestVm.reservedFixedCompute - bestVm.mixed.compute,
    savingsVsFixed: bestVm.fixedCompute - bestVm.mixed.compute,
    paasAlternative: {
      reservedCount: paasSim.mixed.reserved,
      maxBurstCount: paasSim.mixed.maxBurst,
      monthlyCost: paasSim.mixed.compute + dataCost,
    },
  };

  // Break-even analysis
  const cloudRef = costs
    .filter((c) => c.model === 'IaaS' || c.model === 'PaaS')
    .reduce((best, cur) => (cur.total < best.total ? cur : best));

  const monthlyDiffVsOnPremOngoing = cloudRef.total - onpremOngoing;
  const onPremBreakEvenMonths =
    monthlyDiffVsOnPremOngoing > 0
      ? round1(CFG.onprem.cost / monthlyDiffVsOnPremOngoing)
      : null;

  const saasUserBreakEven =
    CFG.saasUser > 0 ? Math.ceil(cloudRef.total / CFG.saasUser) : null;

  const breakEven = {
    cloudRefPlan: `${cloudRef.model} — ${cloudRef.plan}`,
    cloudRefMonthly: cloudRef.total,
    onPremUpfront: CFG.onprem.cost,
    onPremMonthlyAmortized: onpremAmortized,
    onPremMonthlyOngoing: onpremOngoing,
    onPremMonthlyTotal: onpremTotal,
    onPremBreakEvenMonths,
    onPremVerdict:
      onPremBreakEvenMonths === null
        ? `Cloud is cheaper than ongoing on-premise upkeep (${CFG.currency}${onpremOngoing.toLocaleString('en-IN')}/mo), so on-premise never breaks even.`
        : `On-premise recovers its ${CFG.currency}${CFG.onprem.cost.toLocaleString('en-IN')} hardware cost in ${onPremBreakEvenMonths} months vs ${cloudRef.model}.`,
    saasUserBreakEven,
    saasVerdict:
      users === 0
        ? `SaaS stays cheaper below ${saasUserBreakEven} users.`
        : saasTotal < cloudRef.total
          ? `SaaS is cheaper right now (${users} < ${saasUserBreakEven} user break-even).`
          : `At ${users} users (≥ ${saasUserBreakEven}), managed cloud is cheaper than SaaS.`,
    reservedUtilBreakEvenPct: round1((1 - CFG.reservedOff) * 100),
  };

  return {
    input,
    recommendation: {
      serviceModel: bestEligibleOption.model,
      deploymentModel,
      plan: bestEligibleOption.plan,
      monthlyCost: bestEligibleOption.total,
      cheapestOverall: {
        model: cheapestOverall.model,
        plan: cheapestOverall.plan,
        total: cheapestOverall.total,
      },
      reasons,
      warnings: [
        ...(!onpremFitsPeak && onCampus
          ? [`Peak ${peakRps} RPS exceeds on-premise capacity (${CFG.onprem.cap} RPS).`]
          : []),
        ...(elasticity.shortfallHours > 0
          ? [
              `With a ${CFG.scaleDelay}h scale-up delay, ${elasticity.shortfallHours} hour(s) experience capacity shortfall (${elasticity.totalUnserved} RPS-hrs unserved).`,
            ]
          : []),
      ],
    },
    costs,
    breakdown: {
      storageCost,
      transferCost,
      dataCost,
      peakRps,
      avgRps,
      peakToAvg,
    },
    elasticity,
    mixedPlan,
    breakEven,
    meta: {
      currency: CFG.currency,
      util: CFG.util,
      minInstances: CFG.min,
      scaleDelayHours: CFG.scaleDelay,
      billingHours: CFG.hours,
      billingDays: CFG.days,
    },
  };
}
