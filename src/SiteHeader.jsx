import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

function SiteHeader({ variant = 'marketing' }) {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const updateScrollState = () => setScrolled(window.scrollY > 8);
    updateScrollState();
    window.addEventListener('scroll', updateScrollState, { passive: true });
    return () => window.removeEventListener('scroll', updateScrollState);
  }, []);

  return (
    <header className={`site-header ${variant === 'app' ? 'site-header-app' : ''} ${scrolled ? 'is-scrolled' : ''}`}>
      <div className="header-inner content-width">
        <Link className="wordmark" to="/" aria-label="AvaTrace home">
          <img className="wordmark-lockup" src="/avatrace-lockup-dark.png" alt="" />
        </Link>
        <nav className="site-nav" aria-label="Main navigation">
          {variant === 'app' ? (
            <>
              <Link to="/transactions">Transactions</Link>
              <Link className="header-quiet-link" to="/">Exit app</Link>
            </>
          ) : (
            <>
              <a href="/#how-it-works">How it works</a>
              <a href="/#faq">FAQ</a>
              <Link to="/transactions">Transactions</Link>
              <Link className="button button-primary header-cta" to="/app">Launch app <span aria-hidden="true">→</span></Link>
              <details className="mobile-nav-menu">
                <summary aria-label="Open navigation menu">Menu</summary>
                <div>
                  <a href="/#how-it-works">How it works</a>
                  <a href="/#faq">FAQ</a>
                  <Link to="/transactions">Transactions</Link>
                </div>
              </details>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}

export default SiteHeader;
