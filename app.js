// ==================== State Management ====================
const STATE = {
    holdings: JSON.parse(localStorage.getItem('etf_holdings') || '[]'),
    news: JSON.parse(localStorage.getItem('etf_news') || '[]'),
    reports: JSON.parse(localStorage.getItem('etf_reports') || '[]'),
    apiConfig: JSON.parse(localStorage.getItem('etf_api_config') || 'null') || {
        provider: 'deepseek',
        baseUrl: 'https://api.deepseek.com/v1',
        apiKey: '',
        model: 'deepseek-chat'
    },
    currentPage: 'dashboard'
};

// ==================== Initialization ====================
document.addEventListener('DOMContentLoaded', () => {
    initNavigation();
    initForms();
    updateDashboard();
    updateHoldingsTable();
    renderNews();
    renderReportHistory();
    loadApiConfig();
    updateApiStatus();
    updateDateDisplay();
});

function updateDateDisplay() {
    const now = new Date();
    const options = { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' };
    document.getElementById('dateDisplay').textContent = now.toLocaleDateString('zh-CN', options);
}

// ==================== Navigation ====================
function initNavigation() {
    document.querySelectorAll('.nav-item').forEach(item => {
        item.addEventListener('click', () => {
            const page = item.dataset.page;
            navigateTo(page);
        });
    });

    document.getElementById('menuToggle').addEventListener('click', () => {
        document.getElementById('sidebar').classList.toggle('open');
    });

    document.addEventListener('click', (e) => {
        const sidebar = document.getElementById('sidebar');
        const toggle = document.getElementById('menuToggle');
        if (!sidebar.contains(e.target) && !toggle.contains(e.target)) {
            sidebar.classList.remove('open');
        }
    });
}

function navigateTo(page) {
    STATE.currentPage = page;

    document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
    document.querySelector(`[data-page="${page}"]`).classList.add('active');

    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    document.getElementById(`page-${page}`).classList.add('active');

    const titles = {
        dashboard: '仪表盘',
        portfolio: '我的持仓',
        news: '市场资讯',
        report: '洞察报告',
        settings: '设置'
    };
    document.getElementById('pageTitle').textContent = titles[page] || '';

    document.getElementById('sidebar').classList.remove('open');
}

// ==================== Forms ====================
function initForms() {
    document.getElementById('addHoldingForm').addEventListener('submit', (e) => {
        e.preventDefault();
        addHolding();
    });

    document.getElementById('editHoldingForm').addEventListener('submit', (e) => {
        e.preventDefault();
        saveEditHolding();
    });

    document.getElementById('addNewsForm').addEventListener('submit', (e) => {
        e.preventDefault();
        addManualNews();
    });
}

// ==================== Holdings Management ====================
function addHolding() {
    const holding = {
        id: Date.now().toString(),
        market: document.getElementById('market').value,
        code: document.getElementById('etfCode').value.trim(),
        name: document.getElementById('etfName').value.trim(),
        sector: document.getElementById('etfSector').value.trim(),
        amount: parseFloat(document.getElementById('amount').value),
        avgPrice: document.getElementById('avgPrice').value ? parseFloat(document.getElementById('avgPrice').value) : null,
        note: document.getElementById('note').value.trim(),
        addedAt: new Date().toISOString()
    };

    STATE.holdings.push(holding);
    saveHoldings();
    document.getElementById('addHoldingForm').reset();
    updateHoldingsTable();
    updateDashboard();
    showToast('持仓添加成功', 'success');
}

function quickAdd(market, code, name, sector) {
    document.getElementById('market').value = market;
    document.getElementById('etfCode').value = code;
    document.getElementById('etfName').value = name;
    document.getElementById('etfSector').value = sector;
    document.getElementById('amount').focus();
    showToast('已填入信息，请输入持仓金额', 'info');
}

function editHolding(id) {
    const holding = STATE.holdings.find(h => h.id === id);
    if (!holding) return;

    document.getElementById('editId').value = holding.id;
    document.getElementById('editMarket').value = holding.market;
    document.getElementById('editCode').value = holding.code;
    document.getElementById('editName').value = holding.name;
    document.getElementById('editSector').value = holding.sector || '';
    document.getElementById('editAmount').value = holding.amount;
    document.getElementById('editAvgPrice').value = holding.avgPrice || '';
    document.getElementById('editNote').value = holding.note || '';

    document.getElementById('editModal').classList.add('show');
}

function closeEditModal() {
    document.getElementById('editModal').classList.remove('show');
}

function saveEditHolding() {
    const id = document.getElementById('editId').value;
    const idx = STATE.holdings.findIndex(h => h.id === id);
    if (idx === -1) return;

    STATE.holdings[idx] = {
        ...STATE.holdings[idx],
        market: document.getElementById('editMarket').value,
        code: document.getElementById('editCode').value.trim(),
        name: document.getElementById('editName').value.trim(),
        sector: document.getElementById('editSector').value.trim(),
        amount: parseFloat(document.getElementById('editAmount').value),
        avgPrice: document.getElementById('editAvgPrice').value ? parseFloat(document.getElementById('editAvgPrice').value) : null,
        note: document.getElementById('editNote').value.trim()
    };

    saveHoldings();
    closeEditModal();
    updateHoldingsTable();
    updateDashboard();
    showToast('持仓更新成功', 'success');
}

function deleteHolding(id) {
    if (!confirm('确定删除此持仓？')) return;
    STATE.holdings = STATE.holdings.filter(h => h.id !== id);
    saveHoldings();
    updateHoldingsTable();
    updateDashboard();
    showToast('持仓已删除', 'info');
}

function saveHoldings() {
    localStorage.setItem('etf_holdings', JSON.stringify(STATE.holdings));
}

function updateHoldingsTable() {
    const body = document.getElementById('holdingsBody');
    const noData = document.getElementById('noHoldings');
    const table = document.getElementById('holdingsTable');

    if (STATE.holdings.length === 0) {
        table.style.display = 'none';
        noData.style.display = 'block';
        return;
    }

    table.style.display = 'table';
    noData.style.display = 'none';

    body.innerHTML = STATE.holdings.map(h => `
        <tr>
            <td><span class="market-badge ${getMarketClass(h.market)}">${h.market}</span></td>
            <td>${h.code}</td>
            <td><strong>${h.name}</strong></td>
            <td>${h.sector || '-'}</td>
            <td>¥${formatNumber(h.amount)}</td>
            <td>${h.avgPrice ? h.avgPrice.toFixed(3) : '-'}</td>
            <td>${h.note || '-'}</td>
            <td class="actions">
                <button class="edit-btn" onclick="editHolding('${h.id}')"><i class="fas fa-edit"></i></button>
                <button class="delete-btn" onclick="deleteHolding('${h.id}')"><i class="fas fa-trash"></i></button>
            </td>
        </tr>
    `).join('');
}

// ==================== Dashboard ====================
function updateDashboard() {
    const total = STATE.holdings.reduce((s, h) => s + h.amount, 0);
    const markets = [...new Set(STATE.holdings.map(h => h.market))];
    const lastReport = STATE.reports.length > 0
        ? new Date(STATE.reports[STATE.reports.length - 1].date).toLocaleDateString('zh-CN')
        : '暂无';

    document.getElementById('totalValue').textContent = `¥${formatNumber(total)}`;
    document.getElementById('holdingCount').textContent = STATE.holdings.length;
    document.getElementById('marketCount').textContent = markets.length;
    document.getElementById('lastReport').textContent = lastReport;

    renderPortfolioOverview(total);
    renderMarketDistribution(total, markets);
}

function renderPortfolioOverview(total) {
    const container = document.getElementById('portfolioOverview');
    if (STATE.holdings.length === 0) {
        container.innerHTML = '<div class="empty-state"><i class="fas fa-plus-circle"></i><p>暂无持仓，点击"管理持仓"添加</p></div>';
        return;
    }

    const sorted = [...STATE.holdings].sort((a, b) => b.amount - a.amount).slice(0, 8);
    container.innerHTML = sorted.map(h => {
        const pct = total > 0 ? (h.amount / total * 100) : 0;
        return `
            <div class="holding-row">
                <span class="market-badge ${getMarketClass(h.market)}" style="min-width:36px;text-align:center;">${h.market}</span>
                <span style="min-width:120px;font-weight:500;">${h.name}</span>
                <div class="holding-bar-container">
                    <div class="holding-bar">
                        <div class="holding-bar-fill" style="width:${pct}%"></div>
                    </div>
                </div>
                <span style="min-width:90px;text-align:right;font-weight:600;">¥${formatNumber(h.amount)}</span>
                <span style="min-width:50px;text-align:right;color:var(--text-secondary);font-size:0.8rem;">${pct.toFixed(1)}%</span>
            </div>
        `;
    }).join('');
}

function renderMarketDistribution(total, markets) {
    const container = document.getElementById('marketDistribution');
    if (STATE.holdings.length === 0) {
        container.innerHTML = '<div class="empty-state"><i class="fas fa-chart-pie"></i><p>添加持仓后显示</p></div>';
        return;
    }

    const marketData = {};
    STATE.holdings.forEach(h => {
        marketData[h.market] = (marketData[h.market] || 0) + h.amount;
    });

    container.innerHTML = Object.entries(marketData).map(([market, amount]) => {
        const pct = total > 0 ? (amount / total * 100) : 0;
        const cls = getMarketClass(market).replace('-stock', '');
        return `
            <div class="dist-item">
                <span class="market-badge ${getMarketClass(market)}">${market}</span>
                <span style="flex:1;margin-left:12px;">¥${formatNumber(amount)}</span>
                <span style="font-weight:600;">${pct.toFixed(1)}%</span>
                <div class="dist-bar">
                    <div class="dist-bar-fill ${getMarketClass(market).replace('-stock','-stock')}" style="width:${pct}%"></div>
                </div>
            </div>
        `;
    }).join('');
}

// ==================== News Management ====================
function addManualNews() {
    const newsItem = {
        id: Date.now().toString(),
        category: document.getElementById('newsCategory').value,
        title: document.getElementById('newsTitle').value.trim(),
        content: document.getElementById('newsContent').value.trim(),
        sentiment: document.getElementById('newsSentiment').value,
        related: document.getElementById('newsRelated').value.trim(),
        source: '手动添加',
        date: new Date().toISOString()
    };

    STATE.news.unshift(newsItem);
    saveNews();
    renderNews();
    document.getElementById('addNewsForm').reset();
    showToast('资讯添加成功', 'success');
}

function deleteNews(id) {
    STATE.news = STATE.news.filter(n => n.id !== id);
    saveNews();
    renderNews();
}

function saveNews() {
    localStorage.setItem('etf_news', JSON.stringify(STATE.news));
}

function renderNews(filter = 'all') {
    const container = document.getElementById('newsList');
    let news = STATE.news;

    if (filter !== 'all') {
        if (filter === '持仓相关') {
            const sectors = STATE.holdings.map(h => h.sector).filter(Boolean);
            const names = STATE.holdings.map(h => h.name);
            news = news.filter(n => {
                const text = n.title + n.content + (n.related || '');
                return sectors.some(s => text.includes(s)) || names.some(nm => text.includes(nm));
            });
        } else {
            news = news.filter(n => n.category === filter);
        }
    }

    if (news.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-newspaper"></i>
                <p>${STATE.news.length === 0 ? '点击"获取最新资讯"按钮加载市场新闻' : '该分类下暂无资讯'}</p>
                ${STATE.news.length === 0 ? '<p class="hint">需要在设置中配置 API Key</p>' : ''}
            </div>`;
        return;
    }

    container.innerHTML = news.map(n => {
        const sentimentLabel = { positive: '利好 📈', neutral: '中性 ➡️', negative: '利空 📉' };
        return `
            <div class="news-item">
                <div class="news-item-header">
                    <span class="news-category ${n.category}">${n.category}</span>
                    <span class="news-sentiment ${n.sentiment}">${sentimentLabel[n.sentiment] || '中性'}</span>
                    ${n.related ? `<span style="font-size:0.75rem;color:var(--text-secondary);">相关: ${n.related}</span>` : ''}
                </div>
                <div class="news-title">${n.title}</div>
                <div class="news-body">${n.content}</div>
                <div class="news-meta">
                    <span>${n.source || '未知来源'}</span>
                    <span>${new Date(n.date).toLocaleString('zh-CN')}</span>
                    <button class="delete-news" onclick="deleteNews('${n.id}')" title="删除"><i class="fas fa-times"></i></button>
                </div>
            </div>
        `;
    }).join('');
}

function filterNews() {
    const filter = document.getElementById('newsFilter').value;
    renderNews(filter);
}

// ==================== API Communication ====================
async function callLLM(messages, onStream) {
    const config = STATE.apiConfig;
    if (!config.apiKey) {
        showToast('请先在设置中配置 API Key', 'error');
        navigateTo('settings');
        throw new Error('API Key not configured');
    }

    const url = `${config.baseUrl}/chat/completions`;

    const body = {
        model: config.model,
        messages,
        temperature: 0.7,
        max_tokens: 4096,
        stream: !!onStream
    };

    const response = await fetch(url, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${config.apiKey}`
        },
        body: JSON.stringify(body)
    });

    if (!response.ok) {
        const errText = await response.text();
        throw new Error(`API 请求失败 (${response.status}): ${errText}`);
    }

    if (onStream) {
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let fullContent = '';

        while (true) {
            const { done, value } = await reader.read();
            if (done) break;

            const chunk = decoder.decode(value, { stream: true });
            const lines = chunk.split('\n').filter(l => l.startsWith('data: '));

            for (const line of lines) {
                const data = line.slice(6).trim();
                if (data === '[DONE]') continue;
                try {
                    const parsed = JSON.parse(data);
                    const delta = parsed.choices?.[0]?.delta?.content || '';
                    if (delta) {
                        fullContent += delta;
                        onStream(fullContent);
                    }
                } catch {}
            }
        }
        return fullContent;
    } else {
        const data = await response.json();
        return data.choices?.[0]?.message?.content || '';
    }
}

