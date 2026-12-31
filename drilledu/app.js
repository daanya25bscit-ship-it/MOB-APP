const DRILLS = [
  {
    id: 'earthquake',
    title: 'Earthquake Safety',
    icon: '🌍',
    duration: '2 min',
    steps: [
      'DROP to your hands and knees immediately.',
      'Take COVER under a sturdy desk or table and protect your head and neck.',
      'HOLD ON until the shaking completely stops.',
      'Stay away from glass, windows, and heavy furniture.',
      'After shaking stops, evacuate calmly via stairs (never elevators).'
    ]
  },
  {
    id: 'fire',
    title: 'Fire Evacuation',
    icon: '🔥',
    duration: '3 min',
    steps: [
      'Alert everyone nearby and pull the nearest fire alarm.',
      'Stay low beneath smoke and cover your nose and mouth.',
      'Check doors for heat with the back of your hand before opening.',
      'Use the nearest staircase—never use elevators.',
      'Move to the designated assembly point and stay there.'
    ]
  },
  {
    id: 'flood',
    title: 'Flood Response',
    icon: '🌊',
    duration: '3 min',
    steps: [
      'Move immediately to higher ground or an upper floor.',
      'Avoid walking or driving through moving floodwater.',
      'Turn off electricity at the main breaker if safe to do so.',
      'Keep your emergency go-bag and drinking water close.',
      'Monitor official weather and emergency alerts.'
    ]
  },
  {
    id: 'cyclone',
    title: 'Cyclone / Storm',
    icon: '🌀',
    duration: '2 min',
    steps: [
      'Secure loose outdoor objects and lock all doors and windows.',
      'Move to an interior room away from windows.',
      'Keep flashlights, power bank, and battery radio ready.',
      'Disconnect non-essential electrical appliances.',
      'Stay indoors until officials declare the storm has passed.'
    ]
  }
];

const DEFAULT_KIT = [
  { id: 'water', text: 'Drinking water (3L per person)', checked: false },
  { id: 'food', text: 'Non-perishable snacks & food', checked: false },
  { id: 'firstaid', text: 'First aid kit & prescriptions', checked: false },
  { id: 'flashlight', text: 'Flashlight & extra batteries', checked: false },
  { id: 'powerbank', text: 'Charged phone power bank', checked: false },
  { id: 'whistle', text: 'Emergency whistle', checked: false },
  { id: 'docs', text: 'Copies of ID & important docs', checked: false },
  { id: 'cash', text: 'Emergency cash (small bills)', checked: false },
  { id: 'mask', text: 'Dust masks (N95)', checked: false },
  { id: 'blanket', text: 'Blanket or rain poncho', checked: false }
];

const OFFICIAL_CONTACTS = [
  { name: 'National Emergency', phone: '112' },
  { name: 'Fire & Rescue', phone: '101' },
  { name: 'Ambulance / Medical', phone: '108' },
  { name: 'Police', phone: '100' },
  { name: 'Disaster Management', phone: '1078' }
];

const STORAGE_KEY = 'drilledu_state_v1';

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch (e) {}
  return {
    completedDrills: [],
    kit: DEFAULT_KIT,
    personalContacts: []
  };
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

let state = loadState();
let activeDrill = null;
let activeStepChecks = [];
let timerInterval = null;
let elapsedSeconds = 0;

function showView(viewId) {
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  document.getElementById(`view-${viewId}`).classList.add('active');

  document.querySelectorAll('.nav-btn, .top-nav-link').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.nav === viewId);
  });

  const mainNav = document.getElementById('mainNav');
  if (mainNav) mainNav.classList.remove('open');
  const toggleBtn = document.getElementById('menuToggleBtn');
  if (toggleBtn) toggleBtn.setAttribute('aria-expanded', 'false');

  if (viewId !== 'drill-runner') stopTimer();
  updateDashboard();
}

