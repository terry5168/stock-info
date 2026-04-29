// 应用主逻辑
const App = {
  // 状态
  watchlist: [],
  currentTab: 'all',
  
  // 初始化
  async init() {
    this.loadWatchlist();
    this.bindEvents();
    await this.loadMarketOverview();
    await this.loadNews();
    await this.loadSectors();
    this.startAutoRefresh();
  },
  
  // 绑定事件
  bindEvents() {
    // 搜索
    document.getElementById('search-btn').addEventListener('click', () => {
      const code = document.getElementById('search-input').value.trim();
      if (code) this.searchStock(code);
    });
    
    document.getElementById('search-input').addEventListener('keypress', (e) => {
      if (e.key === 'Enter') {
        const code = e.target.value.trim();
        if (code) this.searchStock(code);
      }
    });
    
    // 主题切换
    document.getElementById('theme-toggle').addEventListener('click', () => {
      this.toggleTheme();
    });
    
    // 添加股票
    document.getElementById('add-stock-btn').addEventListener('click', () => {
      this.showAddStockModal();
    });
    
    // 新闻标签切换
    document.querySelectorAll('.tab').forEach(tab => {
      tab.addEventListener('click', (e) => {
        document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
        e.target.classList.add('active');
        this.currentTab = e.target.dataset.tab;
        this.loadNews();
      });
    });
    
    // 弹窗关闭
    document.querySelectorAll('.modal-close').forEach(btn => {
      btn.addEventListener('click', () => {
        this.closeModals();
      });
    });
    
    document.getElementById('cancel-add').addEventListener('click', () => {
      this.closeModals();
    });
    
    // 添加股票搜索
    document.getElementById('stock-code-input').addEventListener('input', (e) => {
      this.searchStockForAdd(e.target.value);
    });
    
    document.getElementById('confirm-add').addEventListener('click', () => {
      this.confirmAddStock();
    });
  },
  
  // 加载市场概览
  async loadMarketOverview() {
    const container = document.getElementById('index-cards');
    container.innerHTML = '<div class="loading">加载中...</div>';
    
    const codes = Object.keys(StockAPI.indices);
    const stocks = await StockAPI.sina.getQuote(codes);
    
    if (stocks && stocks.length > 0) {
      container.innerHTML = stocks.map(stock => `
        <div class="index-card">
          <div class="name">${stock.name}</div>
          <div class="value">${stock.price.toFixed(2)}</div>
          <div class="change ${stock.isUp ? 'up' : 'down'}">
            ${stock.isUp ? '+' : ''}${stock.change.toFixed(2)} (${stock.isUp ? '+' : ''}${stock.changePercent}%)
          </div>
        </div>
      `).join('');
    } else {
      container.innerHTML = '<div class="empty">加载失败</div>';
    }
  },
  
  // 加载自选股
  async loadWatchlist() {
    const saved = localStorage.getItem('watchlist');
    this.watchlist = saved ? JSON.parse(saved) : [];
    
    if (this.watchlist.length > 0) {
      await this.refreshWatchlist();
    } else {
      this.renderWatchlist();
    }
  },
  
  // 刷新自选股行情
  async refreshWatchlist() {
    if (this.watchlist.length === 0) return;
    
    const codes = this.watchlist.map(s => s.code);
    const stocks = await StockAPI.sina.getQuote(codes);
    
    if (stocks) {
      stocks.forEach(stock => {
        const item = this.watchlist.find(s => s.code === stock.code);
        if (item) {
          Object.assign(item, stock);
        }
      });
    }
    
    this.renderWatchlist();
    this.saveWatchlist();
  },
  
  // 渲染自选股
  renderWatchlist() {
    const container = document.getElementById('watchlist');
    
    if (this.watchlist.length === 0) {
      container.innerHTML = '<div class="empty">暂无自选股<br>点击上方"添加"按钮添加</div>';
      return;
    }
    
    container.innerHTML = this.watchlist.map(stock => `
      <div class="stock-item" data-code="${stock.code}">
        <div class="stock-info">
          <div class="code">${stock.code}</div>
          <div class="name">${stock.name || '加载中...'}</div>
        </div>
        <div class="stock-price">
          <div class="price">${stock.price ? stock.price.toFixed(2) : '-'}</div>
          <div class="change ${stock.isUp ? 'up' : 'down'}">
            ${stock.change ? `${stock.isUp ? '+' : ''}${stock.changePercent}%` : ''}
          </div>
        </div>
      </div>
    `).join('');
    
    // 绑定点击事件
    container.querySelectorAll('.stock-item').forEach(item => {
      item.addEventListener('click', () => {
        const code = item.dataset.code;
        this.showStockDetail(code);
      });
    });
  },
  
  // 保存自选股
  saveWatchlist() {
    localStorage.setItem('watchlist', JSON.stringify(this.watchlist));
  },
  
  // 加载新闻
  async loadNews() {
    const container = document.getElementById('news-list');
    container.innerHTML = '<div class="loading">加载中...</div>';
    
    const news = await StockAPI.eastmoney.getNews();
    
    if (news && news.length > 0) {
      container.innerHTML = news.map(item => `
        <div class="news-item">
          <div class="title">${item.title}</div>
          <div class="meta">
            <span>${item.source || '东方财富'}</span>
            <span>${this.formatTime(item.showtime)}</span>
          </div>
        </div>
      `).join('');
    } else {
      container.innerHTML = '<div class="empty">暂无新闻</div>';
    }
  },
  
  // 加载板块
  async loadSectors() {
    const container = document.getElementById('sector-grid');
    container.innerHTML = '<div class="loading">加载中...</div>';
    
    const sectors = await StockAPI.eastmoney.getSectors();
    
    if (sectors && sectors.length > 0) {
      container.innerHTML = sectors.slice(0, 20).map(sector => {
        const change = sector.f3;
        const isUp = change >= 0;
        return `
          <div class="sector-item">
            <div class="name">${sector.f14}</div>
            <div class="change ${isUp ? 'up' : 'down'}">
              ${isUp ? '+' : ''}${change.toFixed(2)}%
            </div>
          </div>
        `;
      }).join('');
    } else {
      container.innerHTML = '<div class="empty">加载失败</div>';
    }
  },
  
  // 搜索股票
  async searchStock(keyword) {
    // 简单实现：直接尝试获取行情
    const code = keyword.startsWith('sh') || keyword.startsWith('sz') 
      ? keyword 
      : `sh${keyword}`;
    
    const stocks = await StockAPI.sina.getQuote(code);
    if (stocks && stocks.length > 0) {
      this.showStockDetail(code);
    } else {
      alert('未找到该股票');
    }
  },
  
  // 显示添加股票弹窗
  showAddStockModal() {
    document.getElementById('add-stock-modal').classList.add('active');
    document.getElementById('stock-code-input').value = '';
    document.getElementById('search-results').innerHTML = '';
  },
  
  // 搜索股票（添加用）
  async searchStockForAdd(keyword) {
    if (!keyword || keyword.length < 2) {
      document.getElementById('search-results').innerHTML = '';
      return;
    }
    
    // 尝试常见代码
    const codes = [
      keyword.startsWith('sh') || keyword.startsWith('sz') ? keyword : null,
      `sh${keyword}`,
      `sz${keyword}`
    ].filter(Boolean);
    
    const stocks = await StockAPI.sina.getQuote(codes.join(','));
    
    if (stocks && stocks.length > 0) {
      const validStocks = stocks.filter(s => s.name && s.name !== '');
      document.getElementById('search-results').innerHTML = validStocks.map(stock => `
        <div class="search-result-item" data-code="${stock.code}">
          <strong>${stock.code}</strong> - ${stock.name}
        </div>
      `).join('');
      
      // 绑定选择事件
      document.querySelectorAll('.search-result-item').forEach(item => {
        item.addEventListener('click', () => {
          this.selectedStock = item.dataset.code;
          document.querySelectorAll('.search-result-item').forEach(i => i.style.background = '');
          item.style.background = 'var(--primary)';
          item.style.color = 'white';
        });
      });
    }
  },
  
  // 确认添加股票
  confirmAddStock() {
    if (!this.selectedStock) {
      alert('请先选择一只股票');
      return;
    }
    
    if (this.watchlist.find(s => s.code === this.selectedStock)) {
      alert('该股票已在自选股中');
      return;
    }
    
    this.watchlist.push({ code: this.selectedStock });
    this.saveWatchlist();
    this.refreshWatchlist();
    this.closeModals();
  },
  
  // 显示股票详情
  async showStockDetail(code) {
    const modal = document.getElementById('stock-detail-modal');
    const title = document.getElementById('stock-detail-title');
    const content = document.getElementById('stock-detail-content');
    
    title.textContent = '加载中...';
    content.innerHTML = '<div class="loading">加载中...</div>';
    modal.classList.add('active');
    
    const stocks = await StockAPI.sina.getQuote(code);
    
    if (stocks && stocks.length > 0) {
      const stock = stocks[0];
      title.textContent = `${stock.name} (${stock.code})`;
      content.innerHTML = `
        <div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 16px;">
          <div>
            <div style="font-size: 32px; font-weight: 700; color: ${stock.isUp ? 'var(--danger)' : 'var(--success)'}">
              ${stock.price.toFixed(2)}
            </div>
            <div style="color: ${stock.isUp ? 'var(--danger)' : 'var(--success)'}">
              ${stock.isUp ? '+' : ''}${stock.change.toFixed(2)} (${stock.isUp ? '+' : ''}${stock.changePercent}%)
            </div>
          </div>
          <div style="text-align: right; color: var(--text-secondary); font-size: 14px;">
            <div>今开: ${stock.open.toFixed(2)}</div>
            <div>昨收: ${stock.prevClose.toFixed(2)}</div>
            <div>最高: ${stock.high.toFixed(2)}</div>
            <div>最低: ${stock.low.toFixed(2)}</div>
          </div>
          <div style="grid-column: span 2; padding-top: 16px; border-top: 1px solid var(--border);">
            <div>成交量: ${(stock.volume / 10000).toFixed(0)}万手</div>
            <div>成交额: ${(stock.amount / 100000000).toFixed(2)}亿</div>
          </div>
        </div>
      `;
    } else {
      title.textContent = '加载失败';
      content.innerHTML = '<div class="empty">无法获取股票信息</div>';
    }
  },
  
  // 关闭弹窗
  closeModals() {
    document.querySelectorAll('.modal').forEach(modal => {
      modal.classList.remove('active');
    });
    this.selectedStock = null;
  },
  
  // 切换主题
  toggleTheme() {
    const body = document.body;
    const isDark = body.getAttribute('data-theme') === 'dark';
    body.setAttribute('data-theme', isDark ? 'light' : 'dark');
    localStorage.setItem('theme', isDark ? 'light' : 'dark');
  },
  
  // 加载主题
  loadTheme() {
    const saved = localStorage.getItem('theme');
    if (saved) {
      document.body.setAttribute('data-theme', saved);
    }
  },
  
  // 格式化时间
  formatTime(timestamp) {
    if (!timestamp) return '';
    const date = new Date(timestamp);
    return `${date.getMonth() + 1}/${date.getDate()} ${date.getHours()}:${String(date.getMinutes()).padStart(2, '0')}`;
  },
  
  // 自动刷新
  startAutoRefresh() {
    // 每30秒刷新一次行情
    setInterval(() => {
      this.refreshWatchlist();
      this.loadMarketOverview();
    }, 30000);
  }
};

// 启动
document.addEventListener('DOMContentLoaded', () => {
  App.loadTheme();
  App.init();
});
