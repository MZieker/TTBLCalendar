const GAMES_DATA_URL = "games.json";
const TABLE_DATA_URL = "table.json";
const OWN_TEAM_NAME = "Borussia Düsseldorf";
const THEME_STORAGE_KEY = "theme";

const WEEKDAY_NAMES = [
  "Sonntag", "Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag"
];

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function parseGameDate(datum, uhrzeit) {
  const [day, month, year] = datum.split(".").map(Number);
  const [hour, minute] = uhrzeit.split(":").map(Number);
  return new Date(year, month - 1, day, hour, minute);
}

async function loadGames() {
  const response = await fetch(GAMES_DATA_URL, { cache: "no-store" });
  if (!response.ok) {
    throw new Error(`games.json konnte nicht geladen werden (Status ${response.status})`);
  }
  const rawGames = await response.json();
  return rawGames
    .map((game) => ({ ...game, dateObj: parseGameDate(game.datum, game.uhrzeit) }))
    .sort((a, b) => a.dateObj - b.dateObj);
}

async function loadTable() {
  const response = await fetch(TABLE_DATA_URL, { cache: "no-store" });
  if (!response.ok) {
    throw new Error(`table.json konnte nicht geladen werden (Status ${response.status})`);
  }
  const rawTable = await response.json();
  return rawTable.slice().sort((a, b) => a.platz - b.platz);
}

function formatOptional(value) {
  return value === undefined || value === null ? "–" : value;
}

function formatEinzel(team) {
  if (team.einzel_gewonnen === undefined || team.einzel_verloren === undefined) return "–";
  return `${team.einzel_gewonnen}:${team.einzel_verloren}`;
}

function formatDifferenz(value) {
  if (value === undefined || value === null) return "–";
  return value > 0 ? `+${value}` : String(value);
}

function renderTable(table) {
  const body = document.getElementById("standings-body");
  body.innerHTML = "";

  table.forEach((team) => {
    const row = document.createElement("tr");
    const isOwnTeam = team.name === OWN_TEAM_NAME;
    if (isOwnTeam) row.classList.add("is-own-team");

    const platz = isOwnTeam
      ? `<span class="rank-badge">${escapeHtml(team.platz)}</span>`
      : escapeHtml(team.platz);

    row.innerHTML = `
      <td>${platz}</td>
      <td>${escapeHtml(team.name)}</td>
      <td>${formatOptional(team.spiele)}</td>
      <td>${formatOptional(team.siege)}</td>
      <td>${formatOptional(team.niederlagen)}</td>
      <td>${formatEinzel(team)}</td>
      <td>${formatDifferenz(team.satzdifferenz)}</td>
      <td>${formatOptional(team.punkte)}</td>
    `;

    body.appendChild(row);
  });
}

function renderGames(games) {
  const container = document.getElementById("games-list");
  const now = new Date();
  const nextGame = games.find((g) => g.dateObj >= now);

  container.innerHTML = "";

  games.forEach((game) => {
    const isNext = Boolean(nextGame) && game === nextGame;
    const card = document.createElement("article");
    card.className = `game-card ${game.heimspiel ? "is-home" : "is-away"}`;
    if (isNext) card.classList.add("is-next");
    if (game.dateObj < now) card.classList.add("is-past");

    const day = String(game.dateObj.getDate()).padStart(2, "0");
    const month = String(game.dateObj.getMonth() + 1).padStart(2, "0");
    const year = game.dateObj.getFullYear();
    const weekday = WEEKDAY_NAMES[game.dateObj.getDay()];
    const typeLabel = game.heimspiel ? "Heim" : "Auswärts";
    const meta = [`${weekday}, ${game.uhrzeit} Uhr`];
    if (game.heimspiel) meta.push(game.ort);

    card.innerHTML = `
      <div class="game-date">
        <span class="day">${day}.${month}.</span>
        <span class="year">${year}</span>
      </div>
      <div class="game-details">
        <h3 class="game-opponent">${escapeHtml(game.gegner)}</h3>
        <p class="game-meta">${meta.map(escapeHtml).join(" · ")}</p>
      </div>
      <span class="type-badge">${typeLabel}</span>
    `;
    if (isNext) card.setAttribute("aria-label", `Nächstes Spiel: ${typeLabel}spiel gegen ${game.gegner}`);

    container.appendChild(card);
  });
}

let heroGame;

