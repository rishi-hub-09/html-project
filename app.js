// All pages read and update this one list of competition results.
const STORAGE_KEY = 'cc-results';

// A few example results make the dashboard useful on first open.
const sampleResults = [
  { team: 'Computer Science', event: 'Code Sprint', category: 'Technology', round: 'Final', points: 30, date: '2026-11-26' },
  { team: 'Mechanical', event: 'Robo Race', category: 'Technology', round: 'Final', points: 25, date: '2026-11-25' },
  { team: 'Electrical', event: 'Circuit Challenge', category: 'Technology', round: 'Final', points: 20, date: '2026-11-24' },
  { team: 'Civil', event: 'Bridge Build', category: 'Engineering', round: 'Semi-final', points: 15, date: '2026-11-22' },
  { team: 'Business Studies', event: 'Case Competition', category: 'Management', round: 'Final', points: 30, date: '2026-11-21' }
];

// Read saved results. Ignore broken records so one bad entry cannot break a page.
function getResults() {
  try {
    const savedText = localStorage.getItem(STORAGE_KEY);
    if (savedText === null) return [...sampleResults];

    const savedResults = JSON.parse(savedText);
    if (!Array.isArray(savedResults)) return [...sampleResults];

    return savedResults.filter(isValidResult).map(result => ({
      team: result.team.trim(),
      event: result.event.trim(),
      category: result.category.trim(),
      round: result.round.trim(),
      points: Number(result.points),
      date: result.date
    }));
  } catch (error) {
    return [...sampleResults];
  }
}

function isValidResult(result) {
  if (!result || typeof result !== 'object') return false;
  const hasText = ['team', 'event', 'category', 'round', 'date']
    .every(field => typeof result[field] === 'string' && result[field].trim() !== '');
  const points = Number(result.points);
  const dateLooksRight = /^\d{4}-\d{2}-\d{2}$/.test(result.date);
  const dateTime = Date.parse(`${result.date}T00:00:00Z`);
  const dateIsReal = dateLooksRight && !Number.isNaN(dateTime) &&
    new Date(dateTime).toISOString().slice(0, 10) === result.date;
  return hasText && Number.isInteger(points) && points >= 0 && points <= 1000 && dateIsReal;
}

function saveResults(results) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(results));
    return true;
  } catch (error) {
    showMessage('The browser could not save this result. Check your storage settings.', true);
    return false;
  }
}