// ==================== Fetch News ====================
async function fetchNews() {
    const config = STATE.apiConfig;
    if (!config.apiKey) {
        showToast('请先在设置中配置 API Key', 'error');
        navigateTo('settings');
        return;
    }

    const loadingEl = document.getElementById('newsLoading');
    loadingEl.style.display = 'block';

    const holdingsInfo = STATE.holdings.length > 0
        ? `用户当前持仓: ${STATE.holdings.map(h => `${h.name}(${h.code}, ${h.market}, ${h.sector || '未分类'})`).join(', ')}`
        : '用户暂无持仓';

    const prompt = `你是一个专业的金融市场分析师。请根据你的知识，提供最近的市场资讯和重大事件。

${holdingsInfo}

请提供以下类别的 10-15 条最新重要资讯（注意覆盖 A股、港股、美股三大市场）：

1. A股市场：政策面、资金面、板块热点
2. 港股市场：南向资金、科技股动态、恒生指数相关
3. 美股市场：美联储政策、科技巨头、特朗普相关政策言论（关税、黄金、美元等）
4. 宏观政策：全球央行动态、地缘政治、大宗商品

${STATE.holdings.length > 0 ? '5. 与用户持仓相关的具体资讯' : ''}

请严格按照以下JSON格式返回，不要添加任何其他文字：
[
  {
    "category": "A股|港股|美股|宏观",
    "title": "新闻标题",
    "content": "详细内容（50-100字）",
    "sentiment": "positive|neutral|negative",
    "related": "相关板块或ETF，用逗号分隔"
  }
]`;

    try {
        const result = await callLLM([
            { role: 'system', content: '你是专业金融市场分析师，负责提供最新的市场资讯汇总。请严格按照JSON格式输出。' },
            { role: 'user', content: prompt }
        ]);

        const jsonMatch = result.match(/\[[\s\S]*\]/);
        if (!jsonMatch) throw new Error('返回格式异常');

        const newsItems = JSON.parse(jsonMatch[0]);

        const newNews = newsItems.map((item, i) => ({
            id: `ai_${Date.now()}_${i}`,
            category: item.category,
            title: item.title,
            content: item.content,
            sentiment: item.sentiment,
            related: item.related || '',
            source: 'AI 聚合',
            date: new Date().toISOString()
        }));

        STATE.news = [...newNews, ...STATE.news];
        saveNews();
        renderNews();
        showToast(`成功获取 ${newNews.length} 条资讯`, 'success');
    } catch (err) {
        showToast(`获取资讯失败: ${err.message}`, 'error');
        console.error(err);
    } finally {
        loadingEl.style.display = 'none';
    }
}

