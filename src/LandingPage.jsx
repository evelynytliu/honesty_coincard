import years from './years/index.js'

function LandingPage() {
  return (
    <div className="landing">
      <h1 className="landing-title">一元賀歲小卡</h1>
      <p className="landing-sub">大誠保險經紀人 · 歷年團購</p>
      <div className="landing-grid">
        {years.map((y, i) => (
          <a key={y.year} href={`./${y.year}/`} className="landing-item">
            <img src={y.heroImg} alt={y.heroAlt} />
            <div className="landing-meta">
              <span className="landing-year">{y.year}</span>
              <span className="landing-names">{y.cards.map(c => c.name).join('・')}</span>
              {i === 0 && <span className="landing-badge">本年度</span>}
            </div>
          </a>
        ))}
      </div>
      <footer className="designer-footer">
        Designed by <a href="http://evelynytliu.github.io/" target="_blank" rel="noopener noreferrer">Evelyn Y.T. Liu</a>
      </footer>
    </div>
  );
}

export default LandingPage;