// Escape user-entered text before adding it to a table.
function escapeHTML(value) {
  const characters = {
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  };
  return String(value).replace(/[&<>"']/g, character => characters[character]);
}

function showMessage(message, isError = false) {
  const messageBox = document.querySelector('#message');
  if (!messageBox) return;
  messageBox.textContent = message;
  messageBox.classList.toggle('error', isError);
}

// Add each result's points to the matching department.
function getStandings(results) {
  const teams = [];

  results.forEach(result => {
    const teamName = result.team.trim();
    let team = teams.find(item => item.name.toLowerCase() === teamName.toLowerCase());

    if (!team) {
      team = { name: teamName, points: 0, resultCount: 0, categories: [] };
      teams.push(team);
    }

    team.points += Number(result.points);
    team.resultCount += 1;
    if (!team.categories.includes(result.category)) {
      team.categories.push(result.category);
    }
  });

  return teams.sort((first, second) =>
    second.points - first.points || first.name.localeCompare(second.name));
}

function addRanks(teams) {
  let currentRank = 0;
  return teams.map((team, index) => {
    if (index === 0 || team.points !== teams[index - 1].points) currentRank = index + 1;
    return { ...team, rank: currentRank };
  });
}

function makeTable(rows, headings, emptyMessage) {
  if (rows.length === 0) return `<p class="empty">${emptyMessage}</p>`;

  const headingCells = headings.map(title => `<th>${title}</th>`).join('');
  return `<div class="table-scroll"><table>
    <thead><tr>${headingCells}</tr></thead>
    <tbody>${rows.join('')}</tbody>
  </table></div>`;
}

function formatDate(date) {
  return new Date(`${date}T12:00:00`).toLocaleDateString('en-IN', {
    day: 'numeric', month: 'short', year: 'numeric'
  });
}

function getUniqueValues(results, field) {
  const values = [];
  results.forEach(result => {
    if (!values.includes(result[field])) values.push(result[field]);
  });
  return values.sort();
}

function showCategories(categories) {
  return categories.map(category =>
    `<span class="category-tag">${escapeHTML(category)}</span>`).join(' ');
}

function renderOverview(results) {
  const standings = addRanks(getStandings(results));
  const events = getUniqueValues(results, 'event');
  const totalPoints = results.reduce((sum, result) => sum + result.points, 0);
  const summaryCards = [
    ['Departments', standings.length],
    ['Results recorded', results.length],
    ['Events held', events.length],
    ['Points awarded', totalPoints]
  ];

  document.querySelector('#summary').innerHTML = summaryCards.map(([label, value]) =>
    `<article class="card"><span>${label}</span><strong>${value}</strong></article>`).join('');

  const topTeams = standings.slice(0, 5).map(team =>
    `<tr><td class="place">${team.rank}</td><td>${escapeHTML(team.name)}</td>` +
    `<td>${showCategories(team.categories)}</td>` +
    `<td class="points">${team.points} pts</td></tr>`);

  document.querySelector('#topTeams').innerHTML = makeTable(
    topTeams,
    ['Rank', 'Department', 'Event categories', 'Points'],
    'No results yet. Add the first result from the leaderboard page.'
  );

  const recentResults = [...results]
    .sort((first, second) => second.date.localeCompare(first.date))
    .slice(0, 4)
    .map(result => `<tr><td>${escapeHTML(result.event)}</td>` +
      `<td>${escapeHTML(result.team)}</td><td>${escapeHTML(result.round)}</td>` +
      `<td class="points">+${result.points} pts</td></tr>`);

  document.querySelector('#recent').innerHTML = makeTable(
    recentResults,
    ['Event', 'Department', 'Round', 'Points'],
    'Recent results will appear here after they are added.'
  );
}

function renderLeaderboard(results) {
  const searchText = document.querySelector('#search').value.trim().toLowerCase();
  const categoryFilter = document.querySelector('#categoryFilter');
  const selectedCategory = categoryFilter.value;

  // Keep the chosen category while refreshing the list of available options.
  categoryFilter.innerHTML = '<option value="">All categories</option>' +
    getUniqueValues(results, 'category')
      .map(category => `<option value="${escapeHTML(category)}">${escapeHTML(category)}</option>`)
      .join('');
  categoryFilter.value = selectedCategory;

  const allTeams = addRanks(getStandings(results));
  const matchingTeams = allTeams
    .filter(team => team.name.toLowerCase().includes(searchText))
    .filter(team => !selectedCategory || team.categories.includes(selectedCategory));

  const teamRows = matchingTeams.map(team =>
    `<tr><td class="place">${team.rank}</td><td>${escapeHTML(team.name)}</td>` +
    `<td>${showCategories(team.categories)}</td>` +
    `<td class="points">${team.points}</td><td>${team.resultCount}</td></tr>`);

  document.querySelector('#rankings').innerHTML = makeTable(
    teamRows,
    ['Rank', 'Department', 'Event categories', 'Points', 'Results'],
    'No departments match. Try another search or category.'
  );
}

function renderHistory(results) {
  const roundFilter = document.querySelector('#roundFilter');
  const selectedRound = roundFilter.value;

  roundFilter.innerHTML = '<option value="">All rounds</option>' +
    getUniqueValues(results, 'round')
      .map(round => `<option value="${escapeHTML(round)}">${escapeHTML(round)}</option>`)
      .join('');
  roundFilter.value = selectedRound;

  const resultRows = results.map((result, index) => ({ result, index }))
    .filter(item => !selectedRound || item.result.round === selectedRound)
    .sort((first, second) => second.result.date.localeCompare(first.result.date))
    .map(({ result, index }) => `<tr><td>${escapeHTML(result.event)}</td>` +
      `<td>${escapeHTML(result.team)}</td><td>${escapeHTML(result.category)}</td>` +
      `<td>${escapeHTML(result.round)}</td><td class="points">${result.points}</td>` +
      `<td>${formatDate(result.date)}</td>` +
      `<td><button class="edit-button" type="button" data-edit-index="${index}">Edit</button></td></tr>`);

  document.querySelector('#historyRows').innerHTML = makeTable(
    resultRows,
    ['Event', 'Department', 'Category', 'Round', 'Points', 'Date', 'Action'],
    selectedRound ? 'There are no results in this round yet.' : 'No results have been recorded yet.'
  );
}

function renderPage() {
  const results = getResults();
  const currentPage = document.body.dataset.page;

  if (currentPage === 'overview') renderOverview(results);
  if (currentPage === 'leaderboard') renderLeaderboard(results);
  if (currentPage === 'history') renderHistory(results);
}

function getTodayDate() {
  // Build YYYY-MM-DD using local time, so the date is right in every timezone.
  const now = new Date();
  const localTime = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
  return localTime.toISOString().slice(0, 10);
}

function setDateToToday(dateInput) {
  const today = getTodayDate();
  dateInput.value = today;
  dateInput.max = today;
}

function handleResultForm() {
  const form = document.querySelector('#resultForm');
  if (!form) return;

  setDateToToday(form.elements.date);
  form.addEventListener('input', () => showMessage(''));
  form.addEventListener('submit', event => {
    event.preventDefault();

    const formData = new FormData(form);
    const result = {
      team: formData.get('team').trim(),
      event: formData.get('event').trim(),
      category: formData.get('category'),
      round: formData.get('round'),
      points: Number(formData.get('points')),
      date: formData.get('date')
    };

    if (!isValidResult(result)) {
      showMessage('Check the fields. Points must be a whole number from 0 to 1000.', true);
      return;
    }
    if (result.date > form.elements.date.max) {
      showMessage('Choose today or an earlier date for the result.', true);
      return;
    }

    const results = getResults();
    results.push(result);
    if (!saveResults(results)) return;

    form.reset();
    setDateToToday(form.elements.date);
    showMessage('Result saved. Department rankings are up to date.');
    renderPage();
  });
}

function handleHistoryClear() {
  const clearButton = document.querySelector('#clearHistory');
  if (!clearButton) return;

  clearButton.addEventListener('click', () => {
    const confirmed = confirm('Clear all saved results? The leaderboard will reset too.');
    if (!confirmed) return;

    if (saveResults([])) {
      showMessage('History cleared. The leaderboard has been reset.');
      renderPage();
    }
  });
}

function handleResultEdit() {
  const historyTable = document.querySelector('#historyRows');
  const editDialog = document.querySelector('#editDialog');
  const editForm = document.querySelector('#editForm');
  if (!historyTable || !editDialog || !editForm) return;

  let editingIndex = -1;
  const editMessage = document.querySelector('#editMessage');

  historyTable.addEventListener('click', event => {
    const editButton = event.target.closest('[data-edit-index]');
    if (!editButton) return;

    editingIndex = Number(editButton.dataset.editIndex);
    const result = getResults()[editingIndex];
    if (!result) return;

    editForm.elements.team.value = result.team;
    editForm.elements.event.value = result.event;
    editForm.elements.points.value = result.points;
    editForm.elements.date.max = getTodayDate();
    editForm.elements.date.value = result.date;
    addMissingOption(editForm.elements.category, result.category);
    addMissingOption(editForm.elements.round, result.round);
    editForm.elements.category.value = result.category;
    editForm.elements.round.value = result.round;
    editMessage.textContent = '';
    editMessage.classList.remove('error');
    editDialog.showModal();
  });

  document.querySelector('#closeEdit').addEventListener('click', () => editDialog.close());
  document.querySelector('#cancelEdit').addEventListener('click', () => editDialog.close());
  editForm.addEventListener('submit', event => {
    event.preventDefault();

    const formData = new FormData(editForm);
    const updatedResult = {
      team: formData.get('team').trim(),
      event: formData.get('event').trim(),
      category: formData.get('category'),
      round: formData.get('round'),
      points: Number(formData.get('points')),
      date: formData.get('date')
    };

    if (!isValidResult(updatedResult)) {
      editMessage.textContent = 'Check the fields and enter whole number points from 0 to 1000.';
      editMessage.classList.add('error');
      return;
    }
    if (updatedResult.date > editForm.elements.date.max) {
      editMessage.textContent = 'Choose today or an earlier date for the result.';
      editMessage.classList.add('error');
      return;
    }

    const results = getResults();
    if (!results[editingIndex]) return;
    results[editingIndex] = updatedResult;
    if (!saveResults(results)) return;

    editDialog.close();
    showMessage('Result updated. Department rankings are up to date.');
    renderPage();
  });
}

function addMissingOption(select, value) {
  const optionExists = [...select.options].some(option => option.value === value);
  if (optionExists) return;

  const newOption = document.createElement('option');
  newOption.value = value;
  newOption.textContent = value;
  select.add(newOption);
}

// Connect page controls after the HTML has loaded.
document.addEventListener('DOMContentLoaded', () => {
  handleResultForm();
  handleHistoryClear();
  handleResultEdit();

  document.querySelector('#search')?.addEventListener('input', renderPage);
  document.querySelector('#categoryFilter')?.addEventListener('change', renderPage);
  document.querySelector('#roundFilter')?.addEventListener('change', renderPage);

  renderPage();
});