function updateDashboard() {
  const drillsDone = state.completedDrills.length;
  const drillsTotal = DRILLS.length;
  const kitDone = state.kit.filter(i => i.checked).length;
  const kitTotal = state.kit.length || 1;

  const score = Math.round(((drillsDone / drillsTotal) * 50) + ((kitDone / kitTotal) * 50));

  document.getElementById('readinessScore').textContent = `${score}%`;
  document.getElementById('scoreText').textContent = `${score}%`;
  document.getElementById('scoreRing').style.background =
    `conic-gradient(var(--primary) ${score}%, var(--surface-2) ${score}%)`;

  document.getElementById('homeDrillsMeta').textContent = `${drillsDone} / ${drillsTotal} done`;
  document.getElementById('homeKitMeta').textContent = `${kitDone} / ${state.kit.length} packed`;
  document.getElementById('drillsProgressBadge').textContent = `${drillsDone} / ${drillsTotal}`;
  document.getElementById('kitProgressBadge').textContent = `${kitDone} / ${state.kit.length}`;
  document.getElementById('kitProgressFill').style.width = `${Math.round((kitDone / kitTotal) * 100)}%`;

  const tip = document.getElementById('readinessTip');
  if (score === 100) {
    tip.textContent = 'Excellent! All drills completed and your emergency kit is fully packed.';
  } else if (score >= 50) {
    tip.textContent = 'Good progress! Finish the remaining drills and checklist items.';
  } else {
    tip.textContent = 'Complete a drill and pack your emergency kit to boost your score.';
  }
}

function renderDrills() {
  const list = document.getElementById('drillsList');
  list.innerHTML = '';
  DRILLS.forEach(drill => {
    const done = state.completedDrills.includes(drill.id);
    const card = document.createElement('div');
    card.className = `item-card ${done ? 'item-done' : ''}`;
    card.innerHTML = `
      <div class="item-main">
        <span class="item-icon">${drill.icon}</span>
        <div>
          <div class="item-title">${drill.title}</div>
          <div class="item-sub">${drill.steps.length} steps • ${drill.duration}${done ? ' • Completed' : ''}</div>
        </div>
      </div>
      <button class="btn ${done ? 'btn-secondary' : 'btn-primary'} btn-sm" type="button">
        ${done ? 'Replay' : 'Start'}
      </button>
    `;
    card.querySelector('button').addEventListener('click', () => openDrill(drill.id));
    list.appendChild(card);
  });
}

function openDrill(drillId) {
  activeDrill = DRILLS.find(d => d.id === drillId);
  if (!activeDrill) return;

  activeStepChecks = activeDrill.steps.map(() => false);
  document.getElementById('runnerIcon').textContent = activeDrill.icon;
  document.getElementById('runnerTitle').textContent = activeDrill.title;
  document.getElementById('runnerSubtitle').textContent = `${activeDrill.steps.length} steps • Tap each step when done`;

  renderRunnerSteps();
  startTimer();
  showView('drill-runner');
}

function renderRunnerSteps() {
  const list = document.getElementById('runnerSteps');
  list.innerHTML = '';
  activeDrill.steps.forEach((step, idx) => {
    const li = document.createElement('li');
    li.className = `step-item ${activeStepChecks[idx] ? 'checked' : ''}`;
    li.innerHTML = `
      <input type="checkbox" ${activeStepChecks[idx] ? 'checked' : ''} />
      <span>${step}</span>
    `;
    li.addEventListener('click', (e) => {
      if (e.target.tagName !== 'INPUT') {
        activeStepChecks[idx] = !activeStepChecks[idx];
      } else {
        activeStepChecks[idx] = e.target.checked;
      }
      renderRunnerSteps();
    });
    list.appendChild(li);
  });

  const doneCount = activeStepChecks.filter(Boolean).length;
  const pct = Math.round((doneCount / activeDrill.steps.length) * 100);
  document.getElementById('runnerProgressFill').style.width = `${pct}%`;
}

function startTimer() {
  stopTimer();
  elapsedSeconds = 0;
  document.getElementById('runnerTimer').textContent = '00:00';
  timerInterval = setInterval(() => {
    elapsedSeconds += 1;
    const mins = String(Math.floor(elapsedSeconds / 60)).padStart(2, '0');
    const secs = String(elapsedSeconds % 60).padStart(2, '0');
    document.getElementById('runnerTimer').textContent = `${mins}:${secs}`;
  }, 1000);
}

