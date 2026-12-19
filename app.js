/* =========================================================
   Pempek karinga adifiz — ERP Prototype (Vanilla JS)
   ALL state lives purely in memory. Refreshing resets all data.
   Zero external libraries, zero localStorage, zero network calls.
   ========================================================= */

(function () {
  "use strict";

  // -----------------------------
  // Formatting & Utility Helpers
  // -----------------------------
  const VIP_SPEND_THRESHOLD = 300000;
  const POINTS_PER_RUPIAH = 10000; // 1 point per Rp 10.000 spent

  function formatRp(amount) {
    const num = Math.round(Number(amount) || 0);
    const abs = Math.abs(num);
    const formatted = abs.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    return num < 0 ? `-Rp ${formatted}` : `Rp ${formatted}`;
  }

  function formatRpCompact(amount) {
    const num = Math.round(Number(amount) || 0);
    if (num >= 1000000) {
      const m = (num / 1000000).toFixed(num % 1000000 === 0 ? 0 : 1);
      return `${m}M`;
    }
    if (num >= 1000) {
      return `${Math.round(num / 1000)}k`;
    }
    return String(num);
  }

  function formatQty(val) {
    const num = Math.round((Number(val) || 0) * 100) / 100;
    return Number.isInteger(num) ? String(num) : num.toFixed(2).replace(/0+$/, "").replace(/\.$/, "");
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function getInitials(name) {
    const parts = String(name || "?").trim().split(/\s+/);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  function getTodayDateStr() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  function getDateOffset(daysAgo) {
    const d = new Date();
    d.setDate(d.getDate() - daysAgo);
    return {
      iso: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`,
      label: daysAgo === 0 ? "Today" : d.toLocaleDateString("en-GB", { weekday: "short" }),
      fullLabel: d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }),
    };
  }

  function formatNowTime() {
    return new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  }

  function formatDisplayDate(isoDate) {
    if (!isoDate) return "";
    if (isoDate === getTodayDateStr()) return "Today";
    const [y, m, d] = isoDate.split("-").map(Number);
    const dt = new Date(y, (m || 1) - 1, d || 1);
    return dt.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
  }

  // -----------------------------
  // Inline SVG Icon Dictionary
  // -----------------------------
  const ICONS = {
    money: `<svg class="icon-md" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>`,
    bag: `<svg class="icon-md" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>`,
    alert: `<svg class="icon-md" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>`,
    wallet: `<svg class="icon-md" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/></svg>`,
    box: `<svg class="icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/></svg>`,
    plus: `<svg class="icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>`,
    cart: `<svg class="icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg>`,
    factory: `<svg class="icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 20h20"/><path d="M4 20V8l6 4V8l6 4V4h4v16"/></svg>`,
    users: `<svg class="icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`,
    receipt: `<svg class="icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1z"/><line x1="8" y1="8" x2="16" y2="8"/><line x1="8" y1="12" x2="16" y2="12"/><line x1="8" y1="16" x2="12" y2="16"/></svg>`,
    trash: `<svg class="icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>`,
    printer: `<svg class="icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>`,
    check: `<svg class="icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`,
    note: `<svg class="icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>`,
    edit: `<svg class="icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>`,
    bowl: `<svg class="icon-md" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 11h16a8 8 0 0 1-16 0z"/><path d="M7 11c0-2 1.8-3.5 3.5-3.5S14 9 14 11"/><path d="M13 8.5c.8-.8 2.2-1 3.2-.2.8.6 1 1.7.8 2.7"/><path d="M9 19h6"/></svg>`,
  };

  // -----------------------------
  // Initial Starter State Factory
  // -----------------------------
  function createInitialState() {
    const d0 = getDateOffset(0);
    const d1 = getDateOffset(1);
    const d2 = getDateOffset(2);
    const d3 = getDateOffset(3);
    const d4 = getDateOffset(4);
    const d5 = getDateOffset(5);
    const d6 = getDateOffset(6);

    // Pre-loaded orders (4 realistic completed orders)
    const orders = [
      {
        id: "ORD-1004",
        date: d0.iso,
        time: "14:20",
        customerId: "cust-4",
        customerName: "Andi Pratama",
        items: [
          { productId: "prod-3", name: "Adaan", qty: 6, price: 8000, subtotal: 48000 },
          { productId: "prod-2", name: "Lenjer Besar", qty: 3, price: 20000, subtotal: 60000 },
          { productId: "prod-1", name: "Pempek Kapal Selam", qty: 2, price: 25000, subtotal: 50000 },
        ],
        total: 158000,
        pointsEarned: 15,
        note: "Mild cuko for kids, pack separately",
      },
      {
        id: "ORD-1003",
        date: d0.iso,
        time: "10:45",
        customerId: "cust-3",
        customerName: "Dewi Lestari",
        items: [
          { productId: "prod-5", name: "Paket Oleh-Oleh Box", qty: 1, price: 150000, subtotal: 150000 },
          { productId: "prod-1", name: "Pempek Kapal Selam", qty: 4, price: 25000, subtotal: 100000 },
        ],
        total: 250000,
        pointsEarned: 25,
        note: "Gift ribbon for Jakarta flight",
      },
      {
        id: "ORD-1002",
        date: d1.iso,
        time: "16:10",
        customerId: "cust-2",
        customerName: "Budi Santoso",
        items: [
          { productId: "prod-5", name: "Paket Oleh-Oleh Box", qty: 1, price: 150000, subtotal: 150000 },
          { productId: "prod-4", name: "Kulit", qty: 10, price: 7000, subtotal: 70000 },
          { productId: "prod-2", name: "Lenjer Besar", qty: 5, price: 20000, subtotal: 100000 },
        ],
        total: 320000,
        pointsEarned: 32,
        note: "Extra crispy Kulit & sweet cuko",
      },
      {
        id: "ORD-1001",
        date: d2.iso,
        time: "11:30",
        customerId: "cust-1",
        customerName: "Siti Rahmawati",
        items: [
          { productId: "prod-5", name: "Paket Oleh-Oleh Box", qty: 2, price: 150000, subtotal: 300000 },
          { productId: "prod-1", name: "Pempek Kapal Selam", qty: 2, price: 25000, subtotal: 50000 },
        ],
        total: 350000,
        pointsEarned: 35,
        note: "Always asks for extra spicy cuko",
      },
    ];

    // Today's revenue = sum of orders dated today (408.000)
    const todayOrdersTotal = orders
      .filter((o) => o.date === d0.iso)
      .reduce((sum, o) => sum + o.total, 0);

    return {
      isAuthenticated: false,
      activeView: "dashboard",
      scmTab: "raw",
      scmFilterLowOnly: false,
      crmSearch: "",
      crmTierFilter: "all",
      posSearch: "",
      posCustomerId: "walk-in",
      posNote: "",
      cart: [],
      nextOrderNum: 1005,
      nextRawNum: 8,
      nextProdNum: 6,
      nextSupplierNum: 5,
      nextCustomerNum: 6,
      nextEmpNum: 5,
      nextActivityNum: 7,

      // Daily sales chart (7 days, last bar = Today)
      dailySales: [
        { iso: d6.iso, label: d6.label, fullLabel: d6.fullLabel, revenue: 310000, isToday: false },
        { iso: d5.iso, label: d5.label, fullLabel: d5.fullLabel, revenue: 465000, isToday: false },
        { iso: d4.iso, label: d4.label, fullLabel: d4.fullLabel, revenue: 285000, isToday: false },
        { iso: d3.iso, label: d3.label, fullLabel: d3.fullLabel, revenue: 540000, isToday: false },
        { iso: d2.iso, label: d2.label, fullLabel: d2.fullLabel, revenue: 350000, isToday: false },
        { iso: d1.iso, label: d1.label, fullLabel: d1.fullLabel, revenue: 320000, isToday: false },
        { iso: d0.iso, label: "Today", fullLabel: d0.fullLabel, revenue: todayOrdersTotal, isToday: true },
      ],

      // SCM: Raw Materials (7 required items)
      rawMaterials: [
        { id: "raw-1", name: "Ikan Gabus", unit: "kg", stock: 18, minThreshold: 10, supplierId: "sup-1" },
        { id: "raw-2", name: "Ikan Tenggiri", unit: "kg", stock: 6, minThreshold: 8, supplierId: "sup-1" },
        { id: "raw-3", name: "Tepung Tapioka", unit: "kg", stock: 25, minThreshold: 12, supplierId: "sup-2" },
        { id: "raw-4", name: "Telur Ayam", unit: "pcs", stock: 90, minThreshold: 40, supplierId: "sup-3" },
        { id: "raw-5", name: "Gula Merah", unit: "kg", stock: 9, minThreshold: 6, supplierId: "sup-4" },
        { id: "raw-6", name: "Cuka", unit: "L", stock: 14, minThreshold: 8, supplierId: "sup-4" },
        { id: "raw-7", name: "Cabai Rawit", unit: "kg", stock: 3, minThreshold: 5, supplierId: "sup-4" },
      ],

      // SCM: Finished Products (5 required items with realistic recipes)
      products: [
        {
          id: "prod-1",
          name: "Pempek Kapal Selam",
          desc: "Egg-filled giant pempek",
          unit: "pcs",
          price: 25000,
          stock: 24,
          minThreshold: 10,
          recipe: [
            { rawId: "raw-1", qty: 0.1 },
            { rawId: "raw-3", qty: 0.1 },
            { rawId: "raw-4", qty: 1 },
          ],
        },
        {
          id: "prod-2",
          name: "Lenjer Besar",
          desc: "Classic savory fish log",
          unit: "pcs",
          price: 20000,
          stock: 18,
          minThreshold: 10,
          recipe: [
            { rawId: "raw-1", qty: 0.1 },
            { rawId: "raw-3", qty: 0.1 },
          ],
        },
        {
          id: "prod-3",
          name: "Adaan",
          desc: "Crispy round fried pempek",
          unit: "pcs",
          price: 8000,
          stock: 40,
          minThreshold: 15,
          recipe: [
            { rawId: "raw-2", qty: 0.05 },
            { rawId: "raw-3", qty: 0.05 },
            { rawId: "raw-4", qty: 0.5 },
          ],
        },
        {
          id: "prod-4",
          name: "Kulit",
          desc: "Crunchy fish-skin patty",
          unit: "pcs",
          price: 7000,
          stock: 8,
          minThreshold: 12,
          recipe: [
            { rawId: "raw-2", qty: 0.05 },
            { rawId: "raw-3", qty: 0.05 },
          ],
        },
        {
          id: "prod-5",
          name: "Paket Oleh-Oleh Box",
          desc: "Assorted souvenir pack + cuko",
          unit: "box",
          price: 150000,
          stock: 12,
          minThreshold: 5,
          recipe: [
            { rawId: "raw-1", qty: 0.3 },
            { rawId: "raw-2", qty: 0.2 },
            { rawId: "raw-3", qty: 0.4 },
            { rawId: "raw-5", qty: 0.2 },
            { rawId: "raw-6", qty: 0.2 },
            { rawId: "raw-7", qty: 0.05 },
          ],
        },
      ],

      // SCM: Suppliers (4 mock Palembang suppliers)
      suppliers: [
        { id: "sup-1", name: "CV Musi Jaya Ikan", phone: "0812-7101-4421", category: "Fresh Fish (Ikan Gabus, Ikan Tenggiri)" },
        { id: "sup-2", name: "UD Tepung Sriwijaya", phone: "0813-6844-2905", category: "Flour & Dry Goods (Tepung Tapioka)" },
        { id: "sup-3", name: "Tani Telur Jakabaring", phone: "0852-7320-1188", category: "Eggs & Fresh Produce (Telur Ayam)" },
        { id: "sup-4", name: "Sentra Rempah 16 Ilir", phone: "0821-8890-5534", category: "Cuko Spices (Gula Merah, Cuka, Cabai Rawit)" },
      ],

      // CRM: Customers (5 realistic regulars)
      customers: [
        {
          id: "cust-1",
          name: "Siti Rahmawati",
          phone: "0812-7812-3401",
          favoriteNote: "Always asks for extra spicy cuko",
          tier: "VIP",
          points: 35,
          totalSpent: 350000,
          orderCount: 1,
          notes: [
            { type: "promo", text: "Eligible for complimentary small cuko bottle on next VIP order.", date: d1.fullLabel },
          ],
        },
        {
          id: "cust-2",
          name: "Budi Santoso",
          phone: "0813-7345-8820",
          favoriteNote: "Prefers crispy Kulit and sweet cuko",
          tier: "VIP",
          points: 32,
          totalSpent: 320000,
          orderCount: 1,
          notes: [
            { type: "feedback", text: "Praised the crispiness of yesterday's Kulit batch!", date: d1.fullLabel },
          ],
        },
        {
          id: "cust-3",
          name: "Dewi Lestari",
          phone: "0852-6619-2043",
          favoriteNote: "Orders Paket Oleh-Oleh every Friday",
          tier: "Regular",
          points: 25,
          totalSpent: 250000,
          orderCount: 1,
          notes: [
            { type: "promo", text: "Only Rp 50.000 more spend to unlock VIP tier.", date: d0.fullLabel },
          ],
        },
        {
          id: "cust-4",
          name: "Andi Pratama",
          phone: "0821-7754-9102",
          favoriteNote: "No chili in cuko for kids",
          tier: "Regular",
          points: 15,
          totalSpent: 158000,
          orderCount: 1,
          notes: [],
        },
        {
          id: "cust-5",
          name: "Rina Oktaviani",
          phone: "0819-3302-6671",
          favoriteNote: "Likes Kapal Selam double egg",
          tier: "Regular",
          points: 0,
          totalSpent: 0,
          orderCount: 0,
          notes: [
            { type: "promo", text: "New member welcome voucher: 10% off first souvenir box.", date: d2.fullLabel },
          ],
        },
      ],

      orders,

      // HRM & Payroll (4 employees)
      employees: [
        {
          id: "emp-1",
          name: "Hendra Gunawan",
          role: "Pempek Chef",
          baseSalary: 3800000,
          overtimeHours: 6,
          overtimeRate: 35000,
          attendance: "Present",
          payrollStatus: "Pending",
          paidAt: null,
        },
        {
          id: "emp-2",
          name: "Maya Sari",
          role: "Dough Maker",
          baseSalary: 3000000,
          overtimeHours: 4,
          overtimeRate: 25000,
          attendance: "Present",
          payrollStatus: "Pending",
          paidAt: null,
        },
        {
          id: "emp-3",
          name: "Fajar Nugroho",
          role: "Cashier",
          baseSalary: 2700000,
          overtimeHours: 2,
          overtimeRate: 25000,
          attendance: "Late",
          payrollStatus: "Pending",
          paidAt: null,
        },
        {
          id: "emp-4",
          name: "Rizal Hidayat",
          role: "Delivery Driver",
          baseSalary: 2600000,
          overtimeHours: 5,
          overtimeRate: 25000,
          attendance: "Present",
          payrollStatus: "Paid",
          paidAt: `${d1.fullLabel}, 17:05`,
        },
      ],

      // Recent Activity Feed
      activities: [
        {
          id: "act-6",
          type: "order",
          title: "Order ORD-1004 completed",
          desc: "Andi Pratama • Rp 158.000 (+15 pts)",
          time: "14:20",
        },
        {
          id: "act-5",
          type: "order",
          title: "Order ORD-1003 completed",
          desc: "Dewi Lestari • Rp 250.000 (+25 pts)",
          time: "10:45",
        },
        {
          id: "act-4",
          type: "production",
          title: "Produced 15 pcs Pempek Kapal Selam",
          desc: "Used 1.5 kg Ikan Gabus, 1.5 kg Tepung Tapioka, 15 pcs Telur Ayam",
          time: "08:30",
        },
        {
          id: "act-3",
          type: "restock",
          title: "Restocked Tepung Tapioka (+15 kg)",
          desc: "Supplier: UD Tepung Sriwijaya",
          time: "Yesterday",
        },
        {
          id: "act-2",
          type: "payroll",
          title: "Payroll paid to Rizal Hidayat",
          desc: "Delivery Driver • Rp 2.725.000",
          time: "Yesterday",
        },
        {
          id: "act-1",
          type: "order",
          title: "Order ORD-1002 completed",
          desc: "Budi Santoso • Rp 320.000 (+32 pts)",
          time: "Yesterday",
        },
      ],
    };
  }

  let state = createInitialState();

  // -----------------------------
  // Derived Calculations
  // -----------------------------
  function getTodayRevenue() {
    const today = getTodayDateStr();
    return state.orders
      .filter((o) => o.date === today)
      .reduce((sum, o) => sum + o.total, 0);
  }

  function getTodayOrderCount() {
    const today = getTodayDateStr();
    return state.orders.filter((o) => o.date === today).length;
  }

  function getLowStockItems() {
    const raw = state.rawMaterials.filter((r) => r.stock <= r.minThreshold);
    const prod = state.products.filter((p) => p.stock <= p.minThreshold);
    return { raw, prod, total: raw.length + prod.length };
  }

  function getEmployeeTotalPay(emp) {
    return (Number(emp.baseSalary) || 0) + (Number(emp.overtimeHours) || 0) * (Number(emp.overtimeRate) || 0);
  }

  function getPendingPayrollTotal() {
    return state.employees
      .filter((e) => e.payrollStatus === "Pending")
      .reduce((sum, e) => sum + getEmployeeTotalPay(e), 0);
  }

  function getPendingPayrollCount() {
    return state.employees.filter((e) => e.payrollStatus === "Pending").length;
  }

  function getCartTotal() {
    return state.cart.reduce((sum, item) => {
      const prod = state.products.find((p) => p.id === item.productId);
      return sum + (prod ? prod.price * item.qty : 0);
    }, 0);
  }

  function logActivity(type, title, desc) {
    state.activities.unshift({
      id: `act-${state.nextActivityNum++}`,
      type,
      title,
      desc,
      time: formatNowTime(),
    });
    if (state.activities.length > 30) {
      state.activities.pop();
    }
  }

  function updateSidebarBadges() {
    const low = getLowStockItems().total;
    const scmBadge = document.getElementById("nav-badge-scm");
    if (scmBadge) {
      scmBadge.textContent = String(low);
      scmBadge.classList.toggle("hidden", low === 0);
    }

    const pendingCount = getPendingPayrollCount();
    const hrmBadge = document.getElementById("nav-badge-hrm");
    if (hrmBadge) {
      hrmBadge.textContent = String(pendingCount);
      hrmBadge.classList.toggle("hidden", pendingCount === 0);
    }
  }

  // -----------------------------
  // Toast Notifications
  // -----------------------------
  function showToast(message, type = "info") {
    const container = document.getElementById("toast-container");
    if (!container) return;
    const el = document.createElement("div");
    el.className = `toast toast-${type}`;
    el.textContent = message;
    container.appendChild(el);
    setTimeout(() => {
      el.style.opacity = "0";
      el.style.transition = "opacity 0.25s ease";
      setTimeout(() => el.remove(), 260);
    }, 3200);
  }

  // -----------------------------
  // Modal Manager
  // -----------------------------
  const modalOverlay = document.getElementById("modal-overlay");
  const modalDialog = document.getElementById("modal-dialog");
  const modalTitle = document.getElementById("modal-title");
  const modalBody = document.getElementById("modal-body");
  const modalFooter = document.getElementById("modal-footer");

  function openModal({ title, bodyHtml, footerHtml = "", size = "md", onMount = null }) {
    modalTitle.textContent = title;
    modalBody.innerHTML = bodyHtml;
    modalFooter.innerHTML = footerHtml;
    modalDialog.classList.toggle("modal-lg", size === "lg");
    modalFooter.classList.toggle("hidden", !footerHtml);
    modalOverlay.classList.remove("hidden");
    modalBody.querySelectorAll("form").forEach((form) => {
      form.addEventListener("submit", (e) => e.preventDefault());
    });
    if (typeof onMount === "function") onMount(modalBody, modalFooter);
  }

  function closeModal() {
    modalOverlay.classList.add("hidden");
    modalBody.innerHTML = "";
    modalFooter.innerHTML = "";
  }

  document.getElementById("modal-close").addEventListener("click", closeModal);
  modalOverlay.addEventListener("click", (e) => {
    if (e.target === modalOverlay) closeModal();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !modalOverlay.classList.contains("hidden")) {
      closeModal();
    }
  });

  // -----------------------------
  // Navigation & Top Bar
  // -----------------------------
  const VIEW_META = {
    dashboard: {
      title: "Dashboard",
      subtitle: "Live snapshot of revenue, orders, stock alerts, and payroll",
    },
    pos: {
      title: "POS / Orders",
      subtitle: "Point of sale checkout linked to SCM, CRM, and Dashboard",
    },
    scm: {
      title: "Supply Chain (SCM)",
      subtitle: "Manage raw materials, finished products, production batches, and suppliers",
    },
    crm: {
      title: "Customers (CRM)",
      subtitle: "Loyalty tiers, points, purchase history, and customer notes",
    },
    hrm: {
      title: "HRM & Payroll",
      subtitle: "Attendance tracking, overtime calculations, payroll runs, and payslips",
    },
  };

  function navigateTo(viewName) {
    if (!VIEW_META[viewName]) return;
    state.activeView = viewName;

    document.querySelectorAll(".nav-item").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.view === viewName);
    });
    document.querySelectorAll(".view").forEach((sec) => {
      sec.classList.toggle("active", sec.id === `view-${viewName}`);
    });

    document.getElementById("page-title").textContent = VIEW_META[viewName].title;
    document.getElementById("page-subtitle").textContent = VIEW_META[viewName].subtitle;

    // Close mobile sidebar if open
    document.getElementById("app-shell").classList.remove("mobile-nav-open");

    renderActiveView();
  }

  function renderActiveView() {
    updateSidebarBadges();
    switch (state.activeView) {
      case "dashboard":
        renderDashboard();
        break;
      case "pos":
        renderPOS();
        break;
      case "scm":
        renderSCM();
        break;
      case "crm":
        renderCRM();
        break;
      case "hrm":
        renderHRM();
        break;
    }
  }

  // -----------------------------
  // MODULE 1: Dashboard
  // -----------------------------
  function buildSalesChartSvg() {
    const data = state.dailySales;
    const width = 640;
    const height = 250;
    const padLeft = 58;
    const padRight = 18;
    const padTop = 26;
    const padBottom = 42;
    const chartW = width - padLeft - padRight;
    const chartH = height - padTop - padBottom;

    const rawMax = Math.max(...data.map((d) => d.revenue), 200000);
    // Round up nicely to nearest 100k
    const maxVal = Math.ceil(rawMax / 100000) * 100000;
    const ticks = 4;

    let gridLines = "";
    for (let i = 0; i <= ticks; i++) {
      const val = (maxVal / ticks) * i;
      const y = padTop + chartH - (val / maxVal) * chartH;
      gridLines += `
        <line x1="${padLeft}" y1="${y}" x2="${width - padRight}" y2="${y}" stroke="#e2e8f0" stroke-dasharray="${i === 0 ? "none" : "4 4"}" />
        <text x="${padLeft - 10}" y="${y + 4}" text-anchor="end" fill="#64748b" font-size="11" font-family="inherit">${escapeHtml(formatRpCompact(val))}</text>
      `;
    }

    const slotW = chartW / data.length;
    const barW = Math.min(48, slotW * 0.56);

    let bars = "";
    data.forEach((d, idx) => {
      const barH = Math.max(4, (d.revenue / maxVal) * chartH);
      const x = padLeft + idx * slotW + (slotW - barW) / 2;
      const y = padTop + chartH - barH;
      const fill = d.isToday ? "#2563eb" : "#93c5fd";
      const labelColor = d.isToday ? "#0f172a" : "#64748b";
      const labelWeight = d.isToday ? "700" : "500";
      bars += `
        <g>
          <title>${escapeHtml(d.fullLabel)}: ${escapeHtml(formatRp(d.revenue))}</title>
          <rect x="${x}" y="${y}" width="${barW}" height="${barH}" rx="6" ry="6" fill="${fill}" />
          <text x="${x + barW / 2}" y="${y - 7}" text-anchor="middle" fill="${d.isToday ? "#1e3a8a" : "#475569"}" font-size="11" font-weight="${d.isToday ? "700" : "600"}" font-family="inherit">${escapeHtml(formatRpCompact(d.revenue))}</text>
          <text x="${x + barW / 2}" y="${padTop + chartH + 20}" text-anchor="middle" fill="${labelColor}" font-size="11.5" font-weight="${labelWeight}" font-family="inherit">${escapeHtml(d.label)}</text>
        </g>
      `;
    });

    return `
      <svg class="sales-chart-svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="Daily sales bar chart for the last 7 days">
        ${gridLines}
        ${bars}
      </svg>
    `;
  }

  function renderDashboard() {
    const container = document.getElementById("view-dashboard");
    const todayRev = getTodayRevenue();
    const todayCount = getTodayOrderCount();
    const totalOrders = state.orders.length;
    const lowStock = getLowStockItems();
    const pendingPayroll = getPendingPayrollTotal();
    const pendingCount = getPendingPayrollCount();

    const weekTotal = state.dailySales.reduce((s, d) => s + d.revenue, 0);
    const weekAvg = Math.round(weekTotal / state.dailySales.length);
    const bestDay = state.dailySales.reduce((best, d) => (d.revenue > best.revenue ? d : best), state.dailySales[0]);

    const activityIconMap = {
      order: ICONS.cart,
      restock: ICONS.box,
      production: ICONS.factory,
      payroll: ICONS.wallet,
      crm: ICONS.users,
      hrm: ICONS.users,
    };

    const activityHtml = state.activities.length
      ? state.activities
          .slice(0, 12)
          .map(
            (a) => `
          <div class="activity-item">
            <div class="activity-icon activity-${escapeHtml(a.type)}">
              ${activityIconMap[a.type] || ICONS.note}
            </div>
            <div class="activity-content">
              <div class="activity-title">${escapeHtml(a.title)}</div>
              <div class="activity-desc">${escapeHtml(a.desc)}</div>
            </div>
            <div class="activity-time">${escapeHtml(a.time)}</div>
          </div>`
          )
          .join("")
      : `<div class="empty-state"><p>No recent activity yet.</p></div>`;

    container.innerHTML = `
      <div class="quick-actions">
        <div>
          <h3 style="font-size:16px;font-weight:700;color:var(--navy-900);">Selamat datang, Admin</h3>
          <p class="card-subtitle">Pempek karinga adifiz &bull; ${escapeHtml(getDateOffset(0).fullLabel)}</p>
        </div>
        <div class="quick-actions-btns">
          <button class="btn btn-primary btn-sm" id="dash-new-order" type="button">${ICONS.plus} New POS Order</button>
          <button class="btn btn-outline btn-sm" id="dash-record-prod" type="button">${ICONS.factory} Record Production</button>
          <button class="btn btn-outline btn-sm" id="dash-run-payroll" type="button">${ICONS.wallet} HRM &amp; Payroll</button>
        </div>
      </div>

      <div class="kpi-grid">
        <div class="kpi-card clickable" data-goto="pos">
          <div class="kpi-top">
            <span class="kpi-label">Today's Revenue</span>
            <span class="kpi-icon kpi-icon-blue">${ICONS.money}</span>
          </div>
          <div class="kpi-value">${formatRp(todayRev)}</div>
          <div class="kpi-foot">${todayCount} order${todayCount === 1 ? "" : "s"} completed today</div>
        </div>

        <div class="kpi-card clickable" data-goto="pos">
          <div class="kpi-top">
            <span class="kpi-label">Total Orders</span>
            <span class="kpi-icon kpi-icon-green">${ICONS.bag}</span>
          </div>
          <div class="kpi-value">${totalOrders}</div>
          <div class="kpi-foot">${state.customers.length} CRM customers registered</div>
        </div>

        <div class="kpi-card clickable" id="kpi-low-stock">
          <div class="kpi-top">
            <span class="kpi-label">Low Stock Alerts</span>
            <span class="kpi-icon ${lowStock.total > 0 ? "kpi-icon-red" : "kpi-icon-green"}">${ICONS.alert}</span>
          </div>
          <div class="kpi-value">${lowStock.total}</div>
          <div class="kpi-foot">${lowStock.raw.length} raw material${lowStock.raw.length === 1 ? "" : "s"} &bull; ${lowStock.prod.length} product${lowStock.prod.length === 1 ? "" : "s"}</div>
        </div>

        <div class="kpi-card clickable" data-goto="hrm">
          <div class="kpi-top">
            <span class="kpi-label">Pending Payroll</span>
            <span class="kpi-icon ${pendingCount > 0 ? "kpi-icon-amber" : "kpi-icon-green"}">${ICONS.wallet}</span>
          </div>
          <div class="kpi-value">${formatRp(pendingPayroll)}</div>
          <div class="kpi-foot">${pendingCount} staff awaiting payout</div>
        </div>
      </div>

      <div class="dashboard-grid">
        <div class="card">
          <div class="card-header">
            <div>
              <div class="card-title">Recent Daily Sales</div>
              <div class="card-subtitle">7-day revenue trend (dark blue highlights today)</div>
            </div>
            <span class="badge badge-blue">Live</span>
          </div>
          <div class="card-body">
            <div class="chart-wrap">${buildSalesChartSvg()}</div>
            <div class="chart-summary-row">
              <div>
                <div class="chart-stat-label">7-Day Total</div>
                <div class="chart-stat-val">${formatRp(weekTotal)}</div>
              </div>
              <div>
                <div class="chart-stat-label">Daily Average</div>
                <div class="chart-stat-val">${formatRp(weekAvg)}</div>
              </div>
              <div>
                <div class="chart-stat-label">Best Day (${escapeHtml(bestDay.label)})</div>
                <div class="chart-stat-val">${formatRp(bestDay.revenue)}</div>
              </div>
            </div>
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <div>
              <div class="card-title">Recent Activity</div>
              <div class="card-subtitle">Orders, restocks, production &amp; payroll</div>
            </div>
            <span class="badge badge-slate">${state.activities.length} logs</span>
          </div>
          <div class="card-body">
            <div class="activity-list">${activityHtml}</div>
          </div>
        </div>
      </div>
    `;

    container.querySelectorAll("[data-goto]").forEach((el) => {
      el.addEventListener("click", () => navigateTo(el.dataset.goto));
    });
    document.getElementById("kpi-low-stock").addEventListener("click", () => {
      state.scmTab = lowStock.raw.length > 0 ? "raw" : "finished";
      state.scmFilterLowOnly = lowStock.total > 0;
      navigateTo("scm");
    });
    document.getElementById("dash-new-order").addEventListener("click", () => navigateTo("pos"));
    document.getElementById("dash-record-prod").addEventListener("click", () => openProductionModal());
    document.getElementById("dash-run-payroll").addEventListener("click", () => navigateTo("hrm"));
  }

  // -----------------------------
  // MODULE 2: POS / Orders
  // -----------------------------
  function addToCart(productId) {
    const prod = state.products.find((p) => p.id === productId);
    if (!prod || prod.stock <= 0) {
      showToast("This product is out of stock.", "warning");
      return;
    }
    const existing = state.cart.find((c) => c.productId === productId);
    if (existing) {
      if (existing.qty >= prod.stock) {
        showToast(`Only ${prod.stock} ${prod.unit} of ${prod.name} available in SCM.`, "warning");
        return;
      }
      existing.qty += 1;
    } else {
      state.cart.push({ productId, qty: 1 });
    }
    renderPOS();
  }

  function updateCartQty(productId, delta) {
    const idx = state.cart.findIndex((c) => c.productId === productId);
    if (idx === -1) return;
    const prod = state.products.find((p) => p.id === productId);
    const nextQty = state.cart[idx].qty + delta;
    if (nextQty <= 0) {
      state.cart.splice(idx, 1);
    } else if (prod && nextQty > prod.stock) {
      showToast(`Only ${prod.stock} ${prod.unit} available in SCM.`, "warning");
      return;
    } else {
      state.cart[idx].qty = nextQty;
    }
    renderPOS();
  }

  function removeFromCart(productId) {
    state.cart = state.cart.filter((c) => c.productId !== productId);
    renderPOS();
  }

  function completeOrder() {
    if (state.cart.length === 0) {
      showToast("Add at least one item to complete the order.", "warning");
      return;
    }

    // Validate stock against SCM
    for (const ci of state.cart) {
      const prod = state.products.find((p) => p.id === ci.productId);
      if (!prod || prod.stock < ci.qty) {
        showToast(`Insufficient stock for ${prod ? prod.name : "item"} (Available: ${prod ? prod.stock : 0}).`, "error");
        return;
      }
    }

    // Build order items & subtract SCM stock
    const orderItems = state.cart.map((ci) => {
      const prod = state.products.find((p) => p.id === ci.productId);
      prod.stock -= ci.qty;
      return {
        productId: prod.id,
        name: prod.name,
        qty: ci.qty,
        price: prod.price,
        subtotal: prod.price * ci.qty,
      };
    });

    const total = orderItems.reduce((sum, i) => sum + i.subtotal, 0);
    const pointsEarned = Math.floor(total / POINTS_PER_RUPIAH);
    const customer =
      state.posCustomerId === "walk-in"
        ? null
        : state.customers.find((c) => c.id === state.posCustomerId) || null;

    const order = {
      id: `ORD-${state.nextOrderNum++}`,
      date: getTodayDateStr(),
      time: formatNowTime(),
      customerId: customer ? customer.id : "walk-in",
      customerName: customer ? customer.name : "Walk-in Customer",
      items: orderItems,
      total,
      pointsEarned: customer ? pointsEarned : 0,
      note: state.posNote.trim(),
    };

    // Save order
    state.orders.unshift(order);

    // Update CRM customer history, spent, points & tier
    let promoted = false;
    if (customer) {
      customer.totalSpent += total;
      customer.orderCount += 1;
      customer.points += pointsEarned;
      if (customer.tier !== "VIP" && (customer.totalSpent >= VIP_SPEND_THRESHOLD || customer.points >= 30)) {
        customer.tier = "VIP";
        promoted = true;
      }
    }

    // Update Dashboard Today's chart bar
    const todayBar = state.dailySales.find((d) => d.isToday);
    if (todayBar) {
      todayBar.revenue += total;
    }

    // Log Recent Activity
    const itemCount = orderItems.reduce((s, i) => s + i.qty, 0);
    logActivity(
      "order",
      `Order ${order.id} completed (${itemCount} items)`,
      `${order.customerName} • ${formatRp(total)}${customer ? ` (+${pointsEarned} pts)` : ""}`
    );

    if (promoted && customer) {
      logActivity("crm", `${customer.name} upgraded to VIP!`, `Total spent reached ${formatRp(customer.totalSpent)}`);
    }

    // Clear cart & note
    state.cart = [];
    state.posNote = "";

    updateSidebarBadges();
    renderPOS();
    showToast(
      `Order ${order.id} completed!${promoted && customer ? ` ${customer.name} promoted to VIP!` : ""}`,
      "success"
    );
    openReceiptModal(order.id);
  }

  function openReceiptModal(orderId) {
    const order = state.orders.find((o) => o.id === orderId);
    if (!order) return;

    const customer =
      order.customerId === "walk-in"
        ? null
        : state.customers.find((c) => c.id === order.customerId);

    const linesHtml = order.items
      .map(
        (i) => `
        <div class="paper-line">
          <span>${i.qty}&times; ${escapeHtml(i.name)}<br><small class="text-muted">${formatRp(i.price)} each</small></span>
          <span class="fw-600">${formatRp(i.subtotal)}</span>
        </div>`
      )
      .join("");

    openModal({
      title: `Order Receipt — ${order.id}`,
      bodyHtml: `
        <div class="paper-doc receipt-paper">
          <div class="paper-brand">
            <h4>Pempek karinga adifiz</h4>
            <p>Authentic Palembang Pempek &amp; Cuko</p>
            <p>Jl. Jend. Sudirman, Palembang</p>
          </div>
          <div class="paper-meta">
            <div><span class="text-muted">Order ID:</span> <strong>${escapeHtml(order.id)}</strong></div>
            <div><span class="text-muted">Date:</span> <strong>${escapeHtml(formatDisplayDate(order.date))} ${escapeHtml(order.time)}</strong></div>
            <div style="grid-column: 1 / -1;"><span class="text-muted">Customer:</span> <strong>${escapeHtml(order.customerName)}</strong>${customer ? ` <span class="badge ${customer.tier === "VIP" ? "badge-amber" : "badge-blue"}">${escapeHtml(customer.tier)}</span>` : ""}</div>
          </div>
          <div>${linesHtml}</div>
          <hr class="paper-divider" />
          <div class="paper-total">
            <span>TOTAL</span>
            <span>${formatRp(order.total)}</span>
          </div>
          ${
            customer
              ? `<div class="paper-line" style="margin-top:6px;font-size:12px;color:var(--green-700);">
                  <span>Loyalty points earned</span>
                  <strong>+${order.pointsEarned} pts (Total: ${customer.points} pts)</strong>
                </div>`
              : `<div class="paper-line" style="margin-top:6px;font-size:12px;color:var(--text-500);">
                  <span>Walk-in sale</span><span>No loyalty points</span>
                </div>`
          }
          ${order.note ? `<div class="paper-note"><strong>Order Note:</strong> ${escapeHtml(order.note)}</div>` : ""}
          <div class="paper-footer">
            <p><strong>Thank you for ordering!</strong></p>
            <p>SCM stock, CRM history &amp; Dashboard updated.</p>
          </div>
        </div>
      `,
      footerHtml: `
        <button class="btn btn-outline" id="btn-print-receipt" type="button">${ICONS.printer} Print Receipt</button>
        <button class="btn btn-primary" id="btn-close-receipt" type="button">Done</button>
      `,
      onMount: () => {
        document.getElementById("btn-print-receipt").addEventListener("click", () => window.print());
        document.getElementById("btn-close-receipt").addEventListener("click", closeModal);
      },
    });
  }

  function renderPOS() {
    const container = document.getElementById("view-pos");
    const q = state.posSearch.trim().toLowerCase();
    const filteredProducts = state.products.filter(
      (p) => !q || p.name.toLowerCase().includes(q) || p.desc.toLowerCase().includes(q)
    );

    const productCards = filteredProducts
      .map((p) => {
        const cartItem = state.cart.find((c) => c.productId === p.id);
        const qtyInCart = cartItem ? cartItem.qty : 0;
        const outOfStock = p.stock <= 0;
        const lowStock = p.stock > 0 && p.stock <= p.minThreshold;
        const stockBadge = outOfStock
          ? `<span class="badge badge-red">Out of stock</span>`
          : lowStock
            ? `<span class="badge badge-amber">Stock: ${p.stock}</span>`
            : `<span class="badge badge-green">Stock: ${p.stock}</span>`;

        return `
          <div class="product-card ${outOfStock ? "out-of-stock" : ""} ${qtyInCart > 0 ? "in-cart" : ""}">
            <div>
              <div class="product-tag-row">
                <span class="product-icon-box">${ICONS.bowl}</span>
                ${stockBadge}
              </div>
              <div class="product-name">${escapeHtml(p.name)}</div>
              <div class="product-desc">${escapeHtml(p.desc)}</div>
            </div>
            <div>
              <div class="product-price" style="margin-bottom:8px;">${formatRp(p.price)}</div>
              <button class="btn ${qtyInCart > 0 ? "btn-navy" : "btn-outline-blue"} btn-block btn-sm" data-add-prod="${p.id}" type="button" ${outOfStock ? "disabled" : ""}>
                ${outOfStock ? "Out of Stock" : qtyInCart > 0 ? `+ Add More (${qtyInCart} in cart)` : `${ICONS.plus} Add to Order`}
              </button>
            </div>
          </div>`;
      })
      .join("");

    const customerOptions = [
      `<option value="walk-in" ${state.posCustomerId === "walk-in" ? "selected" : ""}>Walk-in Customer</option>`,
      ...state.customers.map(
        (c) =>
          `<option value="${c.id}" ${state.posCustomerId === c.id ? "selected" : ""}>${escapeHtml(c.name)} (${c.tier} &bull; ${c.points} pts)</option>`
      ),
    ].join("");

    const selectedCust =
      state.posCustomerId === "walk-in"
        ? null
        : state.customers.find((c) => c.id === state.posCustomerId);

    const cartTotal = getCartTotal();
    const estPoints = selectedCust ? Math.floor(cartTotal / POINTS_PER_RUPIAH) : 0;

    const cartHtml = state.cart.length
      ? state.cart
          .map((ci) => {
            const p = state.products.find((x) => x.id === ci.productId);
            if (!p) return "";
            return `
              <div class="cart-item">
                <div class="cart-item-info">
                  <div class="cart-item-name">${escapeHtml(p.name)}</div>
                  <div class="cart-item-price">${formatRp(p.price)} &times; ${ci.qty} = <strong>${formatRp(p.price * ci.qty)}</strong></div>
                </div>
                <div class="qty-control">
                  <button class="qty-btn" type="button" data-dec="${p.id}" aria-label="Decrease quantity">&minus;</button>
                  <span class="qty-val">${ci.qty}</span>
                  <button class="qty-btn" type="button" data-inc="${p.id}" aria-label="Increase quantity" ${ci.qty >= p.stock ? "disabled" : ""}>+</button>
                </div>
                <button class="btn btn-danger-ghost" type="button" data-rem="${p.id}" title="Remove item" aria-label="Remove item">${ICONS.trash}</button>
              </div>`;
          })
          .join("")
      : `<div class="cart-empty">Select pempek items on the left to start an order.</div>`;

    const ordersRows = state.orders
      .slice(0, 12)
      .map((o) => {
        const summary = o.items.map((i) => `${i.qty}x ${i.name}`).join(", ");
        return `
          <tr>
            <td class="cell-primary tabular">${escapeHtml(o.id)}</td>
            <td>
              <div class="cell-primary">${escapeHtml(formatDisplayDate(o.date))}</div>
              <div class="cell-sub">${escapeHtml(o.time)}</div>
            </td>
            <td>${escapeHtml(o.customerName)}</td>
            <td style="max-width:260px;">
              <div>${escapeHtml(summary)}</div>
              ${o.note ? `<div class="cell-sub">Note: ${escapeHtml(o.note)}</div>` : ""}
            </td>
            <td class="text-right fw-700 tabular">${formatRp(o.total)}</td>
            <td class="text-right">
              <button class="btn btn-outline btn-xs" type="button" data-view-receipt="${o.id}">${ICONS.receipt} Receipt</button>
            </td>
          </tr>`;
      })
      .join("");

    container.innerHTML = `
      <div class="pos-layout">
        <!-- Catalog -->
        <div class="card">
          <div class="card-header">
            <div>
              <div class="card-title">Pempek Menu</div>
              <div class="card-subtitle">Live stock synced from SCM finished products</div>
            </div>
            <input type="search" id="pos-search" class="input search-input" placeholder="Search menu..." value="${escapeHtml(state.posSearch)}" />
          </div>
          <div class="card-body">
            <div class="product-grid">
              ${productCards || `<div class="empty-state" style="grid-column:1/-1;"><p>No matching products found.</p></div>`}
            </div>
          </div>
        </div>

        <!-- Cart / Checkout -->
        <div class="card pos-cart">
          <div class="card-header">
            <div>
              <div class="card-title">Current Order</div>
              <div class="card-subtitle">Checkout updates SCM, CRM &amp; Dashboard</div>
            </div>
            ${state.cart.length ? `<button class="btn btn-ghost btn-xs" id="pos-clear-cart" type="button">Clear</button>` : ""}
          </div>
          <div class="card-body">
            <div class="form-group mb-2">
              <label for="pos-customer">Customer</label>
              <select id="pos-customer">${customerOptions}</select>
              ${selectedCust && selectedCust.favoriteNote ? `<span class="form-help">Favorite: &ldquo;${escapeHtml(selectedCust.favoriteNote)}&rdquo;</span>` : ""}
            </div>

            <div class="cart-items">${cartHtml}</div>

            <div class="form-group mt-2">
              <label for="pos-note">Order Note (optional)</label>
              <input type="text" id="pos-note" placeholder='e.g. "Extra spicy cuko"' value="${escapeHtml(state.posNote)}" />
            </div>

            <div class="cart-totals">
              <div class="total-row">
                <span>Items</span>
                <span>${state.cart.reduce((s, c) => s + c.qty, 0)}</span>
              </div>
              <div class="total-row total-row-grand">
                <span>Total</span>
                <span>${formatRp(cartTotal)}</span>
              </div>
            </div>

            ${
              selectedCust
                ? `<div class="loyalty-preview">
                    <span>Loyalty Points Earned (1 / Rp 10.000)</span>
                    <strong>+${estPoints} pts</strong>
                  </div>`
                : ""
            }

            <button class="btn btn-primary btn-block btn-lg mt-2" id="pos-complete-btn" type="button" ${state.cart.length === 0 ? "disabled" : ""}>
              ${ICONS.check} Complete Order
            </button>
          </div>
        </div>
      </div>

      <!-- Recent Orders History -->
      <div class="card mt-3">
        <div class="card-header">
          <div>
            <div class="card-title">Order History</div>
            <div class="card-subtitle">${state.orders.length} completed order${state.orders.length === 1 ? "" : "s"} in memory</div>
          </div>
        </div>
        <div class="table-wrap">
          <table class="table">
            <thead>
              <tr>
                <th>Order ID</th>
                <th>Date</th>
                <th>Customer</th>
                <th>Items &amp; Note</th>
                <th class="text-right">Total</th>
                <th class="text-right">Action</th>
              </tr>
            </thead>
            <tbody>${ordersRows}</tbody>
          </table>
        </div>
      </div>
    `;

    // Listeners
    const searchEl = document.getElementById("pos-search");
    searchEl.addEventListener("input", (e) => {
      state.posSearch = e.target.value;
      const pos = e.target.selectionStart;
      renderPOS();
      const refreshed = document.getElementById("pos-search");
      refreshed.focus();
      refreshed.setSelectionRange(pos, pos);
    });

    document.getElementById("pos-customer").addEventListener("change", (e) => {
      state.posCustomerId = e.target.value;
      renderPOS();
    });

    document.getElementById("pos-note").addEventListener("input", (e) => {
      state.posNote = e.target.value;
    });

    container.querySelectorAll("[data-add-prod]").forEach((btn) => {
      btn.addEventListener("click", () => addToCart(btn.dataset.addProd));
    });
    container.querySelectorAll("[data-inc]").forEach((btn) => {
      btn.addEventListener("click", () => updateCartQty(btn.dataset.inc, 1));
    });
    container.querySelectorAll("[data-dec]").forEach((btn) => {
      btn.addEventListener("click", () => updateCartQty(btn.dataset.dec, -1));
    });
    container.querySelectorAll("[data-rem]").forEach((btn) => {
      btn.addEventListener("click", () => removeFromCart(btn.dataset.rem));
    });
    container.querySelectorAll("[data-view-receipt]").forEach((btn) => {
      btn.addEventListener("click", () => openReceiptModal(btn.dataset.viewReceipt));
    });

    const clearBtn = document.getElementById("pos-clear-cart");
    if (clearBtn) {
      clearBtn.addEventListener("click", () => {
        state.cart = [];
        renderPOS();
      });
    }

    document.getElementById("pos-complete-btn").addEventListener("click", completeOrder);
  }

  // -----------------------------
  // MODULE 3: SCM (Supply Chain)
  // -----------------------------
  function openRestockModal(rawId) {
    const raw = state.rawMaterials.find((r) => r.id === rawId);
    if (!raw) return;

    const supOptions = state.suppliers
      .map((s) => `<option value="${s.id}" ${s.id === raw.supplierId ? "selected" : ""}>${escapeHtml(s.name)}</option>`)
      .join("");

    openModal({
      title: `Restock — ${raw.name}`,
      bodyHtml: `
        <form id="restock-form" class="form-stack">
          <div class="mini-kpi-grid" style="grid-template-columns:1fr 1fr;margin-bottom:4px;">
            <div class="mini-kpi">
              <div class="mini-kpi-label">Current Stock</div>
              <div class="mini-kpi-val">${formatQty(raw.stock)} ${escapeHtml(raw.unit)}</div>
            </div>
            <div class="mini-kpi">
              <div class="mini-kpi-label">Min Threshold</div>
              <div class="mini-kpi-val">${formatQty(raw.minThreshold)} ${escapeHtml(raw.unit)}</div>
            </div>
          </div>
          <div class="form-group">
            <label for="restock-qty">Quantity to Add (${escapeHtml(raw.unit)})</label>
            <input type="number" id="restock-qty" min="0.1" step="any" value="10" required />
          </div>
          <div class="form-group">
            <label for="restock-sup">Supplier</label>
            <select id="restock-sup">${supOptions}</select>
          </div>
          <p id="restock-err" class="form-error hidden"></p>
        </form>
      `,
      footerHtml: `
        <button class="btn btn-outline" type="button" id="restock-cancel">Cancel</button>
        <button class="btn btn-success" type="button" id="restock-submit">${ICONS.plus} Confirm Restock</button>
      `,
      onMount: () => {
        document.getElementById("restock-cancel").addEventListener("click", closeModal);
        document.getElementById("restock-submit").addEventListener("click", () => {
          const qty = parseFloat(document.getElementById("restock-qty").value);
          const supId = document.getElementById("restock-sup").value;
          const err = document.getElementById("restock-err");
          if (isNaN(qty) || qty <= 0) {
            err.textContent = "Please enter a positive restock quantity.";
            err.classList.remove("hidden");
            return;
          }
          const sup = state.suppliers.find((s) => s.id === supId);
          raw.stock = Math.round((raw.stock + qty) * 100) / 100;
          raw.supplierId = supId;
          logActivity(
            "restock",
            `Restocked ${raw.name} (+${formatQty(qty)} ${raw.unit})`,
            `Supplier: ${sup ? sup.name : "N/A"} • New stock: ${formatQty(raw.stock)} ${raw.unit}`
          );
          closeModal();
          updateSidebarBadges();
          renderActiveView();
          showToast(`Added ${formatQty(qty)} ${raw.unit} of ${raw.name}.`, "success");
        });
      },
    });
  }

  function openProductionModal(defaultProdId = null) {
    const selectedId = defaultProdId || state.products[0]?.id;
    const prodOptions = state.products
      .map((p) => `<option value="${p.id}" ${p.id === selectedId ? "selected" : ""}>${escapeHtml(p.name)} (Stock: ${p.stock} ${escapeHtml(p.unit)})</option>`)
      .join("");

    openModal({
      title: "Record Production Batch",
      bodyHtml: `
        <form id="prod-form" class="form-stack">
          <div class="form-row">
            <div class="form-group">
              <label for="prod-select">Finished Product</label>
              <select id="prod-select">${prodOptions}</select>
            </div>
            <div class="form-group">
              <label for="prod-qty">Batch Quantity</label>
              <input type="number" id="prod-qty" min="1" step="1" value="10" required />
            </div>
          </div>
          <div id="prod-recipe-preview" class="recipe-box"></div>
          <p id="prod-err" class="form-error hidden"></p>
        </form>
      `,
      footerHtml: `
        <button class="btn btn-outline" type="button" id="prod-cancel">Cancel</button>
        <button class="btn btn-primary" type="button" id="prod-submit">${ICONS.factory} Produce Batch</button>
      `,
      onMount: () => {
        const sel = document.getElementById("prod-select");
        const qtyInput = document.getElementById("prod-qty");
        const preview = document.getElementById("prod-recipe-preview");
        const submitBtn = document.getElementById("prod-submit");
        const errEl = document.getElementById("prod-err");

        function refreshRecipe() {
          const prod = state.products.find((p) => p.id === sel.value);
          const qty = Math.max(0, Math.floor(Number(qtyInput.value) || 0));
          if (!prod || qty <= 0) {
            preview.innerHTML = `<div class="recipe-title">Raw Materials Required</div><div class="text-muted">Enter a valid batch quantity (min 1).</div>`;
            submitBtn.disabled = true;
            return;
          }

          let hasShortage = false;
          const rows = prod.recipe
            .map((req) => {
              const raw = state.rawMaterials.find((r) => r.id === req.rawId);
              if (!raw) return "";
              const needed = Math.round(req.qty * qty * 100) / 100;
              const short = raw.stock < needed;
              if (short) hasShortage = true;
              return `
                <div class="recipe-item ${short ? "short" : ""}">
                  <span><strong>${escapeHtml(raw.name)}</strong></span>
                  <span class="tabular">Need ${formatQty(needed)} ${escapeHtml(raw.unit)} / Have ${formatQty(raw.stock)} ${escapeHtml(raw.unit)} ${short ? "&bull; Short!" : ""}</span>
                </div>`;
            })
            .join("");

          preview.innerHTML = `<div class="recipe-title">Raw Materials to Deduct (${qty} ${escapeHtml(prod.unit)})</div>${rows}`;
          submitBtn.disabled = hasShortage;
          if (hasShortage) {
            errEl.textContent = "Not enough raw materials in stock. Restock the highlighted item(s) first.";
            errEl.classList.remove("hidden");
          } else {
            errEl.classList.add("hidden");
          }
        }

        sel.addEventListener("change", refreshRecipe);
        qtyInput.addEventListener("input", refreshRecipe);
        refreshRecipe();

        document.getElementById("prod-cancel").addEventListener("click", closeModal);
        submitBtn.addEventListener("click", () => {
          const prod = state.products.find((p) => p.id === sel.value);
          const qty = Math.floor(Number(qtyInput.value) || 0);
          if (!prod || qty <= 0) return;

          // Final validation
          const usedLabels = [];
          for (const req of prod.recipe) {
            const raw = state.rawMaterials.find((r) => r.id === req.rawId);
            const needed = Math.round(req.qty * qty * 100) / 100;
            if (!raw || raw.stock < needed) {
              showToast(`Insufficient ${raw ? raw.name : "material"}!`, "error");
              return;
            }
          }

          // Apply deductions and add finished stock
          for (const req of prod.recipe) {
            const raw = state.rawMaterials.find((r) => r.id === req.rawId);
            const needed = Math.round(req.qty * qty * 100) / 100;
            raw.stock = Math.round((raw.stock - needed) * 100) / 100;
            usedLabels.push(`${formatQty(needed)} ${raw.unit} ${raw.name}`);
          }
          prod.stock += qty;

          logActivity(
            "production",
            `Produced ${qty} ${prod.unit} ${prod.name}`,
            `Used ${usedLabels.join(", ")}`
          );

          closeModal();
          updateSidebarBadges();
          renderActiveView();
          showToast(`Production recorded: +${qty} ${prod.unit} ${prod.name}.`, "success");
        });
      },
    });
  }

  function openAddSupplierModal() {
    openModal({
      title: "Add New Supplier",
      bodyHtml: `
        <form id="sup-form" class="form-stack">
          <div class="form-group">
            <label for="sup-name">Supplier Name</label>
            <input type="text" id="sup-name" placeholder="e.g. UD Segar Palembang" required />
          </div>
          <div class="form-group">
            <label for="sup-phone">Phone Number</label>
            <input type="text" id="sup-phone" placeholder="e.g. 0812-3456-7890" required />
          </div>
          <div class="form-group">
            <label for="sup-cat">Category / Items Supplied</label>
            <input type="text" id="sup-cat" placeholder="e.g. Packaging Boxes, Ice Blocks" required />
          </div>
          <p id="sup-err" class="form-error hidden"></p>
        </form>
      `,
      footerHtml: `
        <button class="btn btn-outline" type="button" id="sup-cancel">Cancel</button>
        <button class="btn btn-primary" type="button" id="sup-save">${ICONS.plus} Save Supplier</button>
      `,
      onMount: () => {
        document.getElementById("sup-cancel").addEventListener("click", closeModal);
        document.getElementById("sup-save").addEventListener("click", () => {
          const name = document.getElementById("sup-name").value.trim();
          const phone = document.getElementById("sup-phone").value.trim();
          const category = document.getElementById("sup-cat").value.trim();
          const err = document.getElementById("sup-err");
          if (!name || !phone || !category) {
            err.textContent = "Please fill in all supplier fields.";
            err.classList.remove("hidden");
            return;
          }
          state.suppliers.push({
            id: `sup-${state.nextSupplierNum++}`,
            name,
            phone,
            category,
          });
          logActivity("restock", `Added supplier: ${name}`, category);
          state.scmTab = "suppliers";
          closeModal();
          renderSCM();
          showToast(`Supplier "${name}" added.`, "success");
        });
      },
    });
  }

  function renderSCM() {
    const container = document.getElementById("view-scm");
    const low = getLowStockItems();

    const rawRowsList = state.scmFilterLowOnly
      ? state.rawMaterials.filter((r) => r.stock <= r.minThreshold)
      : state.rawMaterials;

    const prodRowsList = state.scmFilterLowOnly
      ? state.products.filter((p) => p.stock <= p.minThreshold)
      : state.products;

    const rawRows = rawRowsList
      .map((r) => {
        const isLow = r.stock <= r.minThreshold;
        const sup = state.suppliers.find((s) => s.id === r.supplierId);
        return `
          <tr class="${isLow ? "row-alert" : ""}">
            <td>
              <div class="cell-primary">${escapeHtml(r.name)}</div>
              <div class="cell-sub">${sup ? escapeHtml(sup.name) : "Unassigned supplier"}</div>
            </td>
            <td class="fw-700 tabular">${formatQty(r.stock)} ${escapeHtml(r.unit)}</td>
            <td class="tabular">${formatQty(r.minThreshold)} ${escapeHtml(r.unit)}</td>
            <td>
              ${isLow ? `<span class="badge badge-red">Low Stock</span>` : `<span class="badge badge-green">In Stock</span>`}
            </td>
            <td class="text-right">
              <button class="btn btn-outline-blue btn-xs" type="button" data-restock="${r.id}">${ICONS.plus} Restock</button>
            </td>
          </tr>`;
      })
      .join("");

    const prodRows = prodRowsList
      .map((p) => {
        const isLow = p.stock <= p.minThreshold;
        const recipeText = p.recipe
          .map((req) => {
            const raw = state.rawMaterials.find((r) => r.id === req.rawId);
            return raw ? `${formatQty(req.qty)} ${raw.unit} ${raw.name}` : "";
          })
          .filter(Boolean)
          .join(", ");
        return `
          <tr class="${isLow ? "row-alert" : ""}">
            <td>
              <div class="cell-primary">${escapeHtml(p.name)}</div>
              <div class="cell-sub">Recipe/1: ${escapeHtml(recipeText)}</div>
            </td>
            <td class="fw-600 tabular">${formatRp(p.price)}</td>
            <td class="fw-700 tabular">${p.stock} ${escapeHtml(p.unit)}</td>
            <td>
              ${isLow ? `<span class="badge badge-amber">Low Stock</span>` : `<span class="badge badge-green">In Stock</span>`}
            </td>
            <td class="text-right">
              <button class="btn btn-primary btn-xs" type="button" data-produce="${p.id}">${ICONS.factory} Record Production</button>
            </td>
          </tr>`;
      })
      .join("");

    const supRows = state.suppliers
      .map(
        (s) => `
          <tr>
            <td class="cell-primary">${escapeHtml(s.name)}</td>
            <td class="tabular">${escapeHtml(s.phone)}</td>
            <td>${escapeHtml(s.category)}</td>
            <td class="text-right">
              <span class="badge badge-blue">Active</span>
            </td>
          </tr>`
      )
      .join("");

    let tabContent = "";
    if (state.scmTab === "raw") {
      tabContent = `
        <div class="card">
          <div class="card-header">
            <div>
              <div class="card-title">Raw Materials Inventory</div>
              <div class="card-subtitle">Monitor core Palembang pempek &amp; cuko ingredients</div>
            </div>
            <div class="toolbar-right">
              <label style="display:inline-flex;align-items:center;gap:6px;font-size:12.5px;font-weight:600;color:var(--text-700);cursor:pointer;">
                <input type="checkbox" id="scm-low-toggle" ${state.scmFilterLowOnly ? "checked" : ""} />
                Low stock only
              </label>
            </div>
          </div>
          <div class="table-wrap">
            <table class="table">
              <thead>
                <tr>
                  <th>Material &amp; Supplier</th>
                  <th>Current Stock</th>
                  <th>Min Threshold</th>
                  <th>Status</th>
                  <th class="text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                ${rawRows || `<tr><td colspan="5" class="text-center text-muted" style="padding:24px;">All raw materials are healthy!</td></tr>`}
              </tbody>
            </table>
          </div>
        </div>
      `;
    } else if (state.scmTab === "finished") {
      tabContent = `
        <div class="card">
          <div class="card-header">
            <div>
              <div class="card-title">Finished Products</div>
              <div class="card-subtitle">Record production batches to deduct raw materials &amp; increase stock</div>
            </div>
            <div class="toolbar-right">
              <label style="display:inline-flex;align-items:center;gap:6px;font-size:12.5px;font-weight:600;color:var(--text-700);cursor:pointer;">
                <input type="checkbox" id="scm-low-toggle" ${state.scmFilterLowOnly ? "checked" : ""} />
                Low stock only
              </label>
              <button class="btn btn-primary btn-sm" id="scm-new-prod-btn" type="button">${ICONS.factory} Record Production</button>
            </div>
          </div>
          <div class="table-wrap">
            <table class="table">
              <thead>
                <tr>
                  <th>Product &amp; Recipe</th>
                  <th>Unit Price</th>
                  <th>Current Stock</th>
                  <th>Status</th>
                  <th class="text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                ${prodRows || `<tr><td colspan="5" class="text-center text-muted" style="padding:24px;">All finished products are well stocked!</td></tr>`}
              </tbody>
            </table>
          </div>
        </div>
      `;
    } else {
      tabContent = `
        <div class="card">
          <div class="card-header">
            <div>
              <div class="card-title">Suppliers Directory</div>
              <div class="card-subtitle">Trusted Palembang vendors supplying daily fresh stock</div>
            </div>
            <button class="btn btn-primary btn-sm" id="scm-add-sup-btn" type="button">${ICONS.plus} Add Supplier</button>
          </div>
          <div class="table-wrap">
            <table class="table">
              <thead>
                <tr>
                  <th>Supplier Name</th>
                  <th>Phone</th>
                  <th>Category / Items Supplied</th>
                  <th class="text-right">Status</th>
                </tr>
              </thead>
              <tbody>${supRows}</tbody>
            </table>
          </div>
        </div>
      `;
    }

    container.innerHTML = `
      <div class="kpi-grid">
        <div class="kpi-card">
          <div class="kpi-top">
            <span class="kpi-label">Raw Materials</span>
            <span class="kpi-icon kpi-icon-blue">${ICONS.box}</span>
          </div>
          <div class="kpi-value">${state.rawMaterials.length}</div>
          <div class="kpi-foot">${low.raw.length} below threshold</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-top">
            <span class="kpi-label">Finished Products</span>
            <span class="kpi-icon kpi-icon-navy">${ICONS.bowl}</span>
          </div>
          <div class="kpi-value">${state.products.length}</div>
          <div class="kpi-foot">${state.products.reduce((s, p) => s + p.stock, 0)} total units ready</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-top">
            <span class="kpi-label">Low Stock Alerts</span>
            <span class="kpi-icon ${low.total > 0 ? "kpi-icon-red" : "kpi-icon-green"}">${ICONS.alert}</span>
          </div>
          <div class="kpi-value">${low.total}</div>
          <div class="kpi-foot">${low.total > 0 ? "Action recommended" : "All stock levels healthy"}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-top">
            <span class="kpi-label">Suppliers</span>
            <span class="kpi-icon kpi-icon-green">${ICONS.users}</span>
          </div>
          <div class="kpi-value">${state.suppliers.length}</div>
          <div class="kpi-foot">Active local partners</div>
        </div>
      </div>

      <div class="tabs" role="tablist">
        <button class="tab-btn ${state.scmTab === "raw" ? "active" : ""}" data-scm-tab="raw" type="button">
          Raw Materials
          <span class="tab-count ${low.raw.length > 0 ? "tab-count-alert" : ""}">${low.raw.length > 0 ? `${low.raw.length} low` : state.rawMaterials.length}</span>
        </button>
        <button class="tab-btn ${state.scmTab === "finished" ? "active" : ""}" data-scm-tab="finished" type="button">
          Finished Products
          <span class="tab-count ${low.prod.length > 0 ? "tab-count-alert" : ""}">${low.prod.length > 0 ? `${low.prod.length} low` : state.products.length}</span>
        </button>
        <button class="tab-btn ${state.scmTab === "suppliers" ? "active" : ""}" data-scm-tab="suppliers" type="button">
          Suppliers
          <span class="tab-count">${state.suppliers.length}</span>
        </button>
      </div>

      ${tabContent}
    `;

    container.querySelectorAll("[data-scm-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.scmTab = btn.dataset.scmTab;
        renderSCM();
      });
    });

    const lowToggle = document.getElementById("scm-low-toggle");
    if (lowToggle) {
      lowToggle.addEventListener("change", (e) => {
        state.scmFilterLowOnly = e.target.checked;
        renderSCM();
      });
    }

    container.querySelectorAll("[data-restock]").forEach((btn) => {
      btn.addEventListener("click", () => openRestockModal(btn.dataset.restock));
    });
    container.querySelectorAll("[data-produce]").forEach((btn) => {
      btn.addEventListener("click", () => openProductionModal(btn.dataset.produce));
    });

    const newProdBtn = document.getElementById("scm-new-prod-btn");
    if (newProdBtn) newProdBtn.addEventListener("click", () => openProductionModal());

    const addSupBtn = document.getElementById("scm-add-sup-btn");
    if (addSupBtn) addSupBtn.addEventListener("click", openAddSupplierModal);
  }

  // -----------------------------
  // MODULE 4: CRM (Customers)
  // -----------------------------
  function openAddCustomerModal() {
    openModal({
      title: "Add New Customer",
      bodyHtml: `
        <form id="cust-form" class="form-stack">
          <div class="form-row">
            <div class="form-group">
              <label for="cust-name">Full Name</label>
              <input type="text" id="cust-name" placeholder="e.g. Ayu Wulandari" required />
            </div>
            <div class="form-group">
              <label for="cust-phone">Phone / WhatsApp</label>
              <input type="text" id="cust-phone" placeholder="e.g. 0812-9000-1122" required />
            </div>
          </div>
          <div class="form-row">
            <div class="form-group">
              <label for="cust-tier">Initial Loyalty Tier</label>
              <select id="cust-tier">
                <option value="Regular">Regular</option>
                <option value="VIP">VIP</option>
              </select>
            </div>
            <div class="form-group">
              <label for="cust-fav">Favorite Note</label>
              <input type="text" id="cust-fav" placeholder="e.g. Extra spicy cuko" />
            </div>
          </div>
          <p id="cust-err" class="form-error hidden"></p>
        </form>
      `,
      footerHtml: `
        <button class="btn btn-outline" type="button" id="cust-cancel">Cancel</button>
        <button class="btn btn-primary" type="button" id="cust-save">${ICONS.plus} Add Customer</button>
      `,
      onMount: () => {
        document.getElementById("cust-cancel").addEventListener("click", closeModal);
        document.getElementById("cust-save").addEventListener("click", () => {
          const name = document.getElementById("cust-name").value.trim();
          const phone = document.getElementById("cust-phone").value.trim();
          const tier = document.getElementById("cust-tier").value;
          const favoriteNote = document.getElementById("cust-fav").value.trim() || "No preference yet";
          const err = document.getElementById("cust-err");

          if (!name || !phone) {
            err.textContent = "Please enter customer name and phone number.";
            err.classList.remove("hidden");
            return;
          }

          state.customers.unshift({
            id: `cust-${state.nextCustomerNum++}`,
            name,
            phone,
            favoriteNote,
            tier,
            points: 0,
            totalSpent: 0,
            orderCount: 0,
            notes: [],
          });

          logActivity("crm", `New customer registered: ${name}`, `Tier: ${tier} • ${phone}`);
          closeModal();
          renderCRM();
          showToast(`Customer "${name}" added to CRM.`, "success");
        });
      },
    });
  }

  function openAddNoteModal(custId) {
    const cust = state.customers.find((c) => c.id === custId);
    if (!cust) return;

    openModal({
      title: `Feedback / Promo Note — ${cust.name}`,
      bodyHtml: `
        <form id="note-form" class="form-stack">
          <div class="form-group">
            <label for="note-type">Note Type</label>
            <select id="note-type">
              <option value="feedback">Customer Feedback</option>
              <option value="promo">Promo / Loyalty Offer</option>
            </select>
          </div>
          <div class="form-group">
            <label for="note-text">Note Details</label>
            <textarea id="note-text" placeholder="e.g. Loved the extra spicy cuko, send 10% weekend voucher..."></textarea>
          </div>
          <p id="note-err" class="form-error hidden"></p>
        </form>
      `,
      footerHtml: `
        <button class="btn btn-outline" type="button" id="note-cancel">Cancel</button>
        <button class="btn btn-primary" type="button" id="note-save">Save Note</button>
      `,
      onMount: () => {
        document.getElementById("note-cancel").addEventListener("click", closeModal);
        document.getElementById("note-save").addEventListener("click", () => {
          const type = document.getElementById("note-type").value;
          const text = document.getElementById("note-text").value.trim();
          const err = document.getElementById("note-err");
          if (!text) {
            err.textContent = "Please write a note before saving.";
            err.classList.remove("hidden");
            return;
          }
          cust.notes.unshift({
            type,
            text,
            date: getDateOffset(0).fullLabel,
          });
          logActivity("crm", `Added ${type} note for ${cust.name}`, text.slice(0, 60));
          closeModal();
          renderCRM();
          showToast(`Note saved for ${cust.name}.`, "success");
        });
      },
    });
  }

  function openCustomerHistoryModal(custId) {
    const cust = state.customers.find((c) => c.id === custId);
    if (!cust) return;

    const custOrders = state.orders.filter((o) => o.customerId === cust.id);
    const vipPct = Math.min(100, Math.round((cust.totalSpent / VIP_SPEND_THRESHOLD) * 100));

    const orderRows = custOrders.length
      ? custOrders
          .map(
            (o) => `
            <tr>
              <td class="cell-primary tabular">${escapeHtml(o.id)}</td>
              <td>${escapeHtml(formatDisplayDate(o.date))}<div class="cell-sub">${escapeHtml(o.time)}</div></td>
              <td>${escapeHtml(o.items.map((i) => `${i.qty}x ${i.name}`).join(", "))}${o.note ? `<div class="cell-sub">Note: ${escapeHtml(o.note)}</div>` : ""}</td>
              <td class="text-right fw-700 tabular">${formatRp(o.total)}</td>
              <td class="text-right"><button class="btn btn-outline btn-xs" type="button" data-hist-receipt="${o.id}">Receipt</button></td>
            </tr>`
          )
          .join("")
      : `<tr><td colspan="5" class="text-center text-muted" style="padding:18px;">No orders yet for this customer.</td></tr>`;

    const notesHtml = cust.notes.length
      ? cust.notes
          .map(
            (n) => `
            <div class="note-item ${n.type === "promo" ? "promo" : ""}">
              <div class="note-meta">
                <strong>${n.type === "promo" ? "PROMO OFFER" : "FEEDBACK"}</strong>
                <span>${escapeHtml(n.date)}</span>
              </div>
              <div class="note-text">${escapeHtml(n.text)}</div>
            </div>`
          )
          .join("")
      : `<div class="text-muted" style="font-size:12.5px;">No feedback or promo notes yet.</div>`;

    openModal({
      title: `Customer Profile — ${cust.name}`,
      size: "lg",
      bodyHtml: `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:14px;flex-wrap:wrap;">
          <div style="display:flex;align-items:center;gap:12px;">
            <div class="avatar ${cust.tier === "VIP" ? "avatar-vip" : ""}" style="width:44px;height:44px;font-size:14px;">${escapeHtml(getInitials(cust.name))}</div>
            <div>
              <div style="font-size:16px;font-weight:700;color:var(--navy-900);">${escapeHtml(cust.name)} <span class="badge ${cust.tier === "VIP" ? "badge-amber" : "badge-blue"}">${escapeHtml(cust.tier)}</span></div>
              <div class="cell-sub">${escapeHtml(cust.phone)} &bull; Favorite: &ldquo;${escapeHtml(cust.favoriteNote)}&rdquo;</div>
            </div>
          </div>
          <button class="btn btn-outline-blue btn-sm" id="hist-new-order" type="button">${ICONS.cart} Order in POS</button>
        </div>

        <div class="mini-kpi-grid">
          <div class="mini-kpi">
            <div class="mini-kpi-label">Total Spent</div>
            <div class="mini-kpi-val">${formatRp(cust.totalSpent)}</div>
          </div>
          <div class="mini-kpi">
            <div class="mini-kpi-label">Loyalty Points</div>
            <div class="mini-kpi-val">${cust.points} pts</div>
          </div>
          <div class="mini-kpi">
            <div class="mini-kpi-label">Orders</div>
            <div class="mini-kpi-val">${cust.orderCount}</div>
          </div>
        </div>

        ${
          cust.tier === "Regular"
            ? `<div style="margin-bottom:16px;">
                <div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:5px;">
                  <span class="fw-600 text-muted">Progress to VIP (${formatRp(VIP_SPEND_THRESHOLD)})</span>
                  <span class="fw-700">${vipPct}%</span>
                </div>
                <div class="progress-track"><div class="progress-fill" style="width:${vipPct}%;"></div></div>
              </div>`
            : `<div style="margin-bottom:16px;"><span class="badge badge-amber">VIP Member &bull; Priority Service &amp; Promo Eligible</span></div>`
        }

        <h4 style="font-size:13.5px;font-weight:700;color:var(--navy-900);margin-bottom:8px;">Past Orders</h4>
        <div class="table-wrap" style="border:1px solid var(--border);border-radius:8px;margin-bottom:16px;">
          <table class="table">
            <thead>
              <tr>
                <th>Order ID</th>
                <th>Date</th>
                <th>Items &amp; Note</th>
                <th class="text-right">Total</th>
                <th class="text-right">View</th>
              </tr>
            </thead>
            <tbody>${orderRows}</tbody>
          </table>
        </div>

        <h4 style="font-size:13.5px;font-weight:700;color:var(--navy-900);margin-bottom:8px;">Feedback &amp; Promo Notes</h4>
        <div class="notes-list" id="hist-notes-list">${notesHtml}</div>
        <div class="form-row mt-2" style="grid-template-columns:150px 1fr auto;align-items:end;gap:8px;">
          <div class="form-group">
            <label for="inline-note-type">Type</label>
            <select id="inline-note-type">
              <option value="feedback">Feedback</option>
              <option value="promo">Promo Note</option>
            </select>
          </div>
          <div class="form-group">
            <label for="inline-note-text">Quick Add Note</label>
            <input type="text" id="inline-note-text" placeholder="Type feedback or promo message..." />
          </div>
          <button class="btn btn-primary btn-sm" id="inline-note-add" type="button" style="height:37px;">Add</button>
        </div>
      `,
      footerHtml: `<button class="btn btn-outline" type="button" id="hist-close">Close</button>`,
      onMount: (body) => {
        document.getElementById("hist-close").addEventListener("click", closeModal);
        document.getElementById("hist-new-order").addEventListener("click", () => {
          state.posCustomerId = cust.id;
          closeModal();
          navigateTo("pos");
        });
        body.querySelectorAll("[data-hist-receipt]").forEach((btn) => {
          btn.addEventListener("click", () => openReceiptModal(btn.dataset.histReceipt));
        });
        const inlineAdd = () => {
          const type = document.getElementById("inline-note-type").value;
          const text = document.getElementById("inline-note-text").value.trim();
          if (!text) return;
          cust.notes.unshift({ type, text, date: getDateOffset(0).fullLabel });
          logActivity("crm", `Added ${type} note for ${cust.name}`, text.slice(0, 60));
          showToast(`Note added for ${cust.name}.`, "success");
          openCustomerHistoryModal(cust.id);
          renderCRM();
        };
        document.getElementById("inline-note-add").addEventListener("click", inlineAdd);
        document.getElementById("inline-note-text").addEventListener("keydown", (e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            inlineAdd();
          }
        });
      },
    });
  }

  function renderCRM() {
    const container = document.getElementById("view-crm");
    const q = state.crmSearch.trim().toLowerCase();
    const vipCount = state.customers.filter((c) => c.tier === "VIP").length;
    const totalPoints = state.customers.reduce((s, c) => s + c.points, 0);
    const totalLtv = state.customers.reduce((s, c) => s + c.totalSpent, 0);

    const filtered = state.customers.filter((c) => {
      const tierMatch = state.crmTierFilter === "all" || c.tier === state.crmTierFilter;
      const searchMatch =
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.favoriteNote.toLowerCase().includes(q);
      return tierMatch && searchMatch;
    });

    const rows = filtered
      .map(
        (c) => `
          <tr>
            <td>
              <div style="display:flex;align-items:center;gap:10px;">
                <div class="avatar ${c.tier === "VIP" ? "avatar-vip" : ""}">${escapeHtml(getInitials(c.name))}</div>
                <div>
                  <div class="cell-primary">${escapeHtml(c.name)}</div>
                  <div class="cell-sub tabular">${escapeHtml(c.phone)}</div>
                </div>
              </div>
            </td>
            <td style="max-width:230px;">
              <div>${escapeHtml(c.favoriteNote)}</div>
              ${c.notes.length ? `<div class="cell-sub">${c.notes.length} note${c.notes.length === 1 ? "" : "s"} saved</div>` : ""}
            </td>
            <td>
              <span class="badge ${c.tier === "VIP" ? "badge-amber" : "badge-blue"}">${escapeHtml(c.tier)}</span>
            </td>
            <td class="fw-700 tabular">${c.points} pts</td>
            <td class="text-right fw-700 tabular">${formatRp(c.totalSpent)}</td>
            <td class="text-center tabular">${c.orderCount}</td>
            <td class="text-right">
              <div class="cell-actions" style="justify-content:flex-end;">
                <button class="btn btn-outline btn-xs" type="button" data-cust-note="${c.id}">${ICONS.note} Note</button>
                <button class="btn btn-primary btn-xs" type="button" data-cust-hist="${c.id}">View History</button>
              </div>
            </td>
          </tr>`
      )
      .join("");

    container.innerHTML = `
      <div class="kpi-grid">
        <div class="kpi-card">
          <div class="kpi-top">
            <span class="kpi-label">Total Customers</span>
            <span class="kpi-icon kpi-icon-blue">${ICONS.users}</span>
          </div>
          <div class="kpi-value">${state.customers.length}</div>
          <div class="kpi-foot">Active Palembang regulars</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-top">
            <span class="kpi-label">VIP Members</span>
            <span class="kpi-icon kpi-icon-amber">${ICONS.bag}</span>
          </div>
          <div class="kpi-value">${vipCount}</div>
          <div class="kpi-foot">Auto-upgraded at ${formatRp(VIP_SPEND_THRESHOLD)}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-top">
            <span class="kpi-label">Loyalty Points</span>
            <span class="kpi-icon kpi-icon-green">${ICONS.check}</span>
          </div>
          <div class="kpi-value">${totalPoints} pts</div>
          <div class="kpi-foot">1 point per Rp 10.000 spent</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-top">
            <span class="kpi-label">Lifetime Spend</span>
            <span class="kpi-icon kpi-icon-navy">${ICONS.money}</span>
          </div>
          <div class="kpi-value">${formatRp(totalLtv)}</div>
          <div class="kpi-foot">Cumulative CRM orders</div>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <div class="toolbar-left">
            <input type="search" id="crm-search" class="input search-input" placeholder="Search name, phone, favorite..." value="${escapeHtml(state.crmSearch)}" />
            <select id="crm-tier-filter" class="select" style="width:auto;">
              <option value="all" ${state.crmTierFilter === "all" ? "selected" : ""}>All Tiers</option>
              <option value="VIP" ${state.crmTierFilter === "VIP" ? "selected" : ""}>VIP Only</option>
              <option value="Regular" ${state.crmTierFilter === "Regular" ? "selected" : ""}>Regular Only</option>
            </select>
          </div>
          <button class="btn btn-primary btn-sm" id="crm-add-btn" type="button">${ICONS.plus} Add New Customer</button>
        </div>
        <div class="table-wrap">
          <table class="table">
            <thead>
              <tr>
                <th>Customer</th>
                <th>Favorite Note</th>
                <th>Tier</th>
                <th>Points</th>
                <th class="text-right">Total Spent</th>
                <th class="text-center">Orders</th>
                <th class="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              ${rows || `<tr><td colspan="7" class="text-center text-muted" style="padding:24px;">No customers match your filter.</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>
    `;

    const searchEl = document.getElementById("crm-search");
    searchEl.addEventListener("input", (e) => {
      state.crmSearch = e.target.value;
      const pos = e.target.selectionStart;
      renderCRM();
      const refreshed = document.getElementById("crm-search");
      refreshed.focus();
      refreshed.setSelectionRange(pos, pos);
    });

    document.getElementById("crm-tier-filter").addEventListener("change", (e) => {
      state.crmTierFilter = e.target.value;
      renderCRM();
    });

    document.getElementById("crm-add-btn").addEventListener("click", openAddCustomerModal);

    container.querySelectorAll("[data-cust-hist]").forEach((btn) => {
      btn.addEventListener("click", () => openCustomerHistoryModal(btn.dataset.custHist));
    });
    container.querySelectorAll("[data-cust-note]").forEach((btn) => {
      btn.addEventListener("click", () => openAddNoteModal(btn.dataset.custNote));
    });
  }

  // -----------------------------
  // MODULE 5: HRM & Payroll
  // -----------------------------
  function openAddEmployeeModal() {
    openModal({
      title: "Add New Employee",
      bodyHtml: `
        <form id="emp-form" class="form-stack">
          <div class="form-row">
            <div class="form-group">
              <label for="emp-name">Full Name</label>
              <input type="text" id="emp-name" placeholder="e.g. Dedi Kurniawan" required />
            </div>
            <div class="form-group">
              <label for="emp-role">Role / Position</label>
              <input type="text" id="emp-role" placeholder="e.g. Kitchen Assistant" required />
            </div>
          </div>
          <div class="form-row">
            <div class="form-group">
              <label for="emp-salary">Base Salary (Rp)</label>
              <input type="number" id="emp-salary" min="0" step="50000" value="2500000" required />
            </div>
            <div class="form-group">
              <label for="emp-ot-rate">Overtime Rate / hr (Rp)</label>
              <input type="number" id="emp-ot-rate" min="0" step="5000" value="25000" required />
            </div>
          </div>
          <div class="form-row">
            <div class="form-group">
              <label for="emp-ot-hours">Overtime Hours</label>
              <input type="number" id="emp-ot-hours" min="0" step="1" value="0" />
            </div>
            <div class="form-group">
              <label for="emp-att">Attendance Status</label>
              <select id="emp-att">
                <option value="Present">Present</option>
                <option value="Late">Late</option>
                <option value="Absent">Absent</option>
                <option value="Off">Off</option>
              </select>
            </div>
          </div>
          <p id="emp-err" class="form-error hidden"></p>
        </form>
      `,
      footerHtml: `
        <button class="btn btn-outline" type="button" id="emp-cancel">Cancel</button>
        <button class="btn btn-primary" type="button" id="emp-save">${ICONS.plus} Add Employee</button>
      `,
      onMount: () => {
        document.getElementById("emp-cancel").addEventListener("click", closeModal);
        document.getElementById("emp-save").addEventListener("click", () => {
          const name = document.getElementById("emp-name").value.trim();
          const role = document.getElementById("emp-role").value.trim();
          const baseSalary = Math.max(0, Number(document.getElementById("emp-salary").value) || 0);
          const overtimeRate = Math.max(0, Number(document.getElementById("emp-ot-rate").value) || 0);
          const overtimeHours = Math.max(0, Number(document.getElementById("emp-ot-hours").value) || 0);
          const attendance = document.getElementById("emp-att").value;
          const err = document.getElementById("emp-err");

          if (!name || !role || baseSalary <= 0) {
            err.textContent = "Please fill in name, role, and a valid base salary.";
            err.classList.remove("hidden");
            return;
          }

          state.employees.push({
            id: `emp-${state.nextEmpNum++}`,
            name,
            role,
            baseSalary,
            overtimeHours,
            overtimeRate,
            attendance,
            payrollStatus: "Pending",
            paidAt: null,
          });

          logActivity("hrm", `Added employee: ${name}`, `${role} • Base ${formatRp(baseSalary)}`);
          closeModal();
          updateSidebarBadges();
          renderHRM();
          showToast(`Employee "${name}" added.`, "success");
        });
      },
    });
  }

  function openAdjustEmployeeModal(empId) {
    const emp = state.employees.find((e) => e.id === empId);
    if (!emp) return;

    openModal({
      title: `Adjust Overtime & Attendance — ${emp.name}`,
      bodyHtml: `
        <form id="adj-form" class="form-stack">
          <div class="form-row">
            <div class="form-group">
              <label for="adj-att">Attendance Status</label>
              <select id="adj-att">
                <option value="Present" ${emp.attendance === "Present" ? "selected" : ""}>Present</option>
                <option value="Late" ${emp.attendance === "Late" ? "selected" : ""}>Late</option>
                <option value="Absent" ${emp.attendance === "Absent" ? "selected" : ""}>Absent</option>
                <option value="Off" ${emp.attendance === "Off" ? "selected" : ""}>Off</option>
              </select>
            </div>
            <div class="form-group">
              <label for="adj-ot-hours">Overtime Hours</label>
              <input type="number" id="adj-ot-hours" min="0" step="0.5" value="${emp.overtimeHours}" />
            </div>
          </div>
          <div class="form-row">
            <div class="form-group">
              <label for="adj-base">Base Salary (Rp)</label>
              <input type="number" id="adj-base" min="0" step="50000" value="${emp.baseSalary}" />
            </div>
            <div class="form-group">
              <label for="adj-ot-rate">Overtime Rate / hr (Rp)</label>
              <input type="number" id="adj-ot-rate" min="0" step="5000" value="${emp.overtimeRate}" />
            </div>
          </div>
          <div class="loyalty-preview" id="adj-preview"></div>
        </form>
      `,
      footerHtml: `
        <button class="btn btn-outline" type="button" id="adj-cancel">Cancel</button>
        <button class="btn btn-primary" type="button" id="adj-save">Save Changes</button>
      `,
      onMount: () => {
        const baseEl = document.getElementById("adj-base");
        const otEl = document.getElementById("adj-ot-hours");
        const rateEl = document.getElementById("adj-ot-rate");
        const previewEl = document.getElementById("adj-preview");

        function updatePreview() {
          const b = Math.max(0, Number(baseEl.value) || 0);
          const h = Math.max(0, Number(otEl.value) || 0);
          const r = Math.max(0, Number(rateEl.value) || 0);
          const bonus = Math.round(h * r);
          previewEl.innerHTML = `<span>Estimated Pay (Base + ${formatRp(bonus)} OT)</span><strong>${formatRp(b + bonus)}</strong>`;
        }
        [baseEl, otEl, rateEl].forEach((el) => el.addEventListener("input", updatePreview));
        updatePreview();

        document.getElementById("adj-cancel").addEventListener("click", closeModal);
        document.getElementById("adj-save").addEventListener("click", () => {
          emp.attendance = document.getElementById("adj-att").value;
          emp.baseSalary = Math.max(0, Number(baseEl.value) || 0);
          emp.overtimeHours = Math.max(0, Number(otEl.value) || 0);
          emp.overtimeRate = Math.max(0, Number(rateEl.value) || 0);
          logActivity(
            "hrm",
            `Updated ${emp.name}'s payroll record`,
            `Attendance: ${emp.attendance} • Overtime: ${emp.overtimeHours} hrs`
          );
          closeModal();
          updateSidebarBadges();
          renderHRM();
          showToast(`Updated ${emp.name}'s attendance & overtime.`, "success");
        });
      },
    });
  }

  function payEmployee(empId) {
    const emp = state.employees.find((e) => e.id === empId);
    if (!emp) return;
    if (emp.payrollStatus === "Paid") {
      openPayslipModal(emp.id);
      return;
    }

    const totalPay = getEmployeeTotalPay(emp);
    emp.payrollStatus = "Paid";
    emp.paidAt = `${getDateOffset(0).fullLabel}, ${formatNowTime()}`;

    logActivity("payroll", `Payroll paid to ${emp.name}`, `${emp.role} • ${formatRp(totalPay)}`);
    updateSidebarBadges();
    renderHRM();
    showToast(`Paid ${formatRp(totalPay)} to ${emp.name}.`, "success");
    openPayslipModal(emp.id);
  }

  function runAllPendingPayroll() {
    const pending = state.employees.filter((e) => e.payrollStatus === "Pending");
    if (pending.length === 0) {
      showToast("All employees are already marked as Paid.", "info");
      return;
    }

    const paidList = [];
    let grandTotal = 0;
    const stamp = `${getDateOffset(0).fullLabel}, ${formatNowTime()}`;

    pending.forEach((emp) => {
      const total = getEmployeeTotalPay(emp);
      emp.payrollStatus = "Paid";
      emp.paidAt = stamp;
      grandTotal += total;
      paidList.push({
        id: emp.id,
        name: emp.name,
        role: emp.role,
        baseSalary: emp.baseSalary,
        otBonus: emp.overtimeHours * emp.overtimeRate,
        total,
      });
    });

    logActivity(
      "payroll",
      `Batch payroll completed (${paidList.length} staff)`,
      `Total disbursed: ${formatRp(grandTotal)}`
    );

    updateSidebarBadges();
    renderHRM();
    showToast(`Payroll run complete! Disbursed ${formatRp(grandTotal)}.`, "success");

    const rowsHtml = paidList
      .map(
        (p) => `
        <tr>
          <td><div class="cell-primary">${escapeHtml(p.name)}</div><div class="cell-sub">${escapeHtml(p.role)}</div></td>
          <td class="text-right tabular">${formatRp(p.baseSalary)}</td>
          <td class="text-right tabular">${formatRp(p.otBonus)}</td>
          <td class="text-right fw-700 tabular">${formatRp(p.total)}</td>
          <td class="text-right"><button class="btn btn-outline btn-xs" type="button" data-batch-slip="${p.id}">Payslip</button></td>
        </tr>`
      )
      .join("");

    openModal({
      title: "Batch Payroll Summary — Completed",
      size: "lg",
      bodyHtml: `
        <div class="paper-doc">
          <div class="payslip-header">
            <div>
              <h4 style="font-size:18px;font-weight:800;color:var(--navy-900);">Pempek karinga adifiz</h4>
              <p class="cell-sub">Payroll Run Summary &bull; ${escapeHtml(stamp)}</p>
            </div>
            <span class="stamp-paid">ALL PAID</span>
          </div>
          <table class="payslip-table">
            <thead>
              <tr>
                <th>Employee</th>
                <th class="text-right">Base Salary</th>
                <th class="text-right">Overtime Bonus</th>
                <th class="text-right">Total Paid</th>
                <th class="text-right">Slip</th>
              </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>
          <div class="payslip-net">
            <span>TOTAL DISBURSED (${paidList.length} Employees)</span>
            <span>${formatRp(grandTotal)}</span>
          </div>
        </div>
      `,
      footerHtml: `
        <button class="btn btn-outline" type="button" id="batch-print">${ICONS.printer} Print Summary</button>
        <button class="btn btn-primary" type="button" id="batch-close">Done</button>
      `,
      onMount: (body) => {
        document.getElementById("batch-print").addEventListener("click", () => window.print());
        document.getElementById("batch-close").addEventListener("click", closeModal);
        body.querySelectorAll("[data-batch-slip]").forEach((btn) => {
          btn.addEventListener("click", () => openPayslipModal(btn.dataset.batchSlip));
        });
      },
    });
  }

  function openPayslipModal(empId) {
    const emp = state.employees.find((e) => e.id === empId);
    if (!emp) return;

    const otBonus = Math.round(emp.overtimeHours * emp.overtimeRate);
    const totalPay = getEmployeeTotalPay(emp);
    const isPaid = emp.payrollStatus === "Paid";

    openModal({
      title: `Payslip — ${emp.name}`,
      bodyHtml: `
        <div class="paper-doc">
          <div class="payslip-header">
            <div>
              <h4 style="font-size:18px;font-weight:800;color:var(--navy-900);">Pempek karinga adifiz</h4>
              <p class="cell-sub">Official Employee Payslip &bull; Palembang</p>
            </div>
            <span class="${isPaid ? "stamp-paid" : "stamp-pending"}">${isPaid ? "PAID" : "PENDING"}</span>
          </div>

          <div class="paper-meta" style="border-bottom:1px solid var(--border);">
            <div><span class="text-muted">Employee:</span> <strong>${escapeHtml(emp.name)}</strong></div>
            <div><span class="text-muted">Role:</span> <strong>${escapeHtml(emp.role)}</strong></div>
            <div><span class="text-muted">Attendance:</span> <strong>${escapeHtml(emp.attendance)}</strong></div>
            <div><span class="text-muted">Period:</span> <strong>${escapeHtml(new Date().toLocaleDateString("en-GB", { month: "long", year: "numeric" }))}</strong></div>
            ${emp.paidAt ? `<div style="grid-column:1/-1;"><span class="text-muted">Paid On:</span> <strong>${escapeHtml(emp.paidAt)}</strong></div>` : ""}
          </div>

          <table class="payslip-table">
            <thead>
              <tr>
                <th>Earnings Component</th>
                <th>Details</th>
                <th class="text-right">Amount</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td class="fw-600">Base Salary / Wage</td>
                <td>Monthly fixed</td>
                <td class="text-right">${formatRp(emp.baseSalary)}</td>
              </tr>
              <tr>
                <td class="fw-600">Overtime Bonus</td>
                <td>${formatQty(emp.overtimeHours)} hrs &times; ${formatRp(emp.overtimeRate)}</td>
                <td class="text-right">${formatRp(otBonus)}</td>
              </tr>
            </tbody>
          </table>

          <div class="payslip-net">
            <span>NET PAY</span>
            <span>${formatRp(totalPay)}</span>
          </div>

          <div class="paper-footer">
            <p>Demo payslip generated in browser memory &bull; No real bank transfer.</p>
          </div>
        </div>
      `,
      footerHtml: `
        <button class="btn btn-outline" type="button" id="slip-print">${ICONS.printer} Print Payslip</button>
        <button class="btn btn-primary" type="button" id="slip-close">Close</button>
      `,
      onMount: () => {
        document.getElementById("slip-print").addEventListener("click", () => window.print());
        document.getElementById("slip-close").addEventListener("click", closeModal);
      },
    });
  }

  function renderHRM() {
    const container = document.getElementById("view-hrm");
    const pendingTotal = getPendingPayrollTotal();
    const pendingCount = getPendingPayrollCount();
    const paidTotal = state.employees
      .filter((e) => e.payrollStatus === "Paid")
      .reduce((s, e) => s + getEmployeeTotalPay(e), 0);
    const presentCount = state.employees.filter((e) => e.attendance === "Present").length;

    const rows = state.employees
      .map((e) => {
        const otBonus = Math.round(e.overtimeHours * e.overtimeRate);
        const totalPay = getEmployeeTotalPay(e);
        const isPaid = e.payrollStatus === "Paid";

        return `
          <tr>
            <td>
              <div style="display:flex;align-items:center;gap:10px;">
                <div class="avatar">${escapeHtml(getInitials(e.name))}</div>
                <div>
                  <div class="cell-primary">${escapeHtml(e.name)}</div>
                  <div class="cell-sub">${escapeHtml(e.role)}</div>
                </div>
              </div>
            </td>
            <td class="tabular">${formatRp(e.baseSalary)}</td>
            <td class="tabular">
              <div>${formatQty(e.overtimeHours)} hrs</div>
              <div class="cell-sub">+${formatRp(otBonus)}</div>
            </td>
            <td>
              <select class="inline-select" data-att-select="${e.id}" aria-label="Attendance for ${escapeHtml(e.name)}">
                <option value="Present" ${e.attendance === "Present" ? "selected" : ""}>Present</option>
                <option value="Late" ${e.attendance === "Late" ? "selected" : ""}>Late</option>
                <option value="Absent" ${e.attendance === "Absent" ? "selected" : ""}>Absent</option>
                <option value="Off" ${e.attendance === "Off" ? "selected" : ""}>Off</option>
              </select>
            </td>
            <td class="text-right fw-700 tabular">${formatRp(totalPay)}</td>
            <td>
              ${isPaid ? `<span class="badge badge-green">Paid</span>` : `<span class="badge badge-amber">Pending</span>`}
            </td>
            <td class="text-right">
              <div class="cell-actions" style="justify-content:flex-end;">
                <button class="btn btn-outline btn-xs" type="button" data-emp-adj="${e.id}">${ICONS.edit} Adjust</button>
                ${
                  isPaid
                    ? `<button class="btn btn-outline-blue btn-xs" type="button" data-emp-slip="${e.id}">${ICONS.receipt} Payslip</button>`
                    : `<button class="btn btn-success btn-xs" type="button" data-emp-pay="${e.id}">${ICONS.check} Mark Paid</button>`
                }
              </div>
            </td>
          </tr>`;
      })
      .join("");

    container.innerHTML = `
      <div class="kpi-grid">
        <div class="kpi-card">
          <div class="kpi-top">
            <span class="kpi-label">Active Staff</span>
            <span class="kpi-icon kpi-icon-blue">${ICONS.users}</span>
          </div>
          <div class="kpi-value">${state.employees.length}</div>
          <div class="kpi-foot">${presentCount} marked Present today</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-top">
            <span class="kpi-label">Present Today</span>
            <span class="kpi-icon kpi-icon-green">${ICONS.check}</span>
          </div>
          <div class="kpi-value">${presentCount} / ${state.employees.length}</div>
          <div class="kpi-foot">Live attendance dropdown</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-top">
            <span class="kpi-label">Pending Payroll</span>
            <span class="kpi-icon ${pendingCount > 0 ? "kpi-icon-amber" : "kpi-icon-green"}">${ICONS.wallet}</span>
          </div>
          <div class="kpi-value">${formatRp(pendingTotal)}</div>
          <div class="kpi-foot">${pendingCount} pending employee${pendingCount === 1 ? "" : "s"}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-top">
            <span class="kpi-label">Paid Payroll</span>
            <span class="kpi-icon kpi-icon-navy">${ICONS.money}</span>
          </div>
          <div class="kpi-value">${formatRp(paidTotal)}</div>
          <div class="kpi-foot">Disbursed this period</div>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <div>
            <div class="card-title">Employee Attendance &amp; Payroll</div>
            <div class="card-subtitle">Total Pay = Base Salary + (Overtime Hours &times; Overtime Rate)</div>
          </div>
          <div class="toolbar-right">
            <button class="btn btn-outline btn-sm" id="hrm-add-btn" type="button">${ICONS.plus} Add Employee</button>
            <button class="btn btn-success btn-sm" id="hrm-run-btn" type="button" ${pendingCount === 0 ? "disabled" : ""}>
              ${ICONS.wallet} Run Payroll (${pendingCount})
            </button>
          </div>
        </div>
        <div class="table-wrap">
          <table class="table">
            <thead>
              <tr>
                <th>Employee</th>
                <th>Base Salary</th>
                <th>Overtime</th>
                <th>Attendance</th>
                <th class="text-right">Total Pay</th>
                <th>Status</th>
                <th class="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
      </div>
    `;

    document.getElementById("hrm-add-btn").addEventListener("click", openAddEmployeeModal);
    document.getElementById("hrm-run-btn").addEventListener("click", runAllPendingPayroll);

    container.querySelectorAll("[data-att-select]").forEach((sel) => {
      sel.addEventListener("change", (e) => {
        const emp = state.employees.find((x) => x.id === sel.dataset.attSelect);
        if (!emp) return;
        emp.attendance = e.target.value;
        logActivity("hrm", `Attendance updated: ${emp.name}`, `Status changed to ${emp.attendance}`);
        renderHRM();
        showToast(`${emp.name} marked as ${emp.attendance}.`, "info");
      });
    });

    container.querySelectorAll("[data-emp-adj]").forEach((btn) => {
      btn.addEventListener("click", () => openAdjustEmployeeModal(btn.dataset.empAdj));
    });
    container.querySelectorAll("[data-emp-pay]").forEach((btn) => {
      btn.addEventListener("click", () => payEmployee(btn.dataset.empPay));
    });
    container.querySelectorAll("[data-emp-slip]").forEach((btn) => {
      btn.addEventListener("click", () => openPayslipModal(btn.dataset.empSlip));
    });
  }

  // -----------------------------
  // Auth & Shell Event Wiring
  // -----------------------------
  const loginScreen = document.getElementById("login-screen");
  const appShell = document.getElementById("app-shell");
  const loginForm = document.getElementById("login-form");
  const loginUser = document.getElementById("login-username");
  const loginPass = document.getElementById("login-password");
  const loginError = document.getElementById("login-error");

  document.getElementById("fill-demo-btn").addEventListener("click", () => {
    loginUser.value = "admin";
    loginPass.value = "pempek123";
    loginError.classList.add("hidden");
    loginError.textContent = "";
    loginPass.focus();
  });

  loginForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const u = loginUser.value.trim();
    const p = loginPass.value;
    if (u === "admin" && p === "pempek123") {
      state.isAuthenticated = true;
      loginError.classList.add("hidden");
      loginScreen.classList.add("hidden");
      appShell.classList.remove("hidden");
      navigateTo("dashboard");
      showToast("Logged in to Pempek karinga adifiz ERP.", "success");
    } else {
      loginError.textContent = "Invalid credentials. Use admin / pempek123 (or click Fill Demo Login).";
      loginError.classList.remove("hidden");
    }
  });

  document.getElementById("logout-btn").addEventListener("click", () => {
    state.isAuthenticated = false;
    closeModal();
    appShell.classList.add("hidden");
    loginScreen.classList.remove("hidden");
    loginPass.value = "";
    loginError.classList.add("hidden");
  });

  document.getElementById("reset-demo-btn").addEventListener("click", () => {
    const currentView = state.activeView;
    const wasAuth = state.isAuthenticated;
    state = createInitialState();
    state.isAuthenticated = wasAuth;
    state.activeView = currentView;
    closeModal();
    navigateTo(currentView);
    showToast("Demo data reset to initial starter dataset.", "info");
  });

  // Sidebar navigation items
  document.querySelectorAll(".nav-item").forEach((btn) => {
    btn.addEventListener("click", () => navigateTo(btn.dataset.view));
  });

  // Sidebar collapse (desktop) / drawer toggle (mobile)
  document.getElementById("sidebar-toggle").addEventListener("click", () => {
    if (window.innerWidth <= 860) {
      appShell.classList.toggle("mobile-nav-open");
    } else {
      appShell.classList.toggle("sidebar-collapsed");
    }
  });

  document.getElementById("sidebar-backdrop").addEventListener("click", () => {
    appShell.classList.remove("mobile-nav-open");
  });
})();
