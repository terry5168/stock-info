// API 配置
const API = {
  // 新浪财经 API（实时行情）
  sina: {
    base: 'https://hq.sinajs.cn',
    // 获取股票行情
    async getQuote(codes) {
      const codeList = Array.isArray(codes) ? codes.join(',') : codes;
      const url = `${this.base}/list=${codeList}`;
      try {
        const res = await fetch(url);
        const text = await res.text();
        return this.parseQuote(text);
      } catch (e) {
        console.error('获取行情失败:', e);
        return null;
      }
    },
    
    // 解析行情数据
    parseQuote(text) {
      const stocks = [];
      const lines = text.split('\n').filter(line => line.trim());
      
      lines.forEach(line => {
        const match = line.match(/var hq_str_(\w+)="(.*)";/);
        if (match) {
          const code = match[1];
          const data = match[2].split(',');
          
          if (data.length >= 32) {
            const stock = {
              code: code,
              name: data[0],
              open: parseFloat(data[1]),
              prevClose: parseFloat(data[2]),
              price: parseFloat(data[3]),
              high: parseFloat(data[4]),
              low: parseFloat(data[5]),
              volume: parseInt(data[8]),
              amount: parseFloat(data[9]),
              date: data[30],
              time: data[31]
            };
            
            // 计算涨跌
            stock.change = stock.price - stock.prevClose;
            stock.changePercent = (stock.change / stock.prevClose * 100).toFixed(2);
            stock.isUp = stock.change >= 0;
            
            stocks.push(stock);
          }
        }
      });
      
      return stocks;
    }
  },
  
  // 东方财富 API（新闻资讯）
  eastmoney: {
    // 获取财经新闻
    async getNews(page = 1, pageSize = 20) {
      const url = `https://newsapi.eastmoney.com/kb?PageNo=${page}&PageSize=${pageSize}&deviceid=1`;
      try {
        const res = await fetch(url);
        const data = await res.json();
        return data.news || [];
      } catch (e) {
        console.error('获取新闻失败:', e);
        return [];
      }
    },
    
    // 获取板块行情
    async getSectors() {
      const url = 'https://push2.eastmoney.com/api/qt/clist/get?fs=m:90+t:2&fields=f1,f2,f3,f4,f12,f14';
      try {
        const res = await fetch(url);
        const data = await res.json();
        return data.data?.diff || [];
      } catch (e) {
        console.error('获取板块失败:', e);
        return [];
      }
    }
  },
  
  // 主要指数
  indices: {
    'sh000001': '上证指数',
    'sz399001': '深证成指',
    'sh000300': '沪深300',
    'sz399006': '创业板指'
  }
};

// 导出
window.StockAPI = API;
