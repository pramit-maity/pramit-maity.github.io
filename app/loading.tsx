export default function Loading() {
  return (
    <div className="site-main" aria-busy="true" aria-label="Loading live GitHub portfolio">
      <div className="navbar-wrap">
        <div className="container navbar-skeleton glass">
          <span className="glass-skeleton navbar-skeleton__brand" />
          <span className="glass-skeleton navbar-skeleton__links" />
          <span className="glass-skeleton navbar-skeleton__actions" />
        </div>
      </div>

      <section className="hero">
        <div className="container">
          <div className="hero__card glass panel-lg hero-loading">
            <div className="hero-loading__copy">
              <span className="glass-skeleton hero-loading__pill" />
              <span className="glass-skeleton hero-loading__title" />
              <span className="glass-skeleton hero-loading__title hero-loading__title--short" />
              <span className="glass-skeleton hero-loading__line" />
              <span className="glass-skeleton hero-loading__line hero-loading__line--short" />
              <div className="hero-loading__chips">
                <span className="glass-skeleton hero-loading__chip" />
                <span className="glass-skeleton hero-loading__chip" />
              </div>
              <div className="hero-loading__buttons">
                <span className="glass-skeleton hero-loading__button" />
                <span className="glass-skeleton hero-loading__button" />
              </div>
            </div>
            <div className="hero-loading__visual glass-soft">
              <span className="glass-skeleton hero-loading__avatar" />
            </div>
          </div>
        </div>
      </section>

      <section className="stats-section" aria-hidden="true">
        <div className="container">
          <div className="stats-panel glass panel-lg">
            <div className="stats-grid">
              {Array.from({ length: 4 }).map((_, index) => (
                <div key={index} className="stat-tile glass-soft">
                  <span className="glass-skeleton stat-skeleton__icon" />
                  <span className="glass-skeleton stat-skeleton__value" />
                  <span className="glass-skeleton stat-skeleton__label" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="section" aria-hidden="true">
        <div className="container">
          <div className="loading-heading">
            <span className="glass-skeleton loading-heading__kicker" />
            <span className="glass-skeleton loading-heading__title" />
          </div>
          <div className="repo-grid">
            {Array.from({ length: 4 }).map((_, index) => (
              <div key={index} className="glass repo-skeleton">
                <span className="glass-skeleton repo-skeleton__media" />
                <span className="glass-skeleton repo-skeleton__line repo-skeleton__line--sm" />
                <span className="glass-skeleton repo-skeleton__line repo-skeleton__line--lg" />
                <span className="glass-skeleton repo-skeleton__line" />
                <span className="glass-skeleton repo-skeleton__line repo-skeleton__line--md" />
              </div>
            ))}
          </div>
        </div>
      </section>

      <span className="sr-only">Loading live GitHub profile, README and repositories…</span>
    </div>
  );
}
