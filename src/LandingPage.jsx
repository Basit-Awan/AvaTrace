import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import SiteHeader from './SiteHeader';
import API_BASE from './apiBase';

const steps = [
  {
    number: '01',
    title: 'Describe the project',
    description: 'Choose a road, hospital, or house and enter a few practical details.',
    snippet: <><span className="snippet-label">PROJECT TYPE</span><strong>Road construction</strong><span className="snippet-value">10 km <i>·</i> 4 lanes</span></>
  },
  {
    number: '02',
    title: 'Get an AI budget',
    description: 'A trained model estimates the total and divides it into clear cost categories.',
    snippet: <><span className="snippet-label">PREDICTED TOTAL</span><strong className="money-amount">$1,240,000</strong><span className="snippet-value">Materials <b>40%</b> <i>·</i> Labor <b>30%</b></span></>
  },
  {
    number: '03',
    title: 'Choose who gets paid',
    description: 'Assign one recipient wallet to each category and review the shares.',
    snippet: <><span className="snippet-label">MATERIALS RECIPIENT</span><strong>Construction supplier</strong><span className="mono-address snippet-value">0x84...19A2 <b>40%</b></span></>
  },
  {
    number: '04',
    title: 'Send and verify',
    description: 'Confirm once. One testnet transaction pays every listed recipient.',
    snippet: <><span className="snippet-label">PAYMENT RECEIPT</span><strong className="snippet-confirmed"><span /> Confirmed</strong><span className="mono-hash snippet-value">0x9fe2...a781 <b>↗</b></span></>
  }
];

const faqs = [
  ['Do I need crypto?', 'You do not need a personal crypto wallet to plan a project. The demo backend signs and sends the testnet transaction.'],
  ['Is real money used?', 'No. AvaTrace currently uses Avalanche Fuji testnet tokens, which have no real-world monetary value.'],
  ['What is a wallet?', 'A wallet is an address on a blockchain. In this demo, each project cost category is paid to the address you enter for it.'],
  ['What is a smart contract?', 'It is a program on the blockchain. AvaTrace calls a contract that sends the approved amounts to the listed recipients in one transaction.'],
  ['How accurate is the prediction?', 'Treat it as an estimate, not a quote. The model is trained on sample data for this demo and should not be used to approve real budgets.'],
  ['Can anyone check a payment?', 'Yes. Once confirmed, the transaction hash opens a public explorer page showing the recorded transaction.']
];

function useScrollReveal() {
  useEffect(() => {
    const elements = document.querySelectorAll('[data-reveal]');
    const reducedMotion = typeof window.matchMedia === 'function'
      && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion || !('IntersectionObserver' in window)) {
      elements.forEach((element) => element.classList.add('is-visible'));
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -30px 0px' }
    );
    elements.forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, []);
}

const roadBudgetShares = [
  { name: 'Materials', percent: 40, color: 'materials' },
  { name: 'Labor', percent: 30, color: 'labor' },
  { name: 'Equipment', percent: 20, color: 'equipment' },
  { name: 'Permits', percent: 10, color: 'permits' }
];

const budgetBlockIcons = {
  budget: (
    <>
      <rect x="5" y="3" width="14" height="18" rx="2" />
      <path d="M8 7h8M8 11h2M14 11h2M8 15h2M14 15h2" />
    </>
  ),
  materials: (
    <>
      <ellipse cx="9" cy="7" rx="6" ry="2.5" />
      <path d="M3 7v9c0 1.4 2.7 2.5 6 2.5s6-1.1 6-2.5V7M3 11.5C3 13 5.7 14 9 14s6-1 6-2.5M18 10v8M16 12h4" />
    </>
  ),
  labor: (
    <>
      <circle cx="9" cy="8" r="3" />
      <circle cx="17" cy="9" r="2.5" />
      <path d="M3.5 19c.4-3 2.3-4.5 5.5-4.5s5.1 1.5 5.5 4.5M14 14.8c3.9-.8 6.1.7 6.5 3.7" />
    </>
  ),
  equipment: (
    <>
      <path d="M4 19h16M6 17V9l6-4 6 4v8M9 17v-5h6v5M3 9h18" />
      <circle cx="12" cy="8" r="1" />
    </>
  ),
  permits: (
    <>
      <path d="M6 3.5h8l4 4V20H6zM14 3.5v4h4M9 12h6M9 15h3" />
      <path d="m13.5 17 1.5 1.5 3-3" />
    </>
  )
};

function BudgetBlockIcon({ type }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {budgetBlockIcons[type]}
    </svg>
  );
}

function BudgetBlock({ name, percent, color, index }) {
  return (
    <div className={`budget-block budget-block-${color}`} style={{ '--block-delay': `${index * 140}ms` }}>
      <BudgetBlockIcon type={color} />
      <span className="budget-block-copy">
        <span className="budget-block-name">{name}</span>
        <strong>{percent}%</strong>
      </span>
    </div>
  );
}

