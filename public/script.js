let sentimentChartInstance = null;

// ─── Chart Defaults ───────────────────────────────────────────────────────────

function initChartDefaults() {
    Chart.defaults.font.family = "'Outfit', sans-serif";
    Chart.defaults.color = '#6e6e73';
    Chart.defaults.plugins.tooltip.backgroundColor = 'rgba(29, 29, 31, 0.9)';
    Chart.defaults.plugins.tooltip.titleFont.family = "'Outfit', sans-serif";
    Chart.defaults.plugins.tooltip.bodyFont.family = "'Outfit', sans-serif";
    Chart.defaults.plugins.tooltip.padding = 12;
    Chart.defaults.plugins.tooltip.cornerRadius = 8;
}

initChartDefaults();

// ─── URL Parsing ──────────────────────────────────────────────────────────────

// Hoisted to module scope so the regex is compiled once, not on every call
const YOUTUBE_URL_REGEX = /^.*((youtu.be\/)|(v\/)|(\/u\/\w\/)|(embed\/)|(watch\?))\??v?=?([^#&?]*).*/;

function extractVideoId(url) {
    const match = url.match(YOUTUBE_URL_REGEX);
    return (match && match[7].length === 11) ? match[7] : null;
}

// ─── Loader ───────────────────────────────────────────────────────────────────

const loadingTexts = [
    "Decoding audience discourse...",
    "Extracting nuances from thousands of comments...",
    "Identifying key conversational topics...",
    "Measuring sentiment pulse...",
    "Synthesizing an executive summary...",
    "Almost there! Preparing the dashboard..."
];

let loadingInterval = null;

function showLoader() {
    const loader = document.getElementById('loader');
    const loaderText = document.getElementById('loaderText');
    loader.classList.remove('hidden');
    loader.scrollIntoView({ behavior: 'smooth', block: 'center' });

    let textIndex = 0;
    loaderText.textContent = loadingTexts[0];

    loadingInterval = setInterval(() => {
        textIndex = (textIndex + 1) % loadingTexts.length;
        loaderText.style.opacity = 0;
        setTimeout(() => {
            loaderText.textContent = loadingTexts[textIndex];
            loaderText.style.opacity = 1;
        }, 300);
    }, 2000);
}

function hideLoader() {
    if (loadingInterval) {
        clearInterval(loadingInterval);
        loadingInterval = null;
    }
    document.getElementById('loader').classList.add('hidden');
}

// ─── Error Banner ─────────────────────────────────────────────────────────────

function showError(message) {
    const errorEl = document.getElementById('errorMsg');
    errorEl.textContent = message;
    errorEl.classList.remove('hidden');
}

function hideError() {
    document.getElementById('errorMsg').classList.add('hidden');
}

// ─── Results Panel ────────────────────────────────────────────────────────────

function isResultsPanelVisible() {
    return !document.getElementById('resultsPanel').classList.contains('hidden');
}

function showResultsPanel() {
    const panel = document.getElementById('resultsPanel');
    panel.classList.remove('hidden');
    const cards = document.querySelectorAll('.dashboard-grid .card');
    cards.forEach(card => { card.style.animation = ''; });
}

function hideResults() {
    document.getElementById('resultsPanel').classList.add('hidden');
    const cards = document.querySelectorAll('.dashboard-grid .card');
    cards.forEach(card => { card.style.animation = 'none'; });
}

function scrollToResults() {
    setTimeout(() => {
        document.getElementById('resultsPanel').scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 100);
}

// ─── Sub-renderers ────────────────────────────────────────────────────────────

function renderSummary(summary) {
    document.getElementById('aiSummary').textContent = summary || "Summary data unavailable.";
}

function renderTopics(topics) {
    const topicsList = document.getElementById('topicsList');
    topicsList.innerHTML = '';
    // DocumentFragment batches all DOM mutations into a single reflow
    const fragment = document.createDocumentFragment();
    (topics || []).forEach(topic => {
        const li = document.createElement('li');
        li.textContent = topic;
        fragment.appendChild(li);
    });
    topicsList.appendChild(fragment);
}

const ALLOWED_SENTIMENTS = ['positive', 'neutral', 'negative'];

function renderVoices(voices) {
    const voicesList = document.getElementById('voicesList');
    voicesList.innerHTML = '';

    if (!voices || voices.length === 0) {
        voicesList.innerHTML = '<li><p class="voice-text">No representative voices extracted.</p></li>';
        return;
    }

    // DocumentFragment batches all DOM mutations into a single reflow
    const fragment = document.createDocumentFragment();
    voices.forEach(voice => {
        const li = document.createElement('li');
        // Compute once — used for both class whitelist check and class assignment
        const sentimentLower = voice.sentiment.toLowerCase();
        const sentimentClass = ALLOWED_SENTIMENTS.includes(sentimentLower) ? sentimentLower : 'neutral';
        li.className = `voice-item ${sentimentClass}`;

        const indicator = document.createElement('span');
        indicator.className = 'sentiment-indicator';

        const text = document.createElement('p');
        text.className = 'voice-text';
        text.textContent = `"${voice.text}"`;  // textContent prevents XSS from AI-sourced content

        const meta = document.createElement('div');
        meta.className = 'voice-meta';
        meta.textContent = `Sentiment: ${voice.sentiment}`;

        li.appendChild(indicator);
        li.appendChild(text);
        li.appendChild(meta);
        fragment.appendChild(li);
    });
    voicesList.appendChild(fragment);
}

function displayResults(analysis) {
    showResultsPanel();
    renderSummary(analysis.summary);
    renderTopics(analysis.keyTopics);
    renderVoices(analysis.representativeComments);
    renderChart(analysis.sentiment);
    scrollToResults();
}

// ─── Chart ────────────────────────────────────────────────────────────────────

function buildChartColors() {
    const isDarkTheme = document.documentElement.getAttribute('data-theme') === 'dark';
    return {
        positive: '#34c759',
        neutral: isDarkTheme ? '#3a3a3c' : '#e5e5ea',
        negative: '#ff3b30',
    };
}

function buildChartDataset(sentimentData, colors) {
    return {
        data: [
            sentimentData.positive || 0,
            sentimentData.neutral || 0,
            sentimentData.negative || 0,
        ],
        backgroundColor: [colors.positive, colors.neutral, colors.negative],
        borderWidth: 0,
        hoverOffset: 10,
    };
}

// Static chart options hoisted to module scope — allocated once, not on every render
const CHART_OPTIONS = {
    responsive: true,
    maintainAspectRatio: false,
    cutout: '75%',
    layout: { padding: 10 },
    plugins: {
        legend: {
            position: 'bottom',
            labels: {
                usePointStyle: true,
                padding: 20,
                font: { size: 13, weight: 500 },
            },
        },
    },
    animation: {
        animateScale: true,
        animateRotate: true,
        duration: 1200,
        easing: 'easeOutQuart',
    },
};

function renderChart(sentimentData) {
    const ctx = document.getElementById('sentimentChart').getContext('2d');

    if (sentimentChartInstance) {
        sentimentChartInstance.destroy();
    }

    const colors = buildChartColors();

    sentimentChartInstance = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: ['Positive', 'Neutral', 'Negative'],
            datasets: [buildChartDataset(sentimentData, colors)],
        },
        options: CHART_OPTIONS,
    });
}