function stopTimer() {
  if (timerInterval) {
    clearInterval(timerInterval);
    timerInterval = null;
  }
}

function renderChecklist() {
  const list = document.getElementById('checklistItems');
  list.innerHTML = '';
  state.kit.forEach((item, idx) => {
    const card = document.createElement('div');
    card.className = `item-card ${item.checked ? 'item-done' : ''}`;
    card.innerHTML = `
      <label class="check-row ${item.checked ? 'checked' : ''}">
        <input type="checkbox" ${item.checked ? 'checked' : ''} />
        <span>${item.text}</span>
      </label>
      <button class="delete-btn" type="button" aria-label="Remove item">✕</button>
    `;
    card.querySelector('input').addEventListener('change', (e) => {
      state.kit[idx].checked = e.target.checked;
      saveState();
      renderChecklist();
      updateDashboard();
    });
    card.querySelector('.delete-btn').addEventListener('click', () => {
      state.kit.splice(idx, 1);
      saveState();
      renderChecklist();
      updateDashboard();
    });
    list.appendChild(card);
  });
}

function renderContacts() {
  const official = document.getElementById('officialContacts');
  official.innerHTML = '';
  OFFICIAL_CONTACTS.forEach(c => {
    const card = document.createElement('div');
    card.className = 'item-card';
    card.innerHTML = `
      <div>
        <div class="item-title">${c.name}</div>
        <div class="item-sub">${c.phone}</div>
      </div>
      <a class="btn btn-primary btn-sm" href="tel:${c.phone}">Call</a>
    `;
    official.appendChild(card);
  });

  const personal = document.getElementById('personalContacts');
  personal.innerHTML = '';
  if (state.personalContacts.length === 0) {
    personal.innerHTML = `<p class="section-sub">No personal contacts saved yet.</p>`;
    return;
  }
  state.personalContacts.forEach((c, idx) => {
    const card = document.createElement('div');
    card.className = 'item-card';
    card.innerHTML = `
      <div>
        <div class="item-title">${c.name}</div>
        <div class="item-sub">${c.phone}</div>
      </div>
      <div style="display:flex;gap:6px;align-items:center;">
        <a class="btn btn-secondary btn-sm" href="tel:${c.phone}">Call</a>
        <button class="delete-btn" type="button" aria-label="Delete contact">✕</button>
      </div>
    `;
    card.querySelector('.delete-btn').addEventListener('click', () => {
      state.personalContacts.splice(idx, 1);
      saveState();
      renderContacts();
    });
    personal.appendChild(card);
  });
}

// Event Listeners
document.querySelectorAll('[data-nav]').forEach(el => {
  el.addEventListener('click', () => showView(el.dataset.nav));
});

document.getElementById('startQuickDrillBtn').addEventListener('click', () => openDrill('earthquake'));
document.getElementById('backToDrillsBtn').addEventListener('click', () => showView('drills'));

document.getElementById('completeDrillBtn').addEventListener('click', () => {
  if (!activeDrill) return;
  if (!state.completedDrills.includes(activeDrill.id)) {
    state.completedDrills.push(activeDrill.id);
    saveState();
  }
  renderDrills();
  showView('drills');
});

document.getElementById('addKitForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const input = document.getElementById('newKitInput');
  const text = input.value.trim();
  if (!text) return;
  state.kit.push({ id: `custom_${Date.now()}`, text, checked: false });
  input.value = '';
  saveState();
  renderChecklist();
  updateDashboard();
});

document.getElementById('addContactForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const nameInput = document.getElementById('contactName');
  const phoneInput = document.getElementById('contactPhone');
  const name = nameInput.value.trim();
  const phone = phoneInput.value.trim();
  if (!name || !phone) return;
  state.personalContacts.push({ name, phone });
  nameInput.value = '';
  phoneInput.value = '';
  saveState();
  renderContacts();
});

const sosModal = document.getElementById('sosModal');
const openSos = () => sosModal.classList.remove('hidden');
const closeSos = () => sosModal.classList.add('hidden');

