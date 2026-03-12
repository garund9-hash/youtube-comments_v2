let sentimentChartInstance = null;

// Chart.js defaults for gorgeous UI
Chart.defaults.font.family = "'Outfit', sans-serif";
Chart.defaults.color = '#6e6e73';
Chart.defaults.plugins.tooltip.backgroundColor = 'rgba(29, 29, 31, 0.9)';
Chart.defaults.plugins.tooltip.titleFont.family = "'Outfit', sans-serif";
Chart.defaults.plugins.tooltip.bodyFont.family = "'Outfit', sans-serif";
Chart.defaults.plugins.tooltip.padding = 12;
Chart.defaults.plugins.tooltip.cornerRadius = 8;

document.getElementById('analyzeBtn').addEventListener('click', async () => {
    const urlInput = document.getElementById('videoUrl').value.trim();
    if (!urlInput) {
        showError("Please enter a valid YouTube URL to begin analysis.");
        return;
    }

    const videoId = extractVideoID(urlInput);
    if (!videoId) {
        showError("We couldn't parse that URL. Please ensure it's a standard YouTube video link.");
        return;
    }

    // Reset UI
    hideError();
    hideResults();
    showLoader();

    try {
        const response = await fetch('/api/analyze', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ videoId })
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
});

function extractVideoID(url) {
    const regExp = /^.*((youtu.be\/)|(v\/)|(\/u\/\w\/)|(embed\/)|(watch\?))\??v?=?([^#&?]*).*/;
    const match = url.match(regExp);
    return (match && match[7].length == 11) ? match[7] : false;
}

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
    // Scroll slightly to focus on loader
    loader.scrollIntoView({ behavior: 'smooth', block: 'center' });

    let textIndex = 0;
    loaderText.textContent = loadingTexts[0];
    
    // Cycle through loading texts every 2 seconds
    loadingInterval = setInterval(() => {
        textIndex = (textIndex + 1) % loadingTexts.length;
        loaderText.style.opacity = 0;
        setTimeout(() => {
            loaderText.textContent = loadingTexts[textIndex];
            loaderText.style.opacity = 1;
        }, 300); // match transition speed if any
    }, 2000);
}

function hideLoader() {
    if (loadingInterval) {
        clearInterval(loadingInterval);
        loadingInterval = null;
    }
    document.getElementById('loader').classList.add('hidden');
}

// Theme Toggle Logic
const themeToggleBtn = document.getElementById('themeToggle');
const iconSun = themeToggleBtn.querySelector('.icon-sun');
const iconMoon = themeToggleBtn.querySelector('.icon-moon');

// Check local storage for theme preference
const savedTheme = localStorage.getItem('theme');
if (savedTheme === 'dark' || (!savedTheme && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
    document.documentElement.setAttribute('data-theme', 'dark');
    iconSun.classList.add('hidden');
    iconMoon.classList.remove('hidden');
}

themeToggleBtn.addEventListener('click', () => {
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    
    if (isDark) {
        document.documentElement.removeAttribute('data-theme');
        localStorage.setItem('theme', 'light');
        iconSun.classList.remove('hidden');
        iconMoon.classList.add('hidden');
    } else {
        document.documentElement.setAttribute('data-theme', 'dark');
        localStorage.setItem('theme', 'dark');
        iconSun.classList.add('hidden');
        iconMoon.classList.remove('hidden');
    }

    // Re-render chart if active to update colors
    if (sentimentChartInstance && !document.getElementById('resultsPanel').classList.contains('hidden')) {
        // Redraw chart with new colors
        const currentData = sentimentChartInstance.data.datasets[0].data;
        renderChart({
            positive: currentData[0],
            neutral: currentData[1],
            negative: currentData[2]
        });
    }
});

function showError(msg) {
    const errorEl = document.getElementById('errorMsg');
    errorEl.textContent = msg;
    errorEl.classList.remove('hidden');
}

function hideError() {
    document.getElementById('errorMsg').classList.add('hidden');
}

function hideResults() {
    document.getElementById('resultsPanel').classList.add('hidden');
    // Remove stagger classes briefly to reset animation
    const cards = document.querySelectorAll('.dashboard-grid .card');
    cards.forEach(card => card.style.animation = 'none');
}

function displayResults(analysis) {
    const panel = document.getElementById('resultsPanel');
    panel.classList.remove('hidden');
    
    // Trigger CSS animation reflow
    const cards = document.querySelectorAll('.dashboard-grid .card');
    cards.forEach((card, index) => {
        card.style.animation = ''; // restores stylesheet animation
    });

    // Display summary
    document.getElementById('aiSummary').textContent = analysis.summary || "Summary data unavailable.";

    // Display topics
    const topicsList = document.getElementById('topicsList');
    topicsList.innerHTML = '';
    const topics = analysis.keyTopics || [];
    topics.forEach(topic => {
        const li = document.createElement('li');
        li.textContent = topic;
        topicsList.appendChild(li);
    });

    // Display Chart
    renderChart(analysis.sentiment);
    
    // Display Representative Voices
    const voicesList = document.getElementById('voicesList');
    voicesList.innerHTML = '';
    const voices = analysis.representativeComments || [];
    if (voices.length > 0) {
        voices.forEach(voice => {
            const li = document.createElement('li');
            li.className = `voice-item ${voice.sentiment.toLowerCase()}`;
            li.innerHTML = `
                <span class="sentiment-indicator"></span>
                <p class="voice-text">"${voice.text}"</p>
                <div class="voice-meta">Sentiment: ${voice.sentiment}</div>
            `;
            voicesList.appendChild(li);
        });
    } else {
        voicesList.innerHTML = '<li><p class="voice-text">No representative voices extracted.</p></li>';
    }

    // Smooth scroll to results
    setTimeout(() => {
        panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 100);
}

function renderChart(sentimentData) {
    const ctx = document.getElementById('sentimentChart').getContext('2d');
    
    if (sentimentChartInstance) {
        sentimentChartInstance.destroy();
    }

    // Modern gorgeous colors
    const positiveColor = '#34c759'; // vibrant green
    const neutralColor = document.documentElement.getAttribute('data-theme') === 'dark' ? '#3a3a3c' : '#e5e5ea'; 
    const negativeColor = '#ff3b30'; // vibrant red

    const config = {
        type: 'doughnut',
        data: {
            labels: ['Positive', 'Neutral', 'Negative'],
            datasets: [{
                data: [
                    sentimentData.positive || 0,
                    sentimentData.neutral || 0,
                    sentimentData.negative || 0
                ],
                backgroundColor: [
                    positiveColor,
                    neutralColor,
                    negativeColor
                ],
                borderWidth: 0,
                hoverOffset: 10
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: '75%', // Thinner elegant ring
            layout: {
                padding: 10
            },
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: {
                        usePointStyle: true,
                        padding: 20,
                        font: {
                            size: 13,
                            weight: 500
                        }
                    }
                }
            },
            animation: {
                animateScale: true,
                animateRotate: true,
                duration: 1200,
                easing: 'easeOutQuart'
            }
        }
    };

    sentimentChartInstance = new Chart(ctx, config);
}
