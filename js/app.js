(function () {
  "use strict";

  // 2024 Federal Income Tax Brackets (Single filer)
  const TAX_BRACKETS_SINGLE = [
    { min: 0, max: 11600, rate: 0.10 },
    { min: 11600, max: 47150, rate: 0.12 },
    { min: 47150, max: 100525, rate: 0.22 },
    { min: 100525, max: 191950, rate: 0.24 },
    { min: 191950, max: 243725, rate: 0.32 },
    { min: 243725, max: 609350, rate: 0.35 },
    { min: 609350, max: Infinity, rate: 0.37 },
  ];

  // 2024 Federal Income Tax Brackets (Married Filing Jointly)
  const TAX_BRACKETS_MARRIED = [
    { min: 0, max: 23200, rate: 0.10 },
    { min: 23200, max: 94300, rate: 0.12 },
    { min: 94300, max: 201050, rate: 0.22 },
    { min: 201050, max: 383900, rate: 0.24 },
    { min: 383900, max: 487450, rate: 0.32 },
    { min: 487450, max: 731200, rate: 0.35 },
    { min: 731200, max: Infinity, rate: 0.37 },
  ];

  // Standard deductions 2024
  const STANDARD_DEDUCTION = {
    single: 14600,
    married: 29200,
  };

  // FICA rates
  const SOCIAL_SECURITY_RATE = 0.062;
  const MEDICARE_RATE = 0.0145;
  const SOCIAL_SECURITY_WAGE_BASE = 168600;

  function calculateFederalTax(grossAnnual, filingStatus) {
    const deduction = STANDARD_DEDUCTION[filingStatus] || STANDARD_DEDUCTION.single;
    const taxableIncome = Math.max(0, grossAnnual - deduction);
    const brackets = filingStatus === "married" ? TAX_BRACKETS_MARRIED : TAX_BRACKETS_SINGLE;

    let tax = 0;
    for (const bracket of brackets) {
      if (taxableIncome <= bracket.min) break;
      const taxable = Math.min(taxableIncome, bracket.max) - bracket.min;
      tax += taxable * bracket.rate;
    }
    return tax;
  }

  function calculateFICA(grossAnnual) {
    const ssTax = Math.min(grossAnnual, SOCIAL_SECURITY_WAGE_BASE) * SOCIAL_SECURITY_RATE;
    const medicareTax = grossAnnual * MEDICARE_RATE;
    return { ssTax, medicareTax, total: ssTax + medicareTax };
  }

  function calculateEffectiveRate(tax, gross) {
    if (gross === 0) return 0;
    return (tax / gross) * 100;
  }

  function convertHourly(hourlyRate, hoursPerWeek, weeksPerYear) {
    const weeklyGross = hourlyRate * hoursPerWeek;
    const biweeklyGross = weeklyGross * 2;
    const monthlyGross = (weeklyGross * weeksPerYear) / 12;
    const annualGross = weeklyGross * weeksPerYear;
    return { weeklyGross, biweeklyGross, monthlyGross, annualGross };
  }

  function calculateOvertime(hourlyRate, regularHours, overtimeHours, overtimeMultiplier) {
    const regularPay = hourlyRate * Math.min(regularHours, 40);
    const otRate = hourlyRate * overtimeMultiplier;
    const otPay = otRate * overtimeHours;
    return { regularPay, otPay, otRate, totalWeeklyWithOT: regularPay + otPay };
  }

  function fmt(n) {
    return n.toLocaleString("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function fmtPct(n) {
    return n.toFixed(2) + "%";
  }

  function setEl(id, value) {
    const el = document.getElementById(id);
    if (el) el.textContent = value;
  }

  function showEl(id, show) {
    const el = document.getElementById(id);
    if (el) el.style.display = show ? "" : "none";
  }

  function setError(fieldId, msgId, message) {
    const field = document.getElementById(fieldId);
    const msg = document.getElementById(msgId);
    if (field) field.classList.toggle("input-error", !!message);
    if (msg) {
      msg.textContent = message || "";
      msg.style.display = message ? "block" : "none";
    }
  }

  function clearErrors() {
    document.querySelectorAll(".input-error").forEach((el) => el.classList.remove("input-error"));
    document.querySelectorAll(".error-msg").forEach((el) => {
      el.textContent = "";
      el.style.display = "none";
    });
  }

  function validateForm(data) {
    let valid = true;
    clearErrors();

    if (!data.hourlyRate || isNaN(data.hourlyRate) || data.hourlyRate <= 0 || data.hourlyRate > 10000) {
      setError("hourlyRate", "hourlyRateError", "Enter a valid hourly rate (0.01 – 10,000).");
      valid = false;
    }

    if (!data.hoursPerWeek || isNaN(data.hoursPerWeek) || data.hoursPerWeek < 1 || data.hoursPerWeek > 168) {
      setError("hoursPerWeek", "hoursPerWeekError", "Enter hours per week (1 – 168).");
      valid = false;
    }

    if (!data.weeksPerYear || isNaN(data.weeksPerYear) || data.weeksPerYear < 1 || data.weeksPerYear > 52) {
      setError("weeksPerYear", "weeksPerYearError", "Enter weeks per year (1 – 52).");
      valid = false;
    }

    if (data.includeOvertime) {
      if (isNaN(data.overtimeHours) || data.overtimeHours < 0 || data.overtimeHours > 80) {
        setError("overtimeHours", "overtimeHoursError", "Enter overtime hours per week (0 – 80).");
        valid = false;
      }
      if (isNaN(data.overtimeMultiplier) || data.overtimeMultiplier < 1 || data.overtimeMultiplier > 5) {
        setError("overtimeMultiplier", "overtimeMultiplierError", "Multiplier must be between 1 and 5.");
        valid = false;
      }
    }

    return valid;
  }

  function getFormData() {
    return {
      hourlyRate: parseFloat(document.getElementById("hourlyRate").value),
      hoursPerWeek: parseFloat(document.getElementById("hoursPerWeek").value),
      weeksPerYear: parseFloat(document.getElementById("weeksPerYear").value),
      filingStatus: document.getElementById("filingStatus").value,
      includeOvertime: document.getElementById("includeOvertime").checked,
      overtimeHours: parseFloat(document.getElementById("overtimeHours").value) || 0,
      overtimeMultiplier: parseFloat(document.getElementById("overtimeMultiplier").value) || 1.5,
      includeTax: document.getElementById("includeTax").checked,
    };
  }

  function renderResults(data) {
    const base = convertHourly(data.hourlyRate, data.hoursPerWeek, data.weeksPerYear);

    // Base salary results
    setEl("resHourlyRate", fmt(data.hourlyRate));
    setEl("resHoursPerWeek", data.hoursPerWeek + " hrs");
    setEl("resWeeksPerYear", data.weeksPerYear + " wks");
    setEl("resWeekly", fmt(base.weeklyGross));
    setEl("resBiweekly", fmt(base.biweeklyGross));
    setEl("resMonthly", fmt(base.monthlyGross));
    setEl("resAnnual", fmt(base.annualGross));

    // Overtime section
    if (data.includeOvertime && data.overtimeHours > 0) {
      const ot = calculateOvertime(data.hourlyRate, data.hoursPerWeek, data.overtimeHours, data.overtimeMultiplier);
      const annualWithOT = ot.totalWeeklyWithOT * data.weeksPerYear;
      const monthlyWithOT = annualWithOT / 12;
      const biweeklyWithOT = ot.totalWeeklyWithOT * 2;

      setEl("resOTRate", fmt(ot.otRate) + "/hr");
      setEl("resOTHours", data.overtimeHours + " hrs/wk");
      setEl("resOTWeeklyPay", fmt(ot.otPay));
      setEl("resOTWeeklyTotal", fmt(ot.totalWeeklyWithOT));
      setEl("resOTBiweekly", fmt(biweeklyWithOT));
      setEl("resOTMonthly", fmt(monthlyWithOT));
      setEl("resOTAnnual", fmt(annualWithOT));
      showEl("overtimeResults", true);
    } else {
      showEl("overtimeResults", false);
    }

    // Tax section
    if (data.includeTax) {
      const grossForTax = data.includeOvertime && data.overtimeHours > 0
        ? calculateOvertime(data.hourlyRate, data.hoursPerWeek, data.overtimeHours, data.overtimeMultiplier).totalWeeklyWithOT * data.weeksPerYear
        : base.annualGross;

      const federalTax = calculateFederalTax(grossForTax, data.filingStatus);
      const fica = calculateFICA(grossForTax);
      const totalTax = federalTax + fica.total;
      const netAnnual = grossForTax - totalTax;
      const effectiveRate = calculateEffectiveRate(totalTax, grossForTax);

      setEl("taxGrossAnnual", fmt(grossForTax));
      setEl("taxFederal", fmt(federalTax));
      setEl("taxSocialSecurity", fmt(fica.ssTax));
      setEl("taxMedicare", fmt(fica.medicareTax));
      setEl("taxTotalWithheld", fmt(totalTax));
      setEl("taxNetAnnual", fmt(netAnnual));
      setEl("taxNetMonthly", fmt(netAnnual / 12));
      setEl("taxNetBiweekly", fmt(netAnnual / 26));
      setEl("taxNetWeekly", fmt(netAnnual / data.weeksPerYear));
      setEl("taxEffectiveRate", fmtPct(effectiveRate));

      // Marginal rate display
      const brackets = data.filingStatus === "married" ? TAX_BRACKETS_MARRIED : TAX_BRACKETS_SINGLE;
      const deduction = STANDARD_DEDUCTION[data.filingStatus] || STANDARD_DEDUCTION.single;
      const taxableIncome = Math.max(0, grossForTax - deduction);
      let marginalRate = 0.10;
      for (const b of brackets) {
        if (taxableIncome > b.min) marginalRate = b.rate;
      }
      setEl("taxMarginalRate", fmtPct(marginalRate * 100));

      showEl("taxResults", true);
    } else {
      showEl("taxResults", false);
    }

    // Show results panel
    const resultsEl = document.getElementById("results");
    if (resultsEl) {
      resultsEl.style.display = "block";
      resultsEl.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  function bindOvertimeToggle() {
    const toggle = document.getElementById("includeOvertime");
    const section = document.getElementById("overtimeInputs");
    if (!toggle || !section) return;

    function update() {
      section.style.display = toggle.checked ? "block" : "none";
    }

    toggle.addEventListener("change", update);
    update();
  }

  function bindTaxToggle() {
    const toggle = document.getElementById("includeTax");
    const section = document.getElementById("taxInputs");
    if (!toggle || !section) return;

    function update() {
      section.style.display = toggle.checked ? "block" : "none";
    }

    toggle.addEventListener("change", update);
    update();
  }

  function bindResetButton() {
    const btn = document.getElementById("resetBtn");
    if (!btn) return;
    btn.addEventListener("click", function () {
      document.getElementById("converterForm").reset();
      clearErrors();
      const resultsEl = document.getElementById("results");
      if (resultsEl) resultsEl.style.display = "none";
      showEl("overtimeResults", false);
      showEl("taxResults", false);
      // Re-sync toggles
      document.getElementById("overtimeInputs").style.display = "none";
      document.getElementById("taxInputs").style.display = "none";
      document.getElementById("hoursPerWeek").value = "40";
      document.getElementById("weeksPerYear").value = "52";
      document.getElementById("overtimeMultiplier").value = "1.5";
    });
  }

  function bindForm() {
    const form = document.getElementById("converterForm");
    if (!form) return;

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      const data = getFormData();
      if (validateForm(data)) {
        renderResults(data);
      }
    });

    // Live validation on blur
    ["hourlyRate", "hoursPerWeek", "weeksPerYear", "overtimeHours", "overtimeMultiplier"].forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener("blur", function () {
        const data = getFormData();
        validateForm(data);
      });
      el.addEventListener("input", function () {
        const errorId = id + "Error";
        setError(id, errorId, "");
      });
    });
  }

  function bindCopyButton() {
    const btn = document.getElementById("copyResultsBtn");
    if (!btn) return;
    btn.addEventListener("click", function () {
      const rows = [
        ["Period", "Gross Pay"],
        ["Hourly", document.getElementById("resHourlyRate")?.textContent || ""],
        ["Weekly", document.getElementById("resWeekly")?.textContent || ""],
        ["Biweekly", document.getElementById("resBiweekly")?.textContent || ""],
        ["Monthly", document.getElementById("resMonthly")?.textContent || ""],
        ["Annual", document.getElementById("resAnnual")?.textContent || ""],
      ];

      const netWeekly = document.getElementById("taxNetWeekly");
      if (netWeekly && netWeekly.textContent) {
        rows.push(["", ""]);
        rows.push(["Period", "Net Pay (After Tax)"]);
        rows.push(["Weekly (Net)", document.getElementById("taxNetWeekly")?.textContent || ""]);
        rows.push(["Biweekly (Net)", document.getElementById("taxNetBiweekly")?.textContent || ""]);
        rows.push(["Monthly (Net)", document.getElementById("taxNetMonthly")?.textContent || ""]);
        rows.push(["Annual (Net)", document.getElementById("taxNetAnnual")?.textContent || ""]);
      }

      const text = rows.map((r) => r.join("\t")).join("\n");

      navigator.clipboard.writeText(text).then(function () {
        const orig = btn.textContent;
        btn.textContent = "Copied!";
        btn.disabled = true;
        setTimeout(function () {
          btn.textContent = orig;
          btn.disabled = false;
        }, 2000);
      }).catch(function () {
        // Fallback
        const ta = document.createElement("textarea");
        ta.value = text;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
        btn.textContent = "Copied!";
        setTimeout(function () { btn.textContent = "Copy Results"; }, 2000);
      });
    });
  }

  // Preset hourly rates quick-fill
  function bindPresets() {
    document.querySelectorAll("[data-preset-rate]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const rate = btn.getAttribute("data-preset-rate");
        const hourlyInput = document.getElementById("hourlyRate");
        if (hourlyInput) {
          hourlyInput.value = rate;
          hourlyInput.dispatchEvent(new Event("input"));
          hourlyInput.focus();
        }
      });
    });
  }

  // Comparison mode: compare two rates side by side
  function bindCompareMode() {
    const btn = document.getElementById("addCompareBtn");
    const compareSection = document.getElementById("compareSection");
    const compareForm = document.getElementById("compareForm");
    const compareResults = document.getElementById("compareResults");

    if (!btn) return;

    btn.addEventListener("click", function () {
      if (compareSection) {
        const isHidden = compareSection.style.display === "none" || compareSection.style.display === "";
        compareSection.style.display = isHidden ? "block" : "none";
        btn.textContent = isHidden ? "Hide Comparison" : "Compare Two Rates";
      }
    });

    if (!compareForm) return;

    compareForm.addEventListener("submit", function (e) {
      e.preventDefault();

      const rate1 = parseFloat(document.getElementById("hourlyRate").value);
      const rate2 = parseFloat(document.getElementById("compareRate").value);
      const hours = parseFloat(document.getElementById("hoursPerWeek").value) || 40;
      const weeks = parseFloat(document.getElementById("weeksPerYear").value) || 52;
      const filingStatus = document.getElementById("filingStatus").value;

      if (isNaN(rate1) || rate1 <= 0) {
        alert("Please enter a valid primary hourly rate first.");
        return;
      }
      if (isNaN(rate2) || rate2 <= 0) {
        setError("compareRate", "compareRateError", "Enter a valid hourly rate to compare.");
        return;
      }
      setError("compareRate", "compareRateError", "");

      const b1 = convertHourly(rate1, hours, weeks);
      const b2 = convertHourly(rate2, hours, weeks);

      const tax1 = calculateFederalTax(b1.annualGross, filingStatus);
      const fica1 = calculateFICA(b1.annualGross);
      const net1 = b1.annualGross - tax1 - fica1.total;

      const tax2 = calculateFederalTax(b2.annualGross, filingStatus);
      const fica2 = calculateFICA(b2.annualGross);
      const net2 = b2.annualGross - tax2 - fica2.total;

      const diffGross = b2.annualGross - b1.annualGross;
      const diffNet = net2 - net1;

      setEl("cmpRate1", fmt(rate1) + "/hr");
      setEl("cmpRate2", fmt(rate2) + "/hr");
      setEl("cmpAnnual1", fmt(b1.annualGross));
      setEl("cmpAnnual2", fmt(b2.annualGross));
      setEl("cmpNet1", fmt(net1));
      setEl("cmpNet2", fmt(net2));
      setEl("cmpDiffGross", (diffGross >= 0 ? "+" : "") + fmt(diffGross));
      setEl("cmpDiffNet", (diffNet >= 0 ? "+" : "") + fmt(diffNet));

      const diffGrossEl = document.getElementById("cmpDiffGross");
      const diffNetEl = document.getElementById("cmpDiffNet");
      if (diffGrossEl) diffGrossEl.className = "cmp-diff " + (diffGross >= 0 ? "positive" : "negative");
      if (diffNetEl) diffNetEl.className = "cmp-diff " + (diffNet >= 0 ? "positive" : "negative");

      if (compareResults) compareResults.style.display = "block";
    });
  }

  function init() {
    bindOvertimeToggle();
    bindTaxToggle();
    bindForm();
    bindResetButton();
    bindCopyButton();
    bindPresets();
    bindCompareMode();

    // Set defaults
    const hoursInput = document.getElementById("hoursPerWeek");
    if (hoursInput && !hoursInput.value) hoursInput.value = "40";

    const weeksInput = document.getElementById("weeksPerYear");
    if (weeksInput && !weeksInput.value) weeksInput.value = "52";

    const otMultInput = document.getElementById("overtimeMultiplier");
    if (otMultInput && !otMultInput.value) otMultInput.value = "1.5";
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();