document.getElementById('sosHeaderBtn').addEventListener('click', openSos);
document.getElementById('quickSosCard').addEventListener('click', openSos);
document.getElementById('closeSosBtn').addEventListener('click', closeSos);
sosModal.addEventListener('click', (e) => {
  if (e.target === sosModal) closeSos();
});

document.getElementById('copySosBtn').addEventListener('click', async () => {
  const txt = document.getElementById('sosMessageText').value;
  try {
    await navigator.clipboard.writeText(txt);
    document.getElementById('copySosBtn').textContent = 'Copied!';
    setTimeout(() => {
      document.getElementById('copySosBtn').textContent = 'Copy Alert Message';
    }, 1500);
  } catch (e) {
    document.getElementById('sosMessageText').select();
    document.execCommand('copy');
  }
});

// New Navigation Content Data
const SAFETY_TIPS = [
  {
    icon: '🌍',
    title: 'Earthquakes',
    before: 'Secure heavy furniture to walls and identify safe spots under sturdy tables.',
    during: 'Drop, Cover, and Hold On. Stay away from glass, windows, and elevators.',
    after: 'Evacuate damaged buildings using stairs, expect aftershocks, and check for gas leaks.'
  },
  {
    icon: '🔥',
    title: 'Fire Safety',
    before: 'Install smoke detectors, keep an extinguisher nearby, and plan two exit routes.',
    during: 'Alert everyone, crawl low under smoke, test doors for heat, and use stairs only.',
    after: 'Do not re-enter until cleared by firefighters. Seek care for burns or smoke inhalation.'
  },
  {
    icon: '🌊',
    title: 'Floods',
    before: 'Know your nearest high ground and keep IDs and medicines in waterproof bags.',
    during: 'Move to higher ground immediately. Never walk or drive through moving floodwater.',
    after: 'Return only when declared safe, avoid standing water, and boil drinking water.'
  },
  {
    icon: '🌀',
    title: 'Cyclones',
    before: 'Secure loose outdoor items, charge power banks, and store 3 days of water.',
    during: 'Stay indoors in a windowless room and avoid going out during the calm eye.',
    after: 'Wait for the official all-clear and stay away from downed power lines and debris.'
  },
  {
    icon: '⛰️',
    title: 'Landslides',
    before: 'Learn hillside warning signs like new ground cracks or tilting trees.',
    during: 'Evacuate away from the slope toward stable ground; protect your head if trapped.',
    after: 'Stay clear of the slide area due to secondary slides and report blocked roads.'
  }
];

const QUIZ_QUESTIONS = [
  {
    q: 'What should you do first during an earthquake?',
    options: [
      'Run to the nearest elevator',
      'Drop, Cover, and Hold On',
      'Stand beside a glass window',
      'Climb onto the roof immediately'
    ],
    answer: 1,
    explain: 'Drop to your hands and knees, take cover under a sturdy table, and hold on until shaking stops.'
  },
  {
    q: 'During a building fire, how should you exit a smoky room?',
    options: [
      'Stay low beneath the smoke and use stairs',
      'Take the elevator to the ground floor',
      'Open all windows and wait inside',
      'Run upright through the thickest smoke'
    ],
    answer: 0,
    explain: 'Smoke rises, so cleaner air is near the floor. Never use elevators during a fire.'
  },
  {
    q: 'Which number is the national emergency helpline for Police, Fire, and Ambulance?',
    options: ['112', '555', '9999', '1040'],
    answer: 0,
    explain: '112 is the single 24×7 national emergency helpline.'
  },
  {
    q: 'What should you do if you encounter moving floodwater?',
    options: [
      'Walk barefoot through the water',
      'Drive slowly across it',
      'Turn around and move to higher ground',
      'Wait inside a basement'
    ],
    answer: 2,
    explain: 'Even shallow moving water can knock you down or sweep away a vehicle.'
  },
  {
    q: 'What is the safest place to shelter during a strong cyclone?',
    options: [
      'Under a tall tree outdoors',
      'Next to a large glass window',
      'On an open balcony',
      'In a windowless interior room'
    ],
    answer: 3,
    explain: 'An interior room away from windows protects you from broken glass and flying debris.'
  },
  {
    q: 'Which sign can warn of a possible landslide on a hillside?',
    options: [
      'Bright sunny skies',
      'New cracks in the ground or tilting trees',
      'Dry soil and calm wind',
      'A rainbow in the distance'
    ],
    answer: 1,
    explain: 'New ground cracks, tilting trees, and unusual rumbling sounds are key landslide warning signs.'
  }
];

