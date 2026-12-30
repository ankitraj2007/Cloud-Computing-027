// ABES Cloud rate card & simulation parameters (currency: INR)
export const CFG = {
  currency: '₹',
  util: 0.7,         // Target max utilization (70%)
  min: 1,            // Minimum running instances
  scaleDelay: 1,     // Scale-up provisioning delay (hours)
  days: 30,          // Days per billing month
  hours: 720,        // Hours per billing month (30 * 24)
  // IaaS VM tiers: price per instance-hour, raw capacity in RPS
  vm: [
    { name: 'Small', price: 4, cap: 100 },
    { name: 'Medium', price: 8, cap: 200 },
    { name: 'Large', price: 16, cap: 400 },
  ],
  reservedOff: 0.4,  // 40% discount for reserved instances
  // PaaS managed runtime: price per instance-hour, raw capacity in RPS
  paas: { price: 6, cap: 150 },
  // SaaS: flat fee per user per month (bundles hosting, storage & transfer)
  saasUser: 150,
  // On-premise hardware: one-time capex amortized over months + monthly upkeep, raw cap in RPS
  onprem: { cost: 240000, months: 36, upkeep: 3000, cap: 400 },
  // Monthly data charges (INR per GB per month)
  storage: 2,
  transfer: 5,
};

export const TEMPLATES = {
  'College ERP': [5, 3, 2, 2, 3, 8, 20, 60, 180, 320, 350, 300, 220, 260, 300, 280, 200, 120, 90, 110, 130, 90, 40, 15],
  'Food delivery': [30, 15, 8, 5, 5, 10, 30, 60, 90, 100, 140, 300, 520, 480, 220, 150, 160, 240, 450, 620, 580, 400, 200, 80],
};
