const API_BASE = "http://127.0.0.1:5000";

document.addEventListener('DOMContentLoaded', () => {

    const productInput   = document.getElementById('product-url');
    const btnAnalyze     = document.getElementById('btn-analyze');
    const btnSample      = document.getElementById('btn-sample');
    const resultsContainer = document.getElementById('results-container');
    const loadingIndicator = document.getElementById('loading-indicator');

    // Current date in footer
    document.getElementById('current-date').textContent =
        new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });

    // ── Chart instances ────────────────────────────────────────────────────
    let donutChartInstance = null;
    let barChartInstance   = null;
    Chart.defaults.color       = '#94a3b8';
    Chart.defaults.font.family = "'Outfit', sans-serif";
    Chart.defaults.font.size   = 13;

    // ── DOM helpers ────────────────────────────────────────────────────────
    function setEl(id, text)   { const el = document.getElementById(id); if (el) el.textContent = text; }
    function setHTML(id, html) { const el = document.getElementById(id); if (el) el.innerHTML   = html; }

    // ── Counter animation ──────────────────────────────────────────────────
    function animateCounter(el, target) {
        let count = 0;
        const inc = Math.ceil(target / 150);
        const tick = () => {
            count = Math.min(count + inc, target);
            el.textContent = count;
            if (count < target) setTimeout(tick, 8);
        };
        tick();
    }

    // ── Progress bar animation ─────────────────────────────────────────────
    function animateProgressBars() {
        document.querySelectorAll('.progress-bar').forEach(bar => {
            bar.style.width = '0%';
            setTimeout(() => { bar.style.width = bar.getAttribute('data-width'); }, 100);
        });
    }

    // ── Render charts from API data ────────────────────────────────────────
    function renderCharts(chartData) {
        if (donutChartInstance) donutChartInstance.destroy();
        if (barChartInstance)   barChartInstance.destroy();

        // Donut — Return Reason Breakdown
        const donutCtx = document.getElementById('donutChart').getContext('2d');
        donutChartInstance = new Chart(donutCtx, {
            type: 'doughnut',
            data: {
                labels: chartData.donut.labels,
                datasets: [{
                    data: chartData.donut.values,
                    backgroundColor: [
                        'rgba(239,68,68,0.85)', 'rgba(245,158,11,0.85)',
                        'rgba(14,165,233,0.85)', 'rgba(100,116,139,0.6)'
                    ],
                    borderColor: ['#ef4444','#f59e0b','#0ea5e9','#475569'],
                    borderWidth: 2, hoverOffset: 12
                }]
            },
            options: {
                responsive: true, cutout: '65%',
                plugins: {
                    legend: { position: 'bottom', labels: { padding: 15, usePointStyle: true, pointStyle: 'circle' } },
                    tooltip: { callbacks: { label: ctx => ` ${ctx.label}: ${ctx.parsed}% of returns` } }
                },
                animation: { animateScale: true, duration: 1200, easing: 'easeOutQuart' }
            }
        });

        // Bar — Evidence by Platform
        const barCtx = document.getElementById('barChart').getContext('2d');
        const barColors = { Amazon: '#f59e0b', Reddit: '#ef4444', Meesho: '#0ea5e9' };
        const datasets = Object.entries(chartData.bar.datasets).map(([platform, values]) => ({
            label: platform, data: values,
            backgroundColor: barColors[platform] ? barColors[platform].replace(')', ',0.7)').replace('rgb', 'rgba') : 'rgba(139,92,246,0.7)',
            borderColor: barColors[platform] || '#8b5cf6',
            borderWidth: 2, borderRadius: 6
        }));

        barChartInstance = new Chart(barCtx, {
            type: 'bar',
            data: { labels: chartData.bar.labels, datasets },
            options: {
                responsive: true,
                plugins: { legend: { position: 'bottom', labels: { padding: 15, usePointStyle: true } } },
                scales: {
                    x: { grid: { color: 'rgba(255,255,255,0.05)' }, ticks: { color: '#94a3b8' } },
                    y: {
                        grid: { color: 'rgba(255,255,255,0.05)' }, ticks: { color: '#94a3b8' },
                        beginAtZero: true,
                        title: { display: true, text: 'No. of Reviews', color: '#64748b' }
                    }
                },
                animation: { duration: 1200, easing: 'easeOutQuart' }
            }
        });
    }

    // ── Render full dashboard from API response ────────────────────────────
    function renderDashboard(data) {
        const ov = data.overview;

        // Overview section header
        const productNameEl = document.querySelector('.product-name');
        if (productNameEl) productNameEl.textContent = data.product_name;

        // Stat counters
        const counterEls = document.querySelectorAll('.counter');
        const targets = [ov.total_reviews, ov.platforms_analyzed, ov.negative_reviews];
        counterEls.forEach((el, i) => { if (targets[i] !== undefined) animateCounter(el, targets[i]); });

        // Return Risk
        const riskEl = document.querySelector('.stat-value.text-danger');
        if (riskEl) riskEl.textContent = `${ov.return_risk} (${ov.return_risk_pct}%)`;

        // Return reasons — progress bars
        const reasonItems = document.querySelectorAll('.reason-item');
        data.return_reasons.slice(0, reasonItems.length).forEach((reason, i) => {
            const item = reasonItems[i];
            if (!item) return;
            item.querySelector('.reason-name').textContent = reason.reason;
            item.querySelector('.reason-pct').textContent  = reason.percentage + '%';
            item.querySelector('.progress-bar').setAttribute('data-width', reason.percentage + '%');
            item.querySelector('.reason-quote').textContent = `"${reason.sample_quote}"`;
            const ev = reason.evidence;
            item.querySelector('.reason-evidence').innerHTML =
                `<i class="fa-solid fa-star text-warning"></i> Evidence: ` +
                Object.entries(ev).map(([p, n]) => `${p} (${n})`).join(', ');
        });

        // Animate progress bars
        animateProgressBars();

        // Action plan
        const actionItems = document.querySelectorAll('.action-item');
        data.action_plan.slice(0, actionItems.length).forEach((plan, i) => {
            const item = actionItems[i];
            if (!item) return;
            item.querySelector('.target-metric').textContent = `Targets ${plan.targets_pct}% of returns`;
            const ul = item.querySelector('.action-list');
            ul.innerHTML = plan.actions.map(a =>
                `<li><i class="fa-solid fa-arrow-right list-icon"></i> ${a}</li>`
            ).join('');
            const impact = item.querySelector('.impact-estimation');
            impact.innerHTML = `<i class="fa-solid fa-arrow-trend-down text-success"></i> Expected impact: <strong>${plan.expected_impact}</strong>`;
        });

        // Render charts
        renderCharts(data.chart_data);
    }

    // ── Sample Data button ─────────────────────────────────────────────────
    btnSample.addEventListener('click', () => {
        productInput.value = '';
        const sampleUrl = 'https://www.amazon.in/dp/B0CJ7NL9T5';
        let i = 0;
        btnSample.disabled = btnAnalyze.disabled = true;
        resultsContainer.classList.add('hidden');
        resultsContainer.classList.remove('visible');
        loadingIndicator.classList.add('hidden');

        const ticker = setInterval(() => {
            if (i < sampleUrl.length) { productInput.value += sampleUrl[i++]; }
            else { clearInterval(ticker); btnSample.disabled = btnAnalyze.disabled = false; productInput.focus(); }
        }, 15);
    });

    // ── Analyze button ─────────────────────────────────────────────────────
    btnAnalyze.addEventListener('click', async () => {
        const url = productInput.value.trim();
        if (!url) {
            productInput.style.border = '1px solid var(--color-danger)';
            setTimeout(() => { productInput.style.border = ''; }, 1000);
            return;
        }

        // UI: show loader
        resultsContainer.classList.add('hidden');
        resultsContainer.classList.remove('visible');
        loadingIndicator.classList.remove('hidden');
        const steps = document.querySelectorAll('.loading-steps .step');
        steps.forEach(s => s.classList.remove('active'));
        btnAnalyze.disabled = btnSample.disabled = true;
        btnAnalyze.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> Analyzing...';

        // Stagger loading steps for UX
        setTimeout(() => steps[0] && steps[0].classList.add('active'), 400);
        setTimeout(() => steps[1] && steps[1].classList.add('active'), 1000);
        setTimeout(() => steps[2] && steps[2].classList.add('active'), 1800);

        try {
            // Call Python backend
            const response = await fetch(`${API_BASE}/api/analyze`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ url })
            });

            const json = await response.json();

            if (!response.ok || !json.success) {
                throw new Error(json.error || 'Analysis failed. Please try again.');
            }

            // Show results
            loadingIndicator.classList.add('hidden');
            resultsContainer.classList.remove('hidden');
            setTimeout(() => {
                resultsContainer.classList.add('visible');
                renderDashboard(json.data);
            }, 60);

        } catch (err) {
            loadingIndicator.classList.add('hidden');
            alert(`❌ Backend Error: ${err.message}\n\nMake sure the Python server is running:\n  python app.py`);
        } finally {
            btnAnalyze.disabled = btnSample.disabled = false;
            btnAnalyze.innerHTML = '<i class="fa-solid fa-bolt"></i> Analyze Returns';
        }
    });

});