// ─── Theme Toggle ─────────────────────────────────────────────────────────────

const themeToggleBtn = document.getElementById('themeToggle');
const iconSun = themeToggleBtn.querySelector('.icon-sun');
const iconMoon = themeToggleBtn.querySelector('.icon-moon');

function applyDarkTheme() {
    document.documentElement.setAttribute('data-theme', 'dark');
    localStorage.setItem('theme', 'dark');
    iconSun.classList.add('hidden');
    iconMoon.classList.remove('hidden');
}

function applyLightTheme() {
    document.documentElement.removeAttribute('data-theme');
    localStorage.setItem('theme', 'light');
    iconSun.classList.remove('hidden');
    iconMoon.classList.add('hidden');
}

function handleThemeToggle() {
    const currentlyDark = document.documentElement.getAttribute('data-theme') === 'dark';

    if (currentlyDark) {
        applyLightTheme();
    } else {
        applyDarkTheme();
    }

    if (sentimentChartInstance && isResultsPanelVisible()) {
        const currentData = sentimentChartInstance.data.datasets[0].data;
        renderChart({
            positive: currentData[0],
            neutral: currentData[1],
            negative: currentData[2],
        });
    }
}

// Apply saved or system theme on load
const savedTheme = localStorage.getItem('theme');
if (savedTheme === 'dark' || (!savedTheme && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
    applyDarkTheme();
}

themeToggleBtn.addEventListener('click', handleThemeToggle);

// ─── Analyze Handler ──────────────────────────────────────────────────────────

async function handleAnalyze() {
    const urlInput = document.getElementById('videoUrl').value.trim();
    if (!urlInput) {
        showError("Please enter a valid YouTube URL to begin analysis.");
        return;
    }

    const videoId = extractVideoId(urlInput);
    if (!videoId) {
        showError("We couldn't parse that URL. Please ensure it's a standard YouTube video link.");
        return;
    }

    hideError();
    hideResults();
    showLoader();

    try {
        const response = await fetch('/api/analyze', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ videoId }),
        });

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.error || "An error occurred while distilling the comments.");
        }

        displayResults(result.data.analysis);
    } catch (err) {
        showError(err.message);
    } finally {
        hideLoader();
    }
}

document.getElementById('analyzeBtn').addEventListener('click', handleAnalyze);