function BudgetAllocationAnimation() {
  return (
    <figure className="budget-visual" aria-labelledby="budget-visual-title">
      <div className="budget-visual-heading">
        <div>
          <span className="budget-visual-kicker"><i /> AVATRACE / BUDGET BUILDER</span>
          <h2 id="budget-visual-title">A budget takes shape.</h2>
        </div>
        <span className="budget-example-tag">ROAD · EXAMPLE</span>
      </div>

      <div className="budget-stack-stage">
        <div className="budget-stack">
          <div className="budget-stack-row budget-stack-row-cap">
            <div className="budget-block budget-block-total" style={{ '--block-delay': '0ms' }}>
              <BudgetBlockIcon type="budget" />
              <span className="budget-block-copy">
                <span className="budget-block-name">Project budget</span>
                <strong>100% allocated</strong>
              </span>
            </div>
          </div>
          <div className="budget-stack-row">
            {roadBudgetShares.slice(0, 2).map((share, index) => (
              <BudgetBlock key={share.name} {...share} index={index + 1} />
            ))}
          </div>
          <div className="budget-stack-row">
            {roadBudgetShares.slice(2).map((share, index) => (
              <BudgetBlock key={share.name} {...share} index={index + 3} />
            ))}
          </div>
        </div>
      </div>
      <figcaption className="budget-visual-caption">
        Default road shares · Editable before sending · Testnet example only.
      </figcaption>
    </figure>
  );
}

