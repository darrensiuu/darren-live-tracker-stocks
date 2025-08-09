import { useEffect, useState } from 'react'

/**
 * getCurrentPrice - fetches latest price from Yahoo Finance quote endpoint
 * returns number or null
 */
async function getCurrentPrice(symbol) {
  if (!symbol) return null
  try {
    const s = encodeURIComponent(symbol.trim())
    const res = await fetch(`https://query1.finance.yahoo.com/v7/finance/quote?symbols=${s}`)
    if (!res.ok) {
      console.error('Network response not ok', res.status)
      return null
    }
    const data = await res.json()
    const quote = data?.quoteResponse?.result?.[0]
    return quote?.regularMarketPrice ?? null
  } catch (err) {
    console.error('Fetch error for', symbol, err)
    return null
  }
}

function fmt(n){
  if (n === null || n === undefined || Number.isNaN(Number(n))) return '-'
  return Number(n).toLocaleString(undefined,{maximumFractionDigits:2})
}

export default function App(){
  const [stocks, setStocks] = useState(()=>{
    try{
      return JSON.parse(localStorage.getItem('stocks')||'[]')
    }catch{ return [] }
  })
  const [symbol, setSymbol] = useState('')
  const [priceTarget, setPriceTarget] = useState('')
  const [loadingMap, setLoadingMap] = useState({}) // id -> boolean
  const [lastUpdated, setLastUpdated] = useState(null)

  useEffect(()=>{
    localStorage.setItem('stocks', JSON.stringify(stocks))
  },[stocks])

  // Fetch prices for all stocks (used on mount and interval)
  useEffect(()=>{
    let cancelled = false
    async function fetchAll(){
      if (stocks.length === 0) return
      const map = {}
      const updated = await Promise.all(stocks.map(async (s, idx) => {
        map[s.symbol] = true
        try{
          const p = await getCurrentPrice(s.symbol)
          map[s.symbol] = false
          if (p !== null && !Number.isNaN(Number(p))){
            return { ...s, currentPrice: Number(p) }
          }
          return s
        }catch(e){
          map[s.symbol] = false
          return s
        }
      }))
      if (!cancelled){
        setStocks(updated)
        setLoadingMap(map)
        setLastUpdated(new Date().toISOString())
      }
    }
    // fetch immediately
    fetchAll()
    // every 5 minutes
    const iv = setInterval(fetchAll, 300_000)
    return ()=>{
      cancelled = true
      clearInterval(iv)
    }
  }, [stocks.length]) // re-run when list length changes

  async function handleAdd(e){
    e && e.preventDefault()
    const sym = (symbol||'').trim()
    const tgt = Number(priceTarget)
    if (!sym) { alert('Voer een ticker in (bijv. TSLA of ASML.AS)'); return }
    if (!tgt || Number.isNaN(tgt) || tgt <= 0) { alert('Voer een geldig price target in'); return }

    // optimistic: set loading for this symbol
    setLoadingMap(m => ({...m, [sym.toUpperCase()]: true}))
    const p = await getCurrentPrice(sym)
    setLoadingMap(m => ({...m, [sym.toUpperCase()]: false}))
    if (p === null) { alert('Kon live prijs niet ophalen. Controleer ticker en probeer opnieuw.'); return }

    const newStock = {
      symbol: sym.toUpperCase(),
      initialPrice: Number(p),
      currentPrice: Number(p),
      priceTarget: Number(tgt)
    }
    setStocks(prev => [newStock, ...prev])
    setSymbol('')
    setPriceTarget('')
    setLastUpdated(new Date().toISOString())
  }

  function removeStock(sym){
    if (!confirm(`Verwijder ${sym}?`)) return
    setStocks(prev => prev.filter(s => s.symbol !== sym))
  }

  function percentToTarget(s){
    if (!s?.priceTarget || !s?.currentPrice) return 0
    return (s.currentPrice / s.priceTarget) * 100
  }

  function percentChange(s){
    if (!s?.initialPrice || !s?.currentPrice) return 0
    return ((s.currentPrice - s.initialPrice) / s.initialPrice) * 100
  }

  async function manualRefresh(){
    if (stocks.length === 0) return
    const updated = await Promise.all(stocks.map(async s => {
      const p = await getCurrentPrice(s.symbol)
      if (p !== null) return {...s, currentPrice: Number(p)}
      return s
    }))
    setStocks(updated)
    setLastUpdated(new Date().toISOString())
  }

  return (
    <div className="container">
      <div className="header">
        <div>
          <h1>Darren Live Tracker Stocks</h1>
          <div className="small">Live prijzen via Yahoo Finance · Auto-refresh elke 5 minuten</div>
        </div>
        <div style={{textAlign:'right'}}>
          <div className="small">{lastUpdated ? `Laatst geüpdatet: ${new Date(lastUpdated).toLocaleString()}` : ''}</div>
          <div style={{marginTop:8}}>
            <button className="btn secondary" onClick={manualRefresh}>Ververs nu</button>
          </div>
        </div>
      </div>

      <form className="controls" onSubmit={handleAdd}>
        <input className="input" placeholder="Ticker (bv. TSLA of ASML.AS)" value={symbol} onChange={e=>setSymbol(e.target.value)} />
        <input className="input" type="number" placeholder="Price target (bv. 100)" value={priceTarget} onChange={e=>setPriceTarget(e.target.value)} />
        <button className="btn" type="submit">Voeg toe</button>
        <button type="button" className="btn secondary" onClick={()=>{ setStocks([]); localStorage.removeItem('stocks') }}>Clear all</button>
      </form>

      <div className="grid">
        {stocks.length === 0 ? <div className="card">Nog geen aandelen toegevoegd. Voeg een ticker toe bovenaan.</div> : stocks.map(s=>{
          const pct = percentToTarget(s)
          const ch = percentChange(s)
          const loading = loadingMap[s.symbol]
          return (
            <div className="card" key={s.symbol}>
              <div className="stock-header">
                <div>
                  <strong style={{fontSize:16}}>{s.symbol}</strong>
                  <div className="small">Init: €{fmt(s.initialPrice)} · Target: €{fmt(s.priceTarget)}</div>
                </div>
                <div style={{textAlign:'right'}}>
                  <div style={{fontSize:18}}>{loading ? 'Loading...' : `€${fmt(s.currentPrice)}`}</div>
                  <div style={{marginTop:6}}>
                    <button className="btn warn" onClick={()=>removeStock(s.symbol)}>Verwijder</button>
                  </div>
                </div>
              </div>

              <div className="small" style={{marginTop:6}}>
                <strong>{fmt(pct)}%</strong> van target bereikt
              </div>
              <div className="small" style={{marginTop:6}}>
                <strong style={{color: ch>=0? 'green':'#b91c1c'}}>{fmt(ch)}%</strong> verandering sinds toevoegen
              </div>

              <div className="progress">
                <span style={{width: `${Math.min(Math.max(pct,0),100)}%`}}></span>
              </div>
            </div>
          )
        })}
      </div>

      <div className="footer">
        Tip: Gebruik tickers zoals <code>TSLA</code> of voor Euronext <code>ASML.AS</code>. Als prijzen niet verschijnen controleer de browserconsole (F12).
      </div>
    </div>
  )
}