function renderHero(nextGame) {
  if (nextGame === heroGame) return;
  heroGame = nextGame;

  const titleEl = document.getElementById("countdown-title");
  const typeEl = document.getElementById("next-type");
  const matchupEl = document.getElementById("next-matchup");
  const metaEl = document.getElementById("next-meta");

  if (!nextGame) {
    titleEl.textContent = "Saison beendet";
    typeEl.hidden = true;
    metaEl.hidden = true;
    matchupEl.textContent = "Aktuell sind keine weiteren Spiele geplant.";
    return;
  }

  titleEl.textContent = "Nächstes Spiel";
  typeEl.hidden = false;
  typeEl.textContent = nextGame.heimspiel ? "Heimspiel" : "Auswärtsspiel";
  typeEl.classList.toggle("is-away", !nextGame.heimspiel);

  const opponent = escapeHtml(nextGame.gegner);
  const own = escapeHtml(OWN_TEAM_NAME);
  const vs = '<span class="vs">vs.</span>';
  matchupEl.innerHTML = nextGame.heimspiel
    ? `${own} ${vs} ${opponent}`
    : `${opponent} ${vs} ${own}`;

  const weekday = WEEKDAY_NAMES[nextGame.dateObj.getDay()];
  document.getElementById("next-date").textContent = `${weekday}, ${nextGame.datum}`;
  document.getElementById("next-time").textContent = `${nextGame.uhrzeit} Uhr`;
  document.getElementById("next-venue").textContent = nextGame.heimspiel ? nextGame.ort : "";
  document.getElementById("next-venue-item").hidden = !nextGame.heimspiel;
  metaEl.hidden = false;
}

function updateCountdown(games) {
  const now = new Date();
  const nextGame = games.find((g) => g.dateObj >= now);
  renderHero(nextGame);

  const daysEl = document.getElementById("cd-days");
  const hoursEl = document.getElementById("cd-hours");
  const minutesEl = document.getElementById("cd-minutes");
  const secondsEl = document.getElementById("cd-seconds");

  if (!nextGame) {
    daysEl.textContent = "--";
    hoursEl.textContent = "--";
    minutesEl.textContent = "--";
    secondsEl.textContent = "--";
    return;
  }

  const diff = nextGame.dateObj - now;
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const minutes = Math.floor((diff / (1000 * 60)) % 60);
  const seconds = Math.floor((diff / 1000) % 60);

  daysEl.textContent = String(days).padStart(2, "0");
  hoursEl.textContent = String(hours).padStart(2, "0");
  minutesEl.textContent = String(minutes).padStart(2, "0");
  secondsEl.textContent = String(seconds).padStart(2, "0");
}

function getStoredTheme() {
  try {
    return localStorage.getItem(THEME_STORAGE_KEY);
  } catch (error) {
    return null;
  }
}

function storeTheme(theme) {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch (error) {
    // localStorage nicht verfügbar – Einstellung gilt nur für diese Sitzung.
  }
}

function applyTheme(theme) {
  const isDark = theme === "dark";
  const root = document.documentElement;

  if (isDark) {
    root.setAttribute("data-theme", "dark");
  } else {
    root.removeAttribute("data-theme");
  }

  const toggle = document.getElementById("theme-toggle");
  if (!toggle) return;

  // Die Icons (Mond/Sonne) schaltet style.css über data-theme um.
  toggle.setAttribute("aria-pressed", String(isDark));
  toggle.setAttribute("aria-label", isDark ? "Light Mode einschalten" : "Dark Mode einschalten");
}

function initTheme() {
  const prefersDark =
    window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
  const currentTheme = getStoredTheme() || (prefersDark ? "dark" : "light");
  applyTheme(currentTheme);

  const toggle = document.getElementById("theme-toggle");
  if (!toggle) return;

  toggle.addEventListener("click", () => {
    const nextTheme =
      document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
    applyTheme(nextTheme);
    storeTheme(nextTheme);
  });
}

async function initGames() {
  try {
    const games = await loadGames();
    renderGames(games);
    updateCountdown(games);
    setInterval(() => updateCountdown(games), 1000);
  } catch (error) {
    console.error(error);
    document.getElementById("games-list").innerHTML =
      "<p class=\"load-error\">Die Spieldaten konnten nicht geladen werden.</p>";
    document.getElementById("countdown-title").textContent = "Fehler beim Laden";
    document.getElementById("next-matchup").textContent =
      "Die Spieldaten konnten nicht geladen werden.";
  }
}

async function initTable() {
  try {
    const table = await loadTable();
    renderTable(table);
  } catch (error) {
    console.error(error);
    document.getElementById("standings-body").innerHTML = "";
    document.querySelector(".table-scroll").innerHTML =
      "<p class=\"load-error\">Die Tabelle konnte nicht geladen werden.</p>";
  }
}

initTheme();
initGames();
initTable();
