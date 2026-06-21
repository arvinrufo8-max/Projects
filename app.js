const G10_CURRENCIES = ["EUR", "JPY", "GBP", "CHF", "CAD", "AUD", "NZD", "SEK", "NOK"];

// Conventional quoting: pairs quoted as BASE/QUOTE. "invert" means the
// Frankfurter API (base USD) value needs to be flipped to 1/rate to match
// market convention (e.g. EUR/USD is USD per EUR, not EUR per USD).
const PAIRS = [
  { symbol: "EUR/USD", currency: "EUR", invert: true },
  { symbol: "GBP/USD", currency: "GBP", invert: true },
  { symbol: "AUD/USD", currency: "AUD", invert: true },
  { symbol: "NZD/USD", currency: "NZD", invert: true },
  { symbol: "USD/JPY", currency: "JPY", invert: false },
  { symbol: "USD/CHF", currency: "CHF", invert: false },
  { symbol: "USD/CAD", currency: "CAD", invert: false },
  { symbol: "USD/SEK", currency: "SEK", invert: false },
  { symbol: "USD/NOK", currency: "NOK", invert: false },
];

const REFRESH_MS = 60_000;
const API_BASE = "https://api.frankfurter.app";

const tableBody = document.getElementById("fx-table-body");
const lastUpdatedEl = document.getElementById("last-updated");
const errorBanner = document.getElementById("error-banner");
const refreshBtn = document.getElementById("refresh-btn");

function toDateStr(d) {
  return d.toISOString().slice(0, 10);
}

async function fetchRates() {
  const symbols = G10_CURRENCIES.join(",");

  const tenDaysAgo = new Date();
  tenDaysAgo.setDate(tenDaysAgo.getDate() - 10);

  const [latestRes, historyRes] = await Promise.all([
    fetch(`${API_BASE}/latest?from=USD&to=${symbols}`),
    fetch(`${API_BASE}/${toDateStr(tenDaysAgo)}..?from=USD&to=${symbols}`),
  ]);

  if (!latestRes.ok || !historyRes.ok) {
    throw new Error("FX data request failed");
  }

  const latest = await latestRes.json();
  const history = await historyRes.json();

  const dates = Object.keys(history.rates).sort();
  const latestDate = latest.date;
  const priorDates = dates.filter((d) => d !== latestDate);
  const priorDate = priorDates[priorDates.length - 1];
  const priorRates = priorDate ? history.rates[priorDate] : null;

  return { latestRates: latest.rates, priorRates, latestDate };
}

function renderRates({ latestRates, priorRates }) {
  tableBody.innerHTML = "";

  for (const pair of PAIRS) {
    const rawLatest = latestRates[pair.currency];
    const rawPrior = priorRates ? priorRates[pair.currency] : null;

    const spot = pair.invert ? 1 / rawLatest : rawLatest;
    const prevClose = rawPrior ? (pair.invert ? 1 / rawPrior : rawPrior) : null;

    const change = prevClose !== null ? spot - prevClose : null;
    const changePct = prevClose !== null ? (change / prevClose) * 100 : null;
    const direction = change === null ? "" : change >= 0 ? "up" : "down";
    const sign = change !== null && change >= 0 ? "+" : "";

    const row = document.createElement("tr");
    row.innerHTML = `
      <td class="pair-name">${pair.symbol}</td>
      <td>${spot.toFixed(4)}</td>
      <td>${prevClose !== null ? prevClose.toFixed(4) : "—"}</td>
      <td class="${direction}">${change !== null ? sign + change.toFixed(4) : "—"}</td>
      <td class="${direction}">${changePct !== null ? sign + changePct.toFixed(2) + "%" : "—"}</td>
    `;
    tableBody.appendChild(row);
  }
}

async function refresh() {
  try {
    errorBanner.classList.add("hidden");
    const data = await fetchRates();
    renderRates(data);
    lastUpdatedEl.textContent = `Last updated: ${new Date().toLocaleTimeString()} (rates as of ${data.latestDate})`;
  } catch (err) {
    errorBanner.textContent = `Failed to load FX rates: ${err.message}`;
    errorBanner.classList.remove("hidden");
  }
}

refreshBtn.addEventListener("click", refresh);
refresh();
setInterval(refresh, REFRESH_MS);
