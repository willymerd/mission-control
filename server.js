const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const https = require('https');

const app = express();
const PORT = 8899;

// File paths
const DATA_FILE = path.join(__dirname, 'mc-data.json');
const ACTIVITY_FILE = path.join(__dirname, 'mc-activity.json');

// Initialize state
let lastRefresh = null;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(__dirname));

// Auto-create files if they don't exist
function initFiles() {
    if (!fs.existsSync(DATA_FILE)) {
        fs.writeFileSync(DATA_FILE, JSON.stringify({}, null, 2));
    }
    if (!fs.existsSync(ACTIVITY_FILE)) {
        fs.writeFileSync(ACTIVITY_FILE, JSON.stringify([], null, 2));
    }
}
initFiles();

/**
 * 1) GET /mc/status
 * Returns server status, uptime, and last refresh time.
 */
app.get('/mc/status', (req, res) => {
    res.json({
        status: "online",
        uptime: Math.floor(process.uptime()),
        lastRefresh: lastRefresh,
        connection: "online"
    });
});

/**
 * 2) GET /mc/data
 * Returns the current dashboard state from mc-data.json.
 */
app.get('/mc/data', (req, res) => {
    try {
        const data = fs.readFileSync(DATA_FILE, 'utf8');
        res.json(JSON.parse(data));
    } catch (err) {
        res.json({});
    }
});

/**
 * 3) POST /mc/data
 * Overwrites mc-data.json and updates lastRefresh.
 */
app.post('/mc/data', (req, res) => {
    try {
        fs.writeFileSync(DATA_FILE, JSON.stringify(req.body, null, 2));
        lastRefresh = new Date().toISOString();
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

/**
 * 4) GET /mc/weather?city=Malang
 * Fetches weather data from wttr.in.
 */
app.get('/mc/weather', (req, res) => {
    const city = req.query.city || 'Malang';
    const url = `https://wttr.in/${city}?format=j1`;

    https.get(url, (response) => {
        let data = '';
        response.on('data', (chunk) => { data += chunk; });
        response.on('end', () => {
            try {
                const json = JSON.parse(data);
                const current = json.current_condition[0];
                res.json({
                    temperature: current.temp_C,
                    condition: current.weatherDesc[0].value,
                    feels_like: current.FeelsLikeC
                });
            } catch (err) {
                res.status(500).json({ error: "Failed to parse weather data" });
            }
        });
    }).on('error', (err) => {
        res.status(500).json({ error: err.message });
    });
});

/**
 * 5) GET /mc/activity
 * Returns the last 50 entries from mc-activity.json.
 */
app.get('/mc/activity', (req, res) => {
    try {
        const data = JSON.parse(fs.readFileSync(ACTIVITY_FILE, 'utf8'));
        res.json(data.slice(-50));
    } catch (err) {
        res.json([]);
    }
});

/**
 * 6) POST /mc/activity
 * Appends a new activity entry with a timestamp.
 */
app.post('/mc/activity', (req, res) => {
    try {
        const data = JSON.parse(fs.readFileSync(ACTIVITY_FILE, 'utf8'));
        const entry = {
            ...req.body,
            timestamp: new Date().toISOString()
        };
        data.push(entry);
        fs.writeFileSync(ACTIVITY_FILE, JSON.stringify(data, null, 2));
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

/**
 * Root route serving mission-control.html or index.html.
 */
app.get('/', (req, res) => {
    const mcHtml = path.join(__dirname, 'mission-control.html');
    const indexHtml = path.join(__dirname, 'index.html');

    if (fs.existsSync(mcHtml)) {
        res.sendFile(mcHtml);
    } else {
        res.sendFile(indexHtml);
    }
});

app.listen(PORT, () => {
    console.log(`Mission Control Engine running at http://localhost:${PORT}`);
});
