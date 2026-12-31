const path = require('path');
const fs = require('fs');
const { DatabaseSync } = require('node:sqlite');

const DATA_DIR = path.join(__dirname, 'data');
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

const DB_PATH = path.join(DATA_DIR, 'drilledu.db');
const db = new DatabaseSync(DB_PATH);

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    phone TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS disasters (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    icon TEXT NOT NULL,
    overview TEXT NOT NULL,
    prevention TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS quiz_questions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    question TEXT NOT NULL,
    options_json TEXT NOT NULL,
    answer_index INTEGER NOT NULL,
    explanation TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS quiz_results (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id TEXT,
    score INTEGER NOT NULL,
    total INTEGER NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id)
  );
`);

// Seed disasters if empty
const disasterCount = db.prepare('SELECT COUNT(*) AS c FROM disasters').get().c;
if (disasterCount === 0) {
  const insertDisaster = db.prepare(
    'INSERT INTO disasters (id, name, icon, overview, prevention) VALUES (?, ?, ?, ?, ?)'
  );
  [
    ['flood', 'Flood', '🌊', 'Water overflowing onto normally dry land due to heavy rainfall, rivers, or dam releases.', 'Keep drains clear, avoid building in floodplains, and protect wetlands.'],
    ['earthquake', 'Earthquake', '🌍', 'Sudden shaking of the ground caused by shifting tectonic plates. Drop, Cover, and Hold On.', 'Use earthquake-resistant buildings and secure heavy furniture to walls.'],
    ['fire', 'Fire', '🔥', 'Rapid burning spreading heat, flames, and toxic smoke. Stay low and use stairs only.', 'Check electrical cords, install smoke detectors, and keep fire extinguishers ready.'],
    ['cyclone', 'Cyclone', '🌀', 'Powerful rotating storm bringing strong winds, heavy rain, and coastal storm surges.', 'Protect coastal mangroves, secure roofs, and trim weak tree branches.'],
    ['landslide', 'Landslide', '⛰️', 'Rapid movement of rock, soil, or debris down a steep slope or hillside.', 'Avoid deforestation on slopes, build retaining walls and drainage channels.']
  ].forEach(row => insertDisaster.run(...row));
}

// Seed quiz questions if empty
const quizCount = db.prepare('SELECT COUNT(*) AS c FROM quiz_questions').get().c;
if (quizCount === 0) {
  const insertQ = db.prepare(
    'INSERT INTO quiz_questions (question, options_json, answer_index, explanation) VALUES (?, ?, ?, ?)'
  );
  [
    ['What should you do first during an earthquake?', JSON.stringify(['Run to the nearest elevator', 'Drop, Cover, and Hold On', 'Stand beside a glass window', 'Climb onto the roof immediately']), 1, 'Drop, take cover under a sturdy table, and hold on until shaking stops.'],
    ['During a building fire, how should you exit a smoky room?', JSON.stringify(['Stay low beneath the smoke and use stairs', 'Take the elevator to the ground floor', 'Open all windows and wait inside', 'Run upright through the thickest smoke']), 0, 'Smoke rises, so cleaner air is near the floor. Never use elevators during a fire.'],
    ['Which number is the national emergency helpline?', JSON.stringify(['112', '555', '9999', '1040']), 0, '112 is the single 24x7 national emergency helpline.'],
    ['What should you do if you encounter moving floodwater?', JSON.stringify(['Walk barefoot through it', 'Drive slowly across it', 'Turn around and move to higher ground', 'Wait inside a basement']), 2, 'Even shallow moving water can knock you down or sweep away a vehicle.']
  ].forEach(row => insertQ.run(...row));
}

module.exports = { db, DB_PATH };