// ==================== Generate Report ====================
async function generateReport() {
    const config = STATE.apiConfig;
    if (!config.apiKey) {
        showToast('请先在设置中配置 API Key', 'error');
        navigateTo('settings');
        return;
    }

    if (STATE.holdings.length === 0) {
        showToast('请先添加持仓信息', 'error');
        navigateTo('portfolio');
        return;
    }

    navigateTo('report');

    const loadingEl = document.getElementById('reportLoading');
    const contentEl = document.getElementById('reportContent');
    const exportBtn = document.getElementById('exportBtn');
    const genBtn = document.getElementById('genReportBtn');

    loadingEl.style.display = 'block';
    contentEl.innerHTML = '';
    genBtn.disabled = true;

    const holdingsText = STATE.holdings.map(h =>
        `- ${h.name} (${h.code}) | 市场: ${h.market} | 行业: ${h.sector || '未分类'} | 持仓金额: ¥${formatNumber(h.amount)}${h.note ? ` | 备注: ${h.note}` : ''}`
    ).join('\n');

    const totalAmount = STATE.holdings.reduce((s, h) => s + h.amount, 0);

    const recentNews = STATE.news.slice(0, 20).map(n =>
        `[${n.category}] ${n.title}: ${n.content} (${n.sentiment === 'positive' ? '利好' : n.sentiment === 'negative' ? '利空' : '中性'}${n.related ? `, 相关: ${n.related}` : ''})`
    ).join('\n');

    const prompt = `你是一位资深的ETF投资顾问，请根据以下信息生成一份专业、详细的"行业ETF例行化洞察报告"。

## 用户持仓信息
总资产: ¥${formatNumber(totalAmount)}
${holdingsText}

## 近期市场资讯
${recentNews || '暂无收集到的市场资讯，请根据你的知识补充分析。'}

## 报告要求

请生成一份结构完整的报告，包含以下部分（使用HTML格式输出，可以使用h2/h3/h4/p/ul/ol/li/table/strong/em 标签）：

### 1. 市场概览
- A股、港股、美股三大市场的当前态势总结
- 关键宏观因素（央行政策、地缘政治、大宗商品走势等）

### 2. 持仓分析
对每个持仓ETF进行分析：
- 所在行业/板块的近期表现
- 影响该ETF的关键因素
- 风险提示

### 3. 持仓操作建议
对每个持仓ETF给出明确建议，请用以下HTML格式输出建议：
- 建议增持的用: <div class="suggestion-increase"><strong>📈 建议增持: ETF名称</strong><br>理由...</div>
- 建议减持的用: <div class="suggestion-decrease"><strong>📉 建议减持: ETF名称</strong><br>理由...</div>
- 建议持有的用: <div class="suggestion-hold"><strong>⏸️ 建议持有: ETF名称</strong><br>理由...</div>

### 4. 其他行业投资建议
推荐用户当前未持有的、有投资机会的 ETF（覆盖A股、港股、美股），请用以下格式：
<div class="suggestion-new"><strong>🆕 推荐关注: ETF名称 (代码)</strong><br>市场: xxx | 行业: xxx<br>推荐理由...</div>

至少推荐 5-8 个不同行业/市场的 ETF。

### 5. 风险提示与资产配置建议
- 当前持仓的集中度分析
- 资产配置优化建议（市场分散、行业分散）
- 重要风险提醒

### 6. 免责声明
用 <div class="disclaimer">...</div> 包裹

请确保报告专业、数据详实、建议具体可执行。直接输出HTML内容，不要用markdown代码块包裹。`;

    try {
        const result = await callLLM(
            [
                { role: 'system', content: '你是一位资深ETF投资顾问，擅长全球市场分析。请输出结构化的HTML格式报告，不要使用markdown代码块包裹。' },
                { role: 'user', content: prompt }
            ],
            (partial) => {
                loadingEl.style.display = 'none';
                let cleaned = partial;
                cleaned = cleaned.replace(/^```html?\s*/i, '').replace(/```\s*$/, '');
                contentEl.innerHTML = `
                    <div class="report-meta">
                        <span>报告生成时间: ${new Date().toLocaleString('zh-CN')}</span>
                        <span>持仓数: ${STATE.holdings.length} | 资讯数: ${STATE.news.length}</span>
                    </div>
                    <div class="report-container">${cleaned}</div>
                `;
            }
        );

        let finalContent = result;
        finalContent = finalContent.replace(/^```html?\s*/i, '').replace(/```\s*$/, '');

        contentEl.innerHTML = `
            <div class="report-meta">
                <span>报告生成时间: ${new Date().toLocaleString('zh-CN')}</span>
                <span>持仓数: ${STATE.holdings.length} | 资讯数: ${STATE.news.length}</span>
            </div>
            <div class="report-container">${finalContent}</div>
        `;

        const report = {
            id: Date.now().toString(),
            date: new Date().toISOString(),
            holdings: [...STATE.holdings],
            newsCount: STATE.news.length,
            content: finalContent
        };

        STATE.reports.push(report);
        localStorage.setItem('etf_reports', JSON.stringify(STATE.reports));
        renderReportHistory();
        exportBtn.disabled = false;
        updateDashboard();
        showToast('报告生成完成', 'success');
    } catch (err) {
        showToast(`报告生成失败: ${err.message}`, 'error');
        contentEl.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-exclamation-triangle" style="color:var(--danger)"></i>
                <p>报告生成失败: ${err.message}</p>
                <p class="hint">请检查 API 配置是否正确</p>
            </div>
        `;
    } finally {
        loadingEl.style.display = 'none';
        genBtn.disabled = false;
    }
}

// ==================== Report History ====================
function renderReportHistory() {
    const container = document.getElementById('reportHistory');
    if (STATE.reports.length === 0) {
        container.innerHTML = '<div class="empty-state small"><i class="fas fa-history"></i><p>暂无历史报告</p></div>';
        return;
    }

    container.innerHTML = [...STATE.reports].reverse().map(r => `
        <div class="history-item">
            <span class="history-date">
                <i class="fas fa-file-alt" style="margin-right:8px;color:var(--primary)"></i>
                ${new Date(r.date).toLocaleString('zh-CN')} (${r.holdings.length}个持仓)
            </span>
            <div class="history-actions">
                <button class="btn btn-sm btn-outline" onclick="viewReport('${r.id}')">查看</button>
                <button class="btn btn-sm btn-outline" onclick="deleteReport('${r.id}')" style="color:var(--danger)">删除</button>
            </div>
        </div>
    `).join('');
}

function viewReport(id) {
    const report = STATE.reports.find(r => r.id === id);
    if (!report) return;

    const contentEl = document.getElementById('reportContent');
    contentEl.innerHTML = `
        <div class="report-meta">
            <span>报告生成时间: ${new Date(report.date).toLocaleString('zh-CN')}</span>
            <span>持仓数: ${report.holdings.length} | 资讯数: ${report.newsCount}</span>
        </div>
        <div class="report-container">${report.content}</div>
    `;
    document.getElementById('exportBtn').disabled = false;
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function deleteReport(id) {
    if (!confirm('确定删除此报告？')) return;
    STATE.reports = STATE.reports.filter(r => r.id !== id);
    localStorage.setItem('etf_reports', JSON.stringify(STATE.reports));
    renderReportHistory();
    showToast('报告已删除', 'info');
}

// ==================== Export ====================
function exportReport() {
    const contentEl = document.getElementById('reportContent');
    if (!contentEl.innerHTML || contentEl.querySelector('.empty-state')) {
        showToast('暂无报告可导出', 'error');
        return;
    }

    const html = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>ETF 洞察报告 - ${new Date().toLocaleDateString('zh-CN')}</title>
    <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; max-width: 900px; margin: 0 auto; padding: 40px 20px; color: #1a1a2e; line-height: 1.8; }
        h2 { color: #3b5de7; border-bottom: 2px solid #4f6ef7; padding-bottom: 8px; margin-top: 32px; }
        h3 { margin-top: 20px; }
        table { width: 100%; border-collapse: collapse; margin: 12px 0; }
        th, td { padding: 10px; border: 1px solid #e5e7eb; text-align: left; }
        th { background: #e8ecff; }
        .suggestion-increase { background: #d1fae5; border-left: 4px solid #10b981; padding: 12px 16px; border-radius: 0 8px 8px 0; margin: 8px 0; }
        .suggestion-decrease { background: #fee2e2; border-left: 4px solid #ef4444; padding: 12px 16px; border-radius: 0 8px 8px 0; margin: 8px 0; }
        .suggestion-hold { background: #fef3c7; border-left: 4px solid #f59e0b; padding: 12px 16px; border-radius: 0 8px 8px 0; margin: 8px 0; }
        .suggestion-new { background: #dbeafe; border-left: 4px solid #3b82f6; padding: 12px 16px; border-radius: 0 8px 8px 0; margin: 8px 0; }
        .disclaimer { background: #f3f4f6; padding: 16px; border-radius: 8px; font-size: 0.85rem; color: #6b7280; margin-top: 24px; }
    </style>
</head>
<body>
    <h1 style="text-align:center;color:#1a1a2e;">ETF 洞察报告</h1>
    ${contentEl.innerHTML}
</body>
</html>`;

    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ETF洞察报告_${new Date().toISOString().slice(0, 10)}.html`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('报告已导出', 'success');
}

// ==================== Import/Export Holdings ====================
function exportHoldings() {
    if (STATE.holdings.length === 0) {
        showToast('暂无持仓数据', 'error');
        return;
    }
    downloadJSON(STATE.holdings, `ETF持仓_${new Date().toISOString().slice(0, 10)}.json`);
    showToast('持仓数据已导出', 'success');
}

function importHoldings() {
    const input = document.getElementById('fileInput');
    input.onchange = (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (ev) => {
            try {
                const data = JSON.parse(ev.target.result);
                if (!Array.isArray(data)) throw new Error('格式错误');
                data.forEach(item => {
                    if (item.code && item.name && item.amount) {
                        STATE.holdings.push({
                            id: Date.now().toString() + Math.random().toString(36).slice(2, 6),
                            market: item.market || 'A股',
                            code: item.code,
                            name: item.name,
                            sector: item.sector || '',
                            amount: parseFloat(item.amount),
                            avgPrice: item.avgPrice ? parseFloat(item.avgPrice) : null,
                            note: item.note || '',
                            addedAt: new Date().toISOString()
                        });
                    }
                });
                saveHoldings();
                updateHoldingsTable();
                updateDashboard();
                showToast(`成功导入 ${data.length} 条持仓`, 'success');
            } catch (err) {
                showToast(`导入失败: ${err.message}`, 'error');
            }
        };
        reader.readAsText(file);
        input.value = '';
    };
    input.click();
}

// ==================== Settings ====================
function loadApiConfig() {
    const c = STATE.apiConfig;
    document.getElementById('apiProvider').value = c.provider || 'deepseek';
    document.getElementById('apiBase').value = c.baseUrl || '';
    document.getElementById('apiKey').value = c.apiKey || '';
    document.getElementById('modelName').value = c.model || '';
    onProviderChange(false);
}

function onProviderChange(updateFields = true) {
    const provider = document.getElementById('apiProvider').value;
    const presets = {
        openai: { baseUrl: 'https://api.openai.com/v1', model: 'gpt-4o-mini' },
        deepseek: { baseUrl: 'https://api.deepseek.com/v1', model: 'deepseek-chat' },
        qwen: { baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1', model: 'qwen-plus' },
        custom: { baseUrl: '', model: '' }
    };

    if (updateFields && presets[provider]) {
        document.getElementById('apiBase').value = presets[provider].baseUrl;
        document.getElementById('modelName').value = presets[provider].model;
    }
}

function saveApiConfig() {
    STATE.apiConfig = {
        provider: document.getElementById('apiProvider').value,
        baseUrl: document.getElementById('apiBase').value.trim().replace(/\/$/, ''),
        apiKey: document.getElementById('apiKey').value.trim(),
        model: document.getElementById('modelName').value.trim()
    };
    localStorage.setItem('etf_api_config', JSON.stringify(STATE.apiConfig));
    updateApiStatus();
    showToast('API 配置已保存', 'success');
}

async function testApiConnection() {
    saveApiConfig();
    try {
        showToast('正在测试连接...', 'info');
        const result = await callLLM([
            { role: 'user', content: '请回复"连接成功"四个字。' }
        ]);
        showToast(`连接成功: ${result.slice(0, 50)}`, 'success');
        updateApiStatus(true);
    } catch (err) {
        showToast(`连接失败: ${err.message}`, 'error');
        updateApiStatus(false);
    }
}

function updateApiStatus(connected) {
    const el = document.getElementById('apiStatus');
    const hasKey = !!STATE.apiConfig.apiKey;
    const isConnected = connected !== undefined ? connected : hasKey;

    el.innerHTML = `
        <span class="status-dot ${isConnected ? 'connected' : 'disconnected'}"></span>
        <span>${isConnected ? 'API 已配置' : 'API 未配置'}</span>
    `;
}

function toggleApiKeyVisibility() {
    const input = document.getElementById('apiKey');
    input.type = input.type === 'password' ? 'text' : 'password';
}

// ==================== Data Management ====================
function exportAllData() {
    const data = {
        holdings: STATE.holdings,
        news: STATE.news,
        reports: STATE.reports,
        apiConfig: { ...STATE.apiConfig, apiKey: '***REDACTED***' },
        exportDate: new Date().toISOString()
    };
    downloadJSON(data, `ETF洞察全部数据_${new Date().toISOString().slice(0, 10)}.json`);
    showToast('数据已导出（API Key 已脱敏）', 'success');
}

function importAllData() {
    const input = document.getElementById('fileInput');
    input.onchange = (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (ev) => {
            try {
                const data = JSON.parse(ev.target.result);
                if (data.holdings) {
                    STATE.holdings = data.holdings;
                    saveHoldings();
                }
                if (data.news) {
                    STATE.news = data.news;
                    saveNews();
                }
                if (data.reports) {
                    STATE.reports = data.reports;
                    localStorage.setItem('etf_reports', JSON.stringify(STATE.reports));
                }
                updateHoldingsTable();
                updateDashboard();
                renderNews();
                renderReportHistory();
                showToast('数据导入成功', 'success');
            } catch (err) {
                showToast(`导入失败: ${err.message}`, 'error');
            }
        };
        reader.readAsText(file);
        input.value = '';
    };
    input.click();
}

function clearAllData() {
    if (!confirm('确定清空所有数据？此操作不可恢复！')) return;
    if (!confirm('再次确认：将清空所有持仓、资讯和报告数据。')) return;

    STATE.holdings = [];
    STATE.news = [];
    STATE.reports = [];
    localStorage.removeItem('etf_holdings');
    localStorage.removeItem('etf_news');
    localStorage.removeItem('etf_reports');

    updateHoldingsTable();
    updateDashboard();
    renderNews();
    renderReportHistory();
    showToast('所有数据已清空', 'info');
}

// ==================== Utilities ====================
function formatNumber(num) {
    return num.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function getMarketClass(market) {
    const map = { 'A股': 'a-stock', '港股': 'hk-stock', '美股': 'us-stock' };
    return map[market] || 'a-stock';
}

function showToast(message, type = 'info') {
    const toast = document.getElementById('toast');
    toast.textContent = message;
    toast.className = `toast ${type} show`;
    setTimeout(() => toast.classList.remove('show'), 3000);
}

function downloadJSON(data, filename) {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
}