let quizAnswers = {};

function renderTopics() {
  const list = document.getElementById('topicsList');
  if (!list) return;
  list.innerHTML = '';
  DRILLS.forEach(d => {
    const card = document.createElement('div');
    card.className = 'item-card';
    card.innerHTML = `
      <div class="item-main">
        <span class="item-icon">${d.icon}</span>
        <div>
          <div class="item-title">${d.title}</div>
          <div class="item-sub">${d.steps[0]}</div>
        </div>
      </div>
      <button class="btn btn-primary btn-sm" type="button">Practice</button>
    `;
    card.querySelector('button').addEventListener('click', () => openDrill(d.id));
    list.appendChild(card);
  });
}

function renderTips() {
  const list = document.getElementById('tipsList');
  if (!list) return;
  list.innerHTML = '';
  SAFETY_TIPS.forEach(t => {
    const card = document.createElement('div');
    card.className = 'runner-card';
    card.innerHTML = `
      <div class="item-main" style="margin-bottom:10px;">
        <span class="item-icon">${t.icon}</span>
        <div class="item-title" style="font-size:1.05rem;">${t.title}</div>
      </div>
      <div style="display:flex;flex-direction:column;gap:8px;font-size:0.88rem;">
        <div><strong style="color:var(--primary);">Before:</strong> <span style="color:var(--muted);">${t.before}</span></div>
        <div><strong style="color:var(--danger);">During:</strong> <span style="color:var(--muted);">${t.during}</span></div>
        <div><strong style="color:var(--success);">After:</strong> <span style="color:var(--muted);">${t.after}</span></div>
      </div>
    `;
    list.appendChild(card);
  });
}

function renderQuiz() {
  const container = document.getElementById('quizContainer');
  if (!container) return;
  container.innerHTML = '';
  let correct = 0;
  const answeredCount = Object.keys(quizAnswers).length;
  const isComplete = answeredCount === QUIZ_QUESTIONS.length;

  QUIZ_QUESTIONS.forEach((item, qIdx) => {
    if (quizAnswers[qIdx] === item.answer) correct++;
  });

  if (isComplete) {
    const pct = Math.round((correct / QUIZ_QUESTIONS.length) * 100);
    const summary = document.createElement('div');
    summary.className = 'hero-card';
    summary.style.borderLeft = `4px solid ${pct >= 70 ? 'var(--success)' : 'var(--primary)'}`;
    summary.innerHTML = `
      <div class="hero-top" style="margin-bottom:6px;">
        <div>
          <p class="eyebrow">Quiz Complete</p>
          <h3 style="font-size:1.35rem;">Score: ${correct} / ${QUIZ_QUESTIONS.length} (${pct}%)</h3>
        </div>
        <span class="badge">${pct >= 80 ? 'Excellent' : pct >= 50 ? 'Good Job' : 'Keep Practicing'}</span>
      </div>
      <p class="item-sub">Review the correct answers and simple explanations below.</p>
    `;
    container.appendChild(summary);
  }

  const letters = ['A', 'B', 'C', 'D'];
  QUIZ_QUESTIONS.forEach((item, qIdx) => {
    const picked = quizAnswers[qIdx];
    const hasAnswered = picked !== undefined;

    const card = document.createElement('div');
    card.className = 'runner-card';
    card.innerHTML = `<div class="item-title" style="margin-bottom:10px;">${qIdx + 1}. ${item.q}</div>`;

    const opts = document.createElement('div');
    opts.style.display = 'flex';
    opts.style.flexDirection = 'column';
    opts.style.gap = '6px';

    item.options.forEach((opt, oIdx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      let cls = 'btn-secondary';
      if (isComplete || hasAnswered) {
        if (oIdx === item.answer) cls = 'btn-primary';
        else if (picked === oIdx) cls = 'btn-danger';
      }
      btn.className = `btn btn-sm ${cls}`;
      btn.style.justifyContent = 'flex-start';
      btn.style.textAlign = 'left';
      btn.textContent = `${letters[oIdx]}. ${opt}`;
      btn.addEventListener('click', () => {
        quizAnswers[qIdx] = oIdx;
        renderQuiz();
      });
      opts.appendChild(btn);
    });

    card.appendChild(opts);

    if (isComplete || hasAnswered) {
      const note = document.createElement('div');
      note.style.marginTop = '10px';
      note.style.fontSize = '0.84rem';
      note.innerHTML = `
        <div style="font-weight:600;color:${picked === item.answer ? 'var(--success)' : 'var(--danger)'};margin-bottom:2px;">
          ${picked === item.answer ? '✓ Correct' : `✗ Correct Answer: ${letters[item.answer]}. ${item.options[item.answer]}`}
        </div>
        <div style="color:var(--muted);">${item.explain}</div>
      `;
      card.appendChild(note);
    }

    container.appendChild(card);
  });

  document.getElementById('quizScoreBadge').textContent = `${correct} / ${QUIZ_QUESTIONS.length}`;
}

