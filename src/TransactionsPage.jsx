import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import SiteHeader from './SiteHeader';
import { readTransactions } from './transactionStore';

const explorerTransaction = (hash) =>
  `https://testnet.snowtrace.io/tx/${hash.startsWith('0x') ? hash : `0x${hash}`}`;

function formatAmount(amount) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 2
  }).format(Number(amount) || 0);
}

function TransactionsPage() {
  const [transactions, setTransactions] = useState([]);
  const [copiedId, setCopiedId] = useState('');
  const [copyError, setCopyError] = useState('');

  useEffect(() => {
    setTransactions(readTransactions());
  }, []);

  const copyHash = async (transaction) => {
    setCopyError('');
    try {
      await navigator.clipboard.writeText(transaction.txHash);
      setCopiedId(transaction.id);
      window.setTimeout(() => setCopiedId(''), 1800);
    } catch (error) {
      console.error('Unable to copy the transaction hash.', error);
      setCopyError('Could not copy the hash. Select and copy it directly instead.');
    }
  };

  return (
    <div className="site-page">
      <SiteHeader variant="secondary" />
      <div className="testnet-banner">
        <span className="banner-dot" />
        Testnet demo. No real money is moved.
      </div>
      <main className="transactions-page content-width">
        <div className="page-overline">PUBLIC RECORDS <span>/</span> AVALANCHE FUJI</div>
        <div className="transactions-title-row">
          <div>
            <h1>Transactions</h1>
            <p className="page-lede">
              Payments completed from this browser are saved here. Every hash opens the public testnet explorer.
            </p>
          </div>
          <Link className="button button-primary" to="/app">Plan a project <span aria-hidden="true">→</span></Link>
        </div>

        {copyError && <p className="form-message form-message-error" role="alert">{copyError}</p>}

        {transactions.length === 0 ? (
          <section className="transaction-empty panel">
            <p className="section-label">YOUR ACTIVITY</p>
            <h2>No transactions yet.</h2>
            <p>After you review and confirm a testnet payout, its receipt will appear here with a link anyone can verify.</p>
            <Link className="button button-primary" to="/app">Start a project <span aria-hidden="true">→</span></Link>
          </section>
        ) : (
          <section className="transaction-list panel" aria-label="Saved transactions">
            <div className="transaction-list-heading">
              <div>
                <p className="section-label">LOCAL HISTORY</p>
                <h2>{transactions.length} {transactions.length === 1 ? 'payment' : 'payments'}</h2>
              </div>
              <p>Saved in this browser</p>
            </div>
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Project</th>
                    <th>Total</th>
                    <th>Status</th>
                    <th>Receipt</th>
                  </tr>
                </thead>
                <tbody>
                  {transactions.map((transaction) => (
                    <tr key={transaction.id}>
                      <td>{new Date(transaction.createdAt).toLocaleString()}</td>
                      <td>{transaction.projectLabel}</td>
                      <td className="money-amount">{formatAmount(transaction.totalBudget)}</td>
                      <td><span className="status-pill status-confirmed"><span /> Confirmed</span></td>
                      <td>
                        <div className="receipt-actions">
                          <button
                            className="text-button"
                            type="button"
                            onClick={() => copyHash(transaction)}
                            aria-label={`Copy transaction hash for ${transaction.projectLabel}`}
                          >
                            {copiedId === transaction.id ? 'Copied' : 'Copy hash'}
                          </button>
                          <a
                            className="text-button"
                            href={explorerTransaction(transaction.txHash)}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            Explorer <span aria-hidden="true">↗</span>
                          </a>
                        </div>
                        <code className="mono-hash table-hash">{transaction.txHash}</code>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </main>
      <footer className="site-footer">
        <div className="content-width footer-inner">
          <Link className="wordmark" to="/"><img className="wordmark-lockup" src="/avatrace-lockup-dark.png" alt="AvaTrace" /></Link>
          <span>Avalanche Fuji testnet · No real funds</span>
        </div>
      </footer>
    </div>
  );
}

export default TransactionsPage;