function LandingPage() {
  const [hash, setHash] = useState('');
  const [verifyError, setVerifyError] = useState('');
  const [verifiedUrl, setVerifiedUrl] = useState('');
  const [backendContractAddress, setBackendContractAddress] = useState('');
  const [contractLookupError, setContractLookupError] = useState(false);
  useScrollReveal();

  const configuredContractAddress = (process.env.REACT_APP_CONTRACT_ADDRESS || '').trim();
  const hasConfiguredContractAddress = /^0x[a-fA-F0-9]{40}$/.test(configuredContractAddress);
  const contractAddress = hasConfiguredContractAddress ? configuredContractAddress : backendContractAddress;
  const validContractAddress = /^0x[a-fA-F0-9]{40}$/.test(contractAddress);

  useEffect(() => {
    if (hasConfiguredContractAddress) return undefined;
    let active = true;
    fetch(`${API_BASE}/health`)
      .then(async (response) => {
        if (!response.ok) throw new Error(`Backend health request failed (${response.status}).`);
        const health = await response.json();
        if (!/^0x[a-fA-F0-9]{40}$/.test(health.contract_address || '')) {
          throw new Error('Backend health response did not include a valid contract address.');
        }
        if (active) setBackendContractAddress(health.contract_address);
      })
      .catch((error) => {
        if (active) {
          console.warn('AvaTrace could not load its contract address from the backend.', error);
          setContractLookupError(true);
        }
      });
    return () => { active = false; };
  }, [hasConfiguredContractAddress]);
  const verifyTransaction = (event) => {
    event.preventDefault();
    setVerifyError('');
    setVerifiedUrl('');
    if (!/^0x[a-fA-F0-9]{64}$/.test(hash.trim())) {
      setVerifyError('Enter a 66-character transaction hash starting with 0x.');
      return;
    }

    const url = `https://testnet.snowtrace.io/tx/${hash.trim()}`;
    setVerifiedUrl(url);
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="site-page landing-page">
      <SiteHeader />
      <main>
        <section className="hero-section content-width" aria-labelledby="hero-title">
          <div className="hero-copy">
            <h1 id="hero-title">Know the budget.<br />Pay every wallet.<br /><span>Prove it on-chain.</span></h1>
            <p className="hero-subtitle">
              AvaTrace predicts what a road, hospital or house project should cost, splits the money by category, and pays every recipient in one transaction anyone can verify.
            </p>
            <div className="hero-actions">
              <Link className="button button-primary button-large" to="/app">Plan a project <span aria-hidden="true">→</span></Link>
              <a className="button button-outline button-large" href="#how-it-works">See how it works <span aria-hidden="true">↓</span></a>
            </div>
            <Link className="sample-link" to="/app?sample=road">Try with sample data <span aria-hidden="true">↗</span></Link>
          </div>
          <div className="hero-visual">
            <BudgetAllocationAnimation />
          </div>
          <a className="hero-scroll" href="#how-it-works"><span /> SCROLL TO EXPLORE</a>
        </section>

        <section className="section-rule" id="how-it-works">
          <div className="content-width how-section">
            <div className="how-sticky" data-reveal>
              <p className="section-label"><span>01</span> HOW IT WORKS</p>
              <h2>From project idea<br />to public receipt.</h2>
              <p>Four clear steps. One transaction. A record anyone can inspect.</p>
              <Link className="inline-link" to="/app">Start planning <span aria-hidden="true">→</span></Link>
            </div>
            <div className="how-steps">
              {steps.map((step, index) => (
                <article className="how-step reveal-card" data-reveal key={step.number} style={{ '--reveal-delay': `${index * 70}ms` }}>
                  <span className="step-number">{step.number}</span>
                  <div className="step-copy">
                    <h3>{step.title}</h3>
                    <p>{step.description}</p>
                    <div className="step-snippet">{step.snippet}</div>
                  </div>
                  <span className="step-track" aria-hidden="true" />
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="section-rule flow-section">
          <div className="content-width" data-reveal>
            <div className="section-heading-block">
              <p className="section-label"><span>02</span> WHERE THE MONEY GOES</p>
              <h2>One budget. Clear destinations.</h2>
              <p>Every category maps to a recipient. AvaTrace sends the complete split together.</p>
            </div>
            <div className="flow-diagram" aria-label="Budget flows to categories, recipient wallets, then a public blockchain record">
              <div className="flow-stage">
                <span className="flow-stage-index">01</span><strong>Budget</strong><small>Project estimate</small>
              </div>
              <span className="diagram-connector" aria-hidden="true"><i /></span>
              <div className="flow-stage flow-stage-wide">
                <span className="flow-stage-index">02</span><strong>Categories</strong>
                <small className="category-chips"><i>Materials</i><i>Labor</i><i>Equipment</i><i>Permits</i></small>
              </div>
              <span className="diagram-connector" aria-hidden="true"><i /></span>
              <div className="flow-stage">
                <span className="flow-stage-index">03</span><strong>Wallets</strong><small>One per category</small>
              </div>
              <span className="diagram-connector" aria-hidden="true"><i /></span>
              <div className="flow-stage flow-stage-record">
                <span className="flow-stage-index">04</span><strong>Public record</strong><small>A verifiable receipt</small>
              </div>
            </div>
            <p className="flow-note"><span className="flow-note-mark">↳</span> All recipients are paid in a single transaction through the distribution contract.</p>
          </div>
        </section>

        <section className="section-rule outputs-section">
          <div className="content-width outputs-layout">
            <div className="section-heading-block" data-reveal>
              <p className="section-label"><span>03</span> WHAT YOU GET</p>
              <h2>A plan you can<br />read at a glance.</h2>
              <p>The estimate, its cost breakdown, and the proof of payment stay connected.</p>
            </div>
            <div className="mock-results panel" data-reveal>
              <div className="mock-results-top">
                <span className="section-label">EXAMPLE FORECAST</span>
                <span className="mock-status"><i /> ESTIMATE</span>
              </div>
              <p className="mock-project-name">Road improvement <span>10 km · 4 lanes</span></p>
              <div className="mock-total">
                <span className="section-label">PREDICTED TOTAL</span>
                <strong className="money-amount">$1,240,000</strong>
              </div>
              <div className="mock-breakdown" aria-label="Example category breakdown">
                <div className="mock-donut"><div><strong>4</strong><small>categories</small></div></div>
                <ul>
                  <li><i className="breakdown-color color-red" /><span>Materials</span><b>40%</b></li>
                  <li><i className="breakdown-color color-coral" /><span>Labor</span><b>30%</b></li>
                  <li><i className="breakdown-color color-rose" /><span>Equipment</span><b>20%</b></li>
                  <li><i className="breakdown-color color-sand" /><span>Permits</span><b>10%</b></li>
                </ul>
              </div>
              <div className="mock-receipt">
                <span className="receipt-check" aria-hidden="true">✓</span>
                <span><strong>Explorer receipt</strong><small>Example transaction hash</small></span>
                <code className="mono-hash">0x9fe2...a781</code>
              </div>
            </div>
          </div>
        </section>

        <section className="section-rule trust-section" id="trust">
          <div className="content-width trust-layout">
            <div data-reveal>
              <p className="section-label"><span>04</span> WHY YOU CAN TRUST THE RECEIPT</p>
              <h2>Not a screenshot.<br />A public record.</h2>
              <p className="trust-explainer">When a payout is confirmed, its transaction is written to Avalanche Fuji. The record can’t be quietly edited later. Share its hash and anyone can open the same explorer page.</p>
              <p className="trust-caveat">This prototype uses the testnet. Its tokens have no real-world value.</p>
            </div>
            <form className="verify-box panel" onSubmit={verifyTransaction} data-reveal>
              <div className="verify-heading">
                <span className="section-label">CHECK A PAYMENT</span>
                <span className="help-dot" title="A transaction hash is the unique ID shown when a blockchain payment is confirmed." aria-label="A transaction hash is the unique ID shown when a blockchain payment is confirmed.">?</span>
              </div>
              <label htmlFor="verify-hash">Transaction hash</label>
              <input
                id="verify-hash"
                className="mono-hash"
                value={hash}
                onChange={(event) => setHash(event.target.value)}
                placeholder="0x..."
                autoComplete="off"
                spellCheck="false"
              />
              {verifyError && <p className="form-message form-message-error" role="alert">{verifyError}</p>}
              <button className="button button-primary" type="submit">Open in explorer <span aria-hidden="true">↗</span></button>
              {verifiedUrl && <a className="verify-open-link" href={verifiedUrl} target="_blank" rel="noopener noreferrer">Open the transaction again ↗</a>}
              <p className="verify-hint">Only Fuji testnet transaction hashes are supported.</p>
            </form>
          </div>
        </section>

        <section className="section-rule details-section">
          <div className="content-width details-layout">
            <div>
              <p className="section-label"><span>05</span> UNDER THE HOOD</p>
              <h2>Built to be clear<br />about its limits.</h2>
              <p className="details-lede">A little context about the technology, without requiring you to learn it first.</p>
            </div>
            <div className="technical-stack">
              <details>
                <summary>Technical details <span aria-hidden="true">+</span></summary>
                <div className="technical-content">
                  <p><strong>Budget model</strong><span>A Random Forest model estimates project cost from the details you enter.</span></p>
                  <p><strong>Distribution</strong><span>A Solidity smart contract pays the listed recipients in one transaction.</span></p>
                  <p><strong>Network</strong><span>Avalanche Fuji is a public test network for trying blockchain applications.</span></p>
                  <p className="technical-warning">The model is trained on sample data for this demo. This is a testnet prototype, not for real funds.</p>
                </div>
              </details>
              <div className="glossary">
                <p className="section-label">QUICK GLOSSARY</p>
                <div className="glossary-terms">
                  <span><abbr title="A wallet is a blockchain address used to receive digital assets.">Wallet <i>?</i></abbr></span>
                  <span><abbr title="A smart contract is a program stored and run by a blockchain.">Smart contract <i>?</i></abbr></span>
                  <span><abbr title="Gas is the network fee required to process a blockchain transaction. The demo backend pays it.">Gas <i>?</i></abbr></span>
                  <span><abbr title="A transaction hash is a unique identifier you can use to find a payment in a block explorer.">Transaction hash <i>?</i></abbr></span>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="section-rule faq-section" id="faq">
          <div className="content-width faq-layout">
            <div>
              <p className="section-label"><span>06</span> FAQ</p>
              <h2>Good questions<br />before you start.</h2>
              <p>New to blockchain? That’s okay. AvaTrace is designed to explain each step as you go.</p>
            </div>
            <div className="faq-list">
              {faqs.map(([question, answer]) => (
                <details className="faq-item" key={question}>
                  <summary>{question}<span aria-hidden="true">+</span></summary>
                  <p>{answer}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="final-cta-section">
          <div className="content-width final-cta" data-reveal>
            <div>
              <p className="section-label">READY TO SEE IT FOR YOURSELF?</p>
              <h2>Plan a project.<br /><span>Follow every payment.</span></h2>
              <p>Start with a sample project. No wallet connection or crypto knowledge required.</p>
            </div>
            <Link className="button button-primary button-large" to="/app">Plan a project <span aria-hidden="true">→</span></Link>
          </div>
        </section>
      </main>
      <footer className="site-footer">
        <div className="content-width footer-main">
          <div className="footer-brand">
            <Link className="wordmark" to="/"><img className="wordmark-lockup" src="/avatrace-lockup-dark.png" alt="AvaTrace" /></Link>
            <p>Testnet demo. No real funds.</p>
          </div>
          <div className="footer-network"><span className="network-live-dot" /> Avalanche Fuji testnet</div>
          <div className="footer-contract">
            <span className="section-label">DISTRIBUTION CONTRACT</span>
            {validContractAddress ? (
              <a className="mono-address" href={`https://testnet.snowtrace.io/address/${contractAddress}`} target="_blank" rel="noopener noreferrer">
                {contractAddress.slice(0, 8)}...{contractAddress.slice(-6)} <span aria-hidden="true">↗</span>
              </a>
            ) : (
              <span className="footer-not-configured">
                {contractLookupError ? 'Start the backend to load its contract address.' : 'Loading the configured contract address...'}
              </span>
            )}
          </div>
          <Link className="footer-transaction-link" to="/transactions">Transactions <span aria-hidden="true">→</span></Link>
        </div>
        <div className="content-width footer-bottom">
          <span>Estimates are for demonstration only. Verify each transaction on the explorer.</span>
          <a href="https://testnet.snowtrace.io" target="_blank" rel="noopener noreferrer">Open Fuji explorer ↗</a>
        </div>
      </footer>
    </div>
  );
}

export default LandingPage;