function renderSearch(query = '') {
  const results = document.getElementById('searchResults');
  if (!results) return;
  const q = query.trim().toLowerCase();
  const pool = [
    { icon: '🌊', tag: 'Disaster', title: 'Flood', text: 'A flood happens when water overflows onto normally dry land due to heavy rainfall, overflowing rivers, or dam releases. Move to higher ground and never walk or drive through moving floodwater.', action: () => { window.location.href = 'disaster.html?topic=flood'; } },
    { icon: '🌍', tag: 'Disaster', title: 'Earthquake', text: 'An earthquake is sudden shaking of the ground caused by shifting tectonic plates. Drop, Cover, and Hold On away from glass, windows, and elevators.', action: () => { window.location.href = 'disaster.html?topic=earthquake'; } },
    { icon: '🔥', tag: 'Disaster', title: 'Fire', text: 'A fire spreads heat, flames, and toxic smoke. Stay low beneath smoke, test doors for heat, use stairs only, and evacuate to the assembly point.', action: () => { window.location.href = 'disaster.html?topic=fire'; } },
    { icon: '🌀', tag: 'Disaster', title: 'Cyclone', text: 'A cyclone is a powerful rotating storm bringing strong winds, heavy rain, and coastal storm surges. Lock doors and windows and shelter in an interior room.', action: () => { window.location.href = 'disaster.html?topic=cyclone'; } },
    { icon: '⛰️', tag: 'Disaster', title: 'Landslide', text: 'A landslide happens when rocks, soil, or debris slide rapidly down a hillside. Watch for ground cracks, tilting trees, and move away from the slope.', action: () => { window.location.href = 'disaster.html?topic=landslide'; } },
    ...DRILLS.map(d => ({
      icon: d.icon,
      tag: 'Drill',
      title: `${d.title} Drill`,
      text: d.steps.join(' '),
      action: () => openDrill(d.id)
    })),
    ...SAFETY_TIPS.map(t => ({
      icon: t.icon,
      tag: 'Safety Tip',
      title: `${t.title} Safety Tips`,
      text: `Before: ${t.before} During: ${t.during} After: ${t.after}`,
      action: () => showView('tips')
    })),
    { icon: '🛡️', tag: 'Prevention', title: 'Flood Prevention', text: 'Keep drains clear, avoid building in floodplains, plant trees and protect wetlands.', action: () => { window.location.href = 'disaster.html?topic=flood'; } },
    { icon: '🛡️', tag: 'Prevention', title: 'Earthquake Prevention', text: 'Use earthquake-resistant building codes and secure heavy furniture to walls.', action: () => { window.location.href = 'disaster.html?topic=earthquake'; } },
    { icon: '🛡️', tag: 'Prevention', title: 'Fire Prevention', text: 'Check electrical cords, avoid overloaded sockets, install smoke detectors and extinguishers.', action: () => { window.location.href = 'disaster.html?topic=fire'; } },
    { icon: '🛡️', tag: 'Prevention', title: 'Cyclone Prevention', text: 'Protect coastal mangroves, secure roofs, and trim weak tree branches.', action: () => { window.location.href = 'disaster.html?topic=cyclone'; } },
    { icon: '🛡️', tag: 'Prevention', title: 'Landslide Prevention', text: 'Avoid deforestation on steep slopes, build retaining walls and drainage channels.', action: () => { window.location.href = 'disaster.html?topic=landslide'; } },
    { icon: '🏫', tag: 'Education', title: 'School Safety Drills', text: 'Campus preparedness, evacuation awareness, buddy system, and teacher guidance.', action: () => { window.location.href = 'school-drills.html'; } },
    { icon: '🚨', tag: 'Education', title: 'Emergency Helplines & Resources', text: 'Verified numbers 112, 1078, 101, 108, 100 and NDMA, IMD, NDRF, WHO links.', action: () => { window.location.href = 'emergency.html'; } },
    { icon: '🎒', tag: 'Education', title: 'Emergency Go-Bag Checklist', text: 'Water, food, first aid, flashlight, power bank, whistle, ID copies, cash, masks.', action: () => showView('checklist') }
  ];
  const filtered = q ? pool.filter(p =>
    p.title.toLowerCase().includes(q) ||
    p.text.toLowerCase().includes(q) ||
    p.tag.toLowerCase().includes(q)
  ) : pool;

  const esc = (s) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const highlight = (text) => {
    const safe = esc(text);
    if (!q) return safe;
    const re = new RegExp(`(${q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi');
    return safe.replace(re, '<mark style="background:#dbeafe;color:#1e40af;border-radius:4px;padding:0 2px;">$1</mark>');
  };

  results.innerHTML = '';
  const countEl = document.createElement('p');
  countEl.className = 'item-sub';
  countEl.style.marginBottom = '4px';
  countEl.textContent = q ? `${filtered.length} matching result${filtered.length === 1 ? '' : 's'} for "${query.trim()}"` : `Showing all ${filtered.length} resources`;
  results.appendChild(countEl);

  if (filtered.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'section-sub';
    empty.textContent = `No matching disaster information found for "${query.trim()}". Try searching for flood, earthquake, fire, cyclone, landslide, or 112.`;
    results.appendChild(empty);
    return;
  }
  filtered.forEach(item => {
    const card = document.createElement('div');
    card.className = 'item-card';
    const desc = item.text.length > 130 ? `${item.text.slice(0, 130)}...` : item.text;
    card.innerHTML = `
      <div class="item-main">
        <span class="item-icon">${item.icon}</span>
        <div>
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:2px;">
            <span class="item-title">${highlight(item.title)}</span>
            <span class="badge" style="font-size:0.68rem;padding:2px 7px;">${item.tag}</span>
          </div>
          <div class="item-sub">${highlight(desc)}</div>
        </div>
      </div>
      <button class="btn btn-secondary btn-sm" type="button">Open</button>
    `;
    card.querySelector('button').addEventListener('click', item.action);
    results.appendChild(card);
  });
}

document.getElementById('homeSearchInput')?.addEventListener('input', (e) => {
  const val = e.target.value;
  const searchInput = document.getElementById('searchInput');
  if (searchInput) searchInput.value = val;
  renderSearch(val);
  showView('search');
  if (searchInput) searchInput.focus();
});

document.getElementById('menuToggleBtn')?.addEventListener('click', () => {
  const nav = document.getElementById('mainNav');
  const open = nav.classList.toggle('open');
  document.getElementById('menuToggleBtn').setAttribute('aria-expanded', String(open));
});

document.getElementById('resetQuizBtn')?.addEventListener('click', () => {
  quizAnswers = {};
  renderQuiz();
});

document.getElementById('searchInput')?.addEventListener('input', (e) => {
  renderSearch(e.target.value);
});

// Init
renderDrills();
renderChecklist();
renderContacts();
renderTopics();
renderTips();
renderQuiz();
renderSearch();
updateDashboard();
