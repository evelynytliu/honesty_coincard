import React, { useState, useEffect } from 'react';
import { supabase } from './db/supabaseClient';
import { getPricePerUnit, inSeason, isInSeason } from './pricing';
import { track } from './analytics';

const qtyColumn = (id) => `card_type_${id}_qty`;
// Orders are in units of 10 cards: anything else is rounded up.
const roundUp10 = (n) => (n > 0 ? Math.ceil(n / 10) * 10 : 0);

function OrderPage({ config }) {
  const { cards, pricingTiers: PRICING_TIERS, season, settingsKey, deadline: DEADLINE } = config;
  const emptyQty = Object.fromEntries(cards.map(c => [c.id, 0]));

  const [name, setName] = useState('');
  const [department, setDepartment] = useState('');
  const [qty, setQty] = useState(emptyQty);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [systemCounts, setSystemCounts] = useState(emptyQty);
  const totalSystemCount = Object.values(systemCounts).reduce((a, b) => a + b, 0);
  const [lightboxImg, setLightboxImg] = useState(null);
  const [timeLeft, setTimeLeft] = useState({ days: 0, hours: 0, minutes: 0, seconds: 0, expired: false });
  const [isForcedOpen, setIsForcedOpen] = useState(false);
  const [roundedNote, setRoundedNote] = useState({});
  const [lookupName, setLookupName] = useState('');
  const [lookupResult, setLookupResult] = useState(null);
  const [lookingUp, setLookingUp] = useState(false);

  // Open an enlarged image and record which card/side was looked at.
  const openImage = (img, card, side, where) => {
    setLightboxImg(img);
    track('card_zoom', { year: config.year, card: card.name, side, where });
  };

  const setCardQty = (id, value) => {
    setQty(prev => ({ ...prev, [id]: value }));
    setRoundedNote(prev => ({ ...prev, [id]: null }));
  };

  // On leaving the field, round up to a multiple of 10 and say so.
  const roundCardQty = (id) => {
    const raw = qty[id];
    const rounded = roundUp10(raw);
    if (rounded !== raw) {
      setQty(prev => ({ ...prev, [id]: rounded }));
      setRoundedNote(prev => ({ ...prev, [id]: { from: raw, to: rounded } }));
    }
  };

  // Derived state
  // Totals always use the rounded-up quantities, even while someone is still typing.
  const totalQty = cards.reduce((sum, c) => sum + roundUp10(parseInt(qty[c.id]) || 0), 0);
  // Price is based on the GRAND TOTAL (System + Current User), "Group Buy" logic
  const currentGrandTotal = totalSystemCount + totalQty;
  const pricePerUnit = getPricePerUnit(PRICING_TIERS, currentGrandTotal);
  const activeTier = PRICING_TIERS.find(t => currentGrandTotal >= t.min);
  const currentTierMin = activeTier ? activeTier.min : 0;
  const totalPrice = Math.ceil(totalQty * pricePerUnit);

  async function fetchTotal() {
    const { data: rows, error } = await inSeason(
      supabase.from('cny_card_orders').select(cards.map(c => qtyColumn(c.id)).join(', ') + ', created_at'),
      season
    );
    if (!error && rows) {
      const sums = { ...emptyQty };
      rows.forEach(r => cards.forEach(c => { sums[c.id] += (r[qtyColumn(c.id)] || 0); }));
      setSystemCounts(sums);
    }
  }

  async function fetchSettings() {
    try {
      const { data } = await supabase
        .from('cny_card_settings')
        .select('value')
        .eq('key', settingsKey)
        .maybeSingle();
      setIsForcedOpen(data ? data.value : false);
    } catch (err) {
      console.error('Error fetching settings:', err);
    }
  }

  useEffect(() => {
    fetchTotal();
    fetchSettings();

    const channel = supabase
      .channel(`orders-${config.year}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'cny_card_orders' },
        (payload) => {
          if (!isInSeason(payload.new.created_at, season)) return;
          setSystemCounts(prev => Object.fromEntries(
            cards.map(c => [c.id, prev[c.id] + (payload.new[qtyColumn(c.id)] || 0)])
          ));
        }
      )
      .subscribe();

    const settingsChannel = supabase
      .channel(`settings-${config.year}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'cny_card_settings' },
        () => fetchSettings()
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
      supabase.removeChannel(settingsChannel);
    };
  }, []);

  // Countdown
  useEffect(() => {
    const tick = () => {
      const distance = DEADLINE - new Date();
      if (distance < 0) {
        setTimeLeft({ days: 0, hours: 0, minutes: 0, seconds: 0, expired: true });
        return false;
      }
      setTimeLeft({
        days: Math.floor(distance / (1000 * 60 * 60 * 24)),
        hours: Math.floor((distance % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60)),
        minutes: Math.floor((distance % (1000 * 60 * 60)) / (1000 * 60)),
        seconds: Math.floor((distance % (1000 * 60)) / 1000),
        expired: false
      });
      return true;
    };
    tick();
    const timer = setInterval(() => { if (!tick()) clearInterval(timer); }, 1000);
    return () => clearInterval(timer);
  }, []);



  const actuallyExpired = timeLeft.expired && !isForcedOpen;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (totalQty <= 0) {
      alert("請至少輸入數量");
      return;
    }
    setSubmitting(true);

    const finalQty = Object.fromEntries(cards.map(c => [c.id, roundUp10(qty[c.id])]));
    setQty(finalQty);
    const row = { name: name.trim(), department: department.trim(), total_price: totalPrice };
    cards.forEach(c => { row[qtyColumn(c.id)] = finalQty[c.id]; });
    const { error } = await supabase.from('cny_card_orders').insert([row]);

    if (error) {
      console.error(error);
      alert("訂購失敗，請稍後再試或聯繫管理員。\n" + error.message);
      track('order_error', { year: config.year });
    } else {
      setSuccess(true);
      // Only card counts and the estimate: no name or department.
      const params = { year: config.year, total_qty: totalQty, value: totalPrice, currency: 'TWD' };
      cards.forEach(c => { params[`qty_${c.id}`] = finalQty[c.id]; });
      params.cards = cards.filter(c => finalQty[c.id] > 0).map(c => c.name).join('+');
      track('order_submit', params);
    }
    setSubmitting(false);
  };

  const handleLookup = async (e) => {
    e.preventDefault();
    const who = lookupName.trim();
    if (!who) return;
    setLookingUp(true);
    const { data, error } = await inSeason(
      supabase
        .from('cny_card_orders')
        .select(['name', 'department', 'total_price', 'created_at', ...cards.map(c => qtyColumn(c.id))].join(', '))
        .eq('name', who),
      season
    ).order('created_at', { ascending: true });
    setLookingUp(false);
    if (error) {
      console.error(error);
      setLookupResult({ error: '查詢失敗，請稍後再試。' });
    } else {
      setLookupResult({ who, rows: data || [] });
      track('order_lookup', { year: config.year, found: (data || []).length });
    }
  };

  if (success) {
    return (
      <div className="app-container" style={{ textAlign: 'center', marginTop: '50px' }}>
        <div className="glass-card">
          <h1 style={{ color: 'var(--primary-red)', marginBottom: '0.5rem' }}>🎉 預訂成功！</h1>
          <p className="subtitle" style={{ marginBottom: '1.5rem' }}>我們已收到您的預訂需求</p>

          <div className="order-summary" style={{ textAlign: 'left', background: 'rgba(0,0,0,0.2)', padding: '20px', borderRadius: '12px', margin: '0 auto 20px', maxWidth: '400px' }}>
            <h3 style={{ borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: '10px', marginBottom: '15px', marginTop: 0, fontSize: '1.1rem', color: 'var(--text-gold)' }}>
              📋 預訂明細
            </h3>

            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px' }}>
              <span style={{ color: '#94a3b8' }}>姓名</span>
              <span style={{ fontWeight: 'bold', fontSize: '1.1rem' }}>{name}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '15px' }}>
              <span style={{ color: '#94a3b8' }}>事業體</span>
              <span style={{ fontWeight: 'bold' }}>{department}</span>
            </div>

            <div style={{ background: 'rgba(255,255,255,0.05)', padding: '10px', borderRadius: '8px', marginBottom: '15px' }}>
              {cards.filter(c => qty[c.id] > 0).map(c => (
                <div key={c.id} style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '5px' }}>
                  <span>{c.label} ({c.name})</span>
                  <span style={{ fontWeight: 'bold' }}>{qty[c.id]} 張</span>
                </div>
              ))}
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px dashed rgba(255,255,255,0.2)', paddingTop: '15px' }}>
              <span style={{ color: '#94a3b8' }}>預估總金額</span>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: '1.5rem', color: '#fbbf24', fontWeight: 'bold', lineHeight: 1 }}>
                  ${totalPrice.toLocaleString()}
                </div>
                <div style={{ fontSize: '0.8rem', color: '#64748b', marginTop: '4px' }}>
                  *最終金額依結單總量計算
                </div>
              </div>
            </div>
          </div>

          <p style={{ fontSize: '0.9rem', color: '#64748b', marginBottom: '20px' }}>
            請截圖保存此畫面作為紀錄
          </p>

          <button className="submit-btn" onClick={() => {
            setSuccess(false);
            setName('');
            setDepartment('');
            setQty(emptyQty);
            setRoundedNote({});
          }}>
            繼續預訂下一筆
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="app-main-wrapper">
      <div className="hero-section">
        <img src={config.heroImg} alt={config.heroAlt} className="hero-image" />
        <div className="hero-overlay">
          <div className="hero-content">
            <h1>{config.heroTitle}</h1>
            <p className="subtitle" style={{ marginBottom: 0 }}>
              <span className="nowrap">Designed for</span> <span className="nowrap">大誠保險經紀人</span>
            </p>
          </div>
        </div>
      </div>

      {lightboxImg && (
        <div className="lightbox-overlay" onClick={() => setLightboxImg(null)}>
          <img src={lightboxImg} className="lightbox-img" alt="Enlarged view" />
        </div>
      )}

      <div className="content-container">

        <div className="glass-card intro-card">
          <p className="intro-text">
            <span className="drop-cap">{config.introDropCap}</span>
            {config.introText}
          </p>
          <div style={{ marginTop: '1rem', color: (actuallyExpired ? '#ef4444' : 'var(--accent-gold)'), fontWeight: 'bold', fontSize: '1.2rem' }}>
            <span className="nowrap">⏳ 預訂截止時間：</span><span className="nowrap">{config.deadlineLabel}</span> {actuallyExpired && '(已結束)'} {isForcedOpen && timeLeft.expired && '(主揪已手動加開)'}
          </div>
        </div>

        <div className="glass-card large-preview-section">
          <h4 className="preview-title" style={{ marginTop: 0 }}>卡片設計細節 Preview</h4>

          {cards.map((c, i) => (
            <div key={c.id} style={{ marginBottom: i < cards.length - 1 ? '2rem' : 0 }}>
              <div className="preview-label">{c.label}: {c.name}</div>
              {c.desc && <p className="preview-desc">{c.desc}</p>}
              <div className="swipe-container">
                <div className="swipe-card">
                  <img src={c.front} alt={`${c.label} Front`} onClick={() => openImage(c.front, c, 'front', 'preview')} />
                  <div className="swipe-caption">正面 (硬幣為示意)</div>
                </div>
                <div className="swipe-card">
                  <img src={c.back} alt={`${c.label} Back`} onClick={() => openImage(c.back, c, 'back', 'preview')} />
                  <div className="swipe-caption">背面</div>
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="glass-card">
          <h3 style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span>🧧 團購優惠價</span>
            <span className="subtitle-tag">for {config.groupName}</span>
          </h3>
          <table className="price-table">
            <thead>
              <tr>
                <th>需求數量 (張)</th>
                <th>單價 (元/張)</th>
              </tr>
            </thead>
            <tbody>
              {PRICING_TIERS.filter(t => t.min > 0).map(t => t.min).sort((a, b) => a - b).map((tierQty, idx, arr) => {
                const tierPrice = getPricePerUnit(PRICING_TIERS, tierQty);
                const lowest = arr[0];
                const isActive = currentTierMin === tierQty || (currentGrandTotal < lowest && tierQty === lowest);
                const activeClass = isActive ? 'active-tier' : '';
                return (
                  <tr key={tierQty} className={activeClass}>
                    <td>{tierQty}{idx === arr.length - 1 ? '+' : ''}</td>
                    <td style={{ position: 'relative' }}>
                      <span className="price-tag">${tierPrice}</span>
                      {isActive && <span className="current-tier-badge">目前適用</span>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <div className="product-highlights" style={{ marginBottom: '1.5rem', marginTop: '0' }}>
            {config.highlights.map(h => <div key={h} className="highlight-badge">{h}</div>)}
          </div>
          <div style={{ fontSize: '0.9rem', color: 'var(--text-gold)', fontWeight: 'bold', marginTop: '1rem' }}>
            <div className="hanging-indent">* 目前全體累積數量：{totalSystemCount.toLocaleString()} 張</div>
            <div className="hanging-indent">* 您的單價將依照「全體累積總量」計算，買越多越便宜！</div>
            {config.notes.map(n => <div key={n} className="hanging-indent">* {n}</div>)}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="glass-card" id="order-form">
          <h3>📝 預訂資料</h3>

          <div className="form-group">
            <label>姓名 Name</label>
            <input type="text" required value={name} onChange={e => setName(e.target.value)} />
          </div>

          <div className="form-group">
            <label>事業體 Department</label>
            <input type="text" required value={department} onChange={e => setDepartment(e.target.value)} />
          </div>

          <div className="form-group">
            <label>預訂內容 <span style={{ fontSize: '0.8em', opacity: 0.7 }}>(點擊圖片可放大)</span></label>

            <div className="cards-selection-grid">
              {cards.map(c => {
                const q = qty[c.id];
                const pending = q > 0 && q % 10 !== 0;
                const note = roundedNote[c.id];
                return (
                  <div key={c.id} className="card-item-compact">
                    <div className="item-left">
                      <img src={c.print} className="thumb-img" onClick={() => openImage(c.print, c, 'front', 'order_form')} />
                      <div className="item-details">
                        <div className="item-title-container">
                          <span className="title-prefix">{c.label}:</span>
                          <span className="title-name">{c.name}</span>
                        </div>
                        <span className="view-back-link" onClick={() => openImage(c.back, c, 'back', 'order_form')}>查看背面</span>
                      </div>
                    </div>
                    <div className="item-right">
                      <div className="input-wrapper">
                        <input
                          type="number"
                          inputMode="numeric"
                          min="0"
                          step="10"
                          placeholder="0"
                          value={q === 0 ? '' : q}
                          onChange={e => setCardQty(c.id, parseInt(e.target.value) || 0)}
                          onBlur={() => roundCardQty(c.id)}
                        />
                        <span className="unit-label">張</span>
                      </div>
                      {pending && <div className="round-note">以 10 張為單位，將進位為 {roundUp10(q)} 張</div>}
                      {!pending && note && <div className="round-note">已自動進位：{note.from} → {note.to} 張</div>}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="total-section premium-summary">
            <div className="summary-row main-order-row">
              <span className="summary-label">您的預訂數量</span>
              <span className="summary-value">{totalQty} 張</span>
            </div>

            <div style={{ marginTop: '1rem' }}>
              <div style={{ fontSize: '0.9rem', marginBottom: '8px', color: '#94a3b8' }}>
                您的預估金額試算：
              </div>
              <table className="scenario-table">
                <thead>
                  <tr>
                    <th>全體累積</th>
                    <th>單價</th>
                    <th>您的金額</th>
                  </tr>
                </thead>
                <tbody>
                  {(() => {
                    const sortedTiers = PRICING_TIERS.slice().sort((a, b) => a.min - b.min);
                    const currentIndex = sortedTiers.findIndex(t => t.min === currentTierMin);
                    const rowsToShow = sortedTiers.slice(currentIndex, currentIndex + 2);

                    return rowsToShow.map((tier) => {
                      const isCurrentLoopTier = tier.min === currentTierMin;
                      const tierTotal = Math.ceil(totalQty * tier.price);
                      return (
                        <tr key={tier.min} className={isCurrentLoopTier ? "current-scenario" : ""}>
                          <td>
                            {tier.min}張
                            {isCurrentLoopTier && <span className="current-tag">目前</span>}
                            {!isCurrentLoopTier && tier.min > currentGrandTotal && (
                              <div style={{ fontSize: '0.75em', color: '#94a3b8' }}>
                                (差 {tier.min - currentGrandTotal} 張)
                              </div>
                            )}
                          </td>
                          <td>${tier.price}</td>
                          <td style={{ fontWeight: 'bold', color: isCurrentLoopTier ? '#fbbf24' : 'white' }}>
                            ${tierTotal.toLocaleString()}
                          </td>
                        </tr>
                      );
                    });
                  })()}
                </tbody>
              </table>
              <div className="estimated-note" style={{ marginTop: '10px', textAlign: 'right' }}>
                * 最終金額以結單時之全體總量為準
              </div>
            </div>
          </div>

          <div style={{ marginTop: '20px' }}>
            <button type="submit" className="submit-btn" disabled={submitting || totalQty <= 0 || actuallyExpired}>
              {actuallyExpired ? '已截止預訂' : (submitting ? '送出中...' : '確認預訂')}
            </button>
            {actuallyExpired && <p style={{ color: '#ef4444', marginTop: '10px' }}>預訂時間已過，感謝您的支持。</p>}
            {isForcedOpen && timeLeft.expired && <p style={{ color: '#10b981', marginTop: '10px' }}>💡 主揪已手動為您加開預訂時間！</p>}
          </div>
        </form>

        <form onSubmit={handleLookup} className="glass-card lookup-card">
          <h3>🔍 查詢我的預訂</h3>
          <p className="lookup-hint">輸入預訂時填寫的姓名，即可查看您今年送出的預訂。</p>
          <div className="lookup-row">
            <input
              type="text"
              placeholder="您的姓名"
              value={lookupName}
              onChange={e => { setLookupName(e.target.value); setLookupResult(null); }}
            />
            <button type="submit" className="lookup-btn" disabled={lookingUp || !lookupName.trim()}>
              {lookingUp ? '查詢中...' : '查詢'}
            </button>
          </div>
          {lookupResult && lookupResult.error && <p className="lookup-empty">{lookupResult.error}</p>}
          {lookupResult && lookupResult.rows && (
            lookupResult.rows.length === 0 ? (
              <p className="lookup-empty">找不到「{lookupResult.who}」的預訂，請確認姓名是否與預訂時相同。</p>
            ) : (
              <div className="lookup-list">
                {lookupResult.rows.map((r, i) => {
                  const n = cards.reduce((sum, c) => sum + (r[qtyColumn(c.id)] || 0), 0);
                  return (
                    <div key={i} className="lookup-item">
                      <div className="lookup-item-head">
                        <span>{new Date(r.created_at).toLocaleString('zh-TW', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false })}</span>
                        <span>{r.department}</span>
                      </div>
                      {cards.filter(c => r[qtyColumn(c.id)] > 0).map(c => (
                        <div key={c.id} className="lookup-line">
                          <span>{c.name}</span><span>{r[qtyColumn(c.id)]} 張</span>
                        </div>
                      ))}
                      <div className="lookup-line lookup-total">
                        <span>目前試算</span>
                        <span>${Math.ceil(n * getPricePerUnit(PRICING_TIERS, totalSystemCount)).toLocaleString()}</span>
                      </div>
                    </div>
                  );
                })}
                <p className="lookup-hint" style={{ marginBottom: 0 }}>* 試算金額依目前全體累積量計算，最終以結單時為準。如需修改或取消，請聯繫主揪。</p>
              </div>
            )
          )}
        </form>

        <div className="live-counter" title="全公司即時預訂總量">
          <div className="stats-row">
            <span>🔥 {config.groupName}累積預訂: {totalSystemCount.toLocaleString()} 張</span>
            <span className="stats-detail">( {cards.map(c => `${c.short}: ${systemCounts[c.id].toLocaleString()}`).join(' / ')} )</span>
          </div>
        </div>

        <footer className="designer-footer">
          Designed by <a href="http://evelynytliu.github.io/" target="_blank" rel="noopener noreferrer">Evelyn Y.T. Liu</a>
          <br />
          <a href="../" style={{ fontSize: '0.8rem', opacity: 0.5, textDecoration: 'none', marginTop: '10px', display: 'inline-block', marginRight: '1.5rem' }}>歷年小卡</a>
          <a href="?page=admin" style={{ fontSize: '0.8rem', opacity: 0.3, textDecoration: 'none', marginTop: '10px', display: 'inline-block' }}>主揪管理後台</a>
        </footer>

      </div>

      <div className="floating-action-group">
        {!actuallyExpired && (
          <div className="countdown-bubble">
            <div className="countdown-label">{timeLeft.expired ? '主揪手動加開中' : '距離截止還剩'}</div>
            {!timeLeft.expired && (
              <div className="countdown-time">
                {timeLeft.days}d {timeLeft.hours}h {timeLeft.minutes}m
              </div>
            )}
            {timeLeft.expired && <div className="countdown-time" style={{ fontSize: '0.8rem' }}>把握機會預訂唷！</div>}
          </div>
        )}
        <a href="#order-form" className="floating-order-btn" title="我要預訂" onClick={() => track('order_button_click', { year: config.year })}>
          🛒
        </a>
      </div>
    </div>
  );
}

export default OrderPage;
