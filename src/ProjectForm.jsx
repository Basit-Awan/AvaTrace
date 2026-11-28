import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';
import './App.css';

function SplashScreen() {
  return (
    <div className="splash-container">
      <div className="splash-content">
        <h1 className="splash-title">AvaLedger - AI & Blockchain Funds Distribution</h1>
        <div className="loading-bar">
          <div className="loading-progress"></div>
        </div>
        <p className="splash-subtitle">Optimizing Project Funding through Advanced Technologies</p>
      </div>
    </div>
  );
}

function Dashboard() {
  const [activeTab, setActiveTab] = useState('road');
  const [formData, setFormData] = useState({
    duration: 6,
    length_km: 10,
    avg_traffic: 1000,
    lanes: 2,
    beds: 100,
    special_units:2,
    floors: 5,
    area_sqm: 150,
    house_floors: 1,
    rooms: 3
  });
  const [prediction, setPrediction] = useState(null);
  const [error, setError] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [showBreakdown, setShowBreakdown] = useState(false);
  const [wallets, setWallets] = useState({});
  const [transactionResult, setTransactionResult] = useState(null);
  const [transactionHistory, setTransactionHistory] = useState([]); // New state for transaction history

  const COLORS = ['#e5233d', '#f29aa4', '#a92337', '#d2ae86', '#ece7e3'];

  const getCategoryLabel = (categoryKey, projectType) => {
    const labels = {
      road: {
        materials: 'Construction Materials',
        labor: 'Workforce & Labor',
        equipment: 'Heavy Machinery',
        permits: 'Licenses & Permits'
      },
      hospital: {
        medicines: 'Medical Supplies',
        equipment: 'Medical Equipment',
        staff: 'Medical Staff',
        facilities: 'Facility Costs'
      },
      house: {
        materials: 'Building Materials',
        labor: 'Construction Labor',
        design: 'Architecture & Design',
        utilities: 'Utility Connections'
      }
    };
    return labels[projectType][categoryKey] || categoryKey;
  };

  const getCategoryDescription = (categoryKey, projectType) => {
    const descriptions = {
      road: {
        materials: 'Concrete, asphalt, steel, and other raw materials',
        labor: 'Skilled workers, engineers, and site supervisors',
        equipment: 'Excavators, pavers, and transport vehicles',
        permits: 'Government approvals and legal documentation'
      },
      hospital: {
        medicines: 'Pharmaceuticals and medical consumables',
        equipment: 'MRI machines, surgical tools, and beds',
        staff: 'Doctors, nurses, and support personnel',
        facilities: 'Building maintenance and utilities'
      },
      house: {
        materials: 'Bricks, cement, roofing, and finishing materials',
        labor: 'Masons, carpenters, and electricians',
        design: 'Architectural plans and engineering designs',
        utilities: 'Water, electricity, and sewage connections'
      }
    };
    return descriptions[projectType][categoryKey] || 'Project cost component';
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setPrediction(null);
    setWallets({});
    setTransactionResult(null);
    setIsLoading(true);

    try {
      const payload = {
        project_type: activeTab,
        duration: parseFloat(formData.duration),
        ...(activeTab === 'road' && {
          length_km: parseFloat(formData.length_km),
          avg_traffic: parseInt(formData.avg_traffic),
          lanes: parseInt(formData.lanes)
        }),
        ...(activeTab === 'hospital' && {
          beds: parseInt(formData.beds),
          special_units: parseInt(formData.special_units),
          floors: parseInt(formData.floors)
        }),
        ...(activeTab === 'house' && {
          area_sqm: parseFloat(formData.area_sqm),
          house_floors: parseInt(formData.house_floors),
          rooms: parseInt(formData.rooms)
        })
      };

      const response = await fetch('http://localhost:5000/predict', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Prediction failed');
      
      setPrediction(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleWalletChange = (category, value) => {
    setWallets(prev => ({ ...prev, [category]: value }));
  };

  const handleDistributeFunds = async () => {
    setError(null);
    setTransactionResult(null);
    setIsLoading(true);

    try {
      const payload = {
        project_type: activeTab,
        breakdown: prediction.breakdown,
        wallets
      };

      const response = await fetch('http://localhost:5000/distribute_funds', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Fund distribution failed');

      // Create transaction details
      const newTransactions = Object.keys(wallets).map(category => ({
        walletName: getCategoryLabel(category, activeTab),
        walletAddress: wallets[category],
        txHash: data.tx_hash,
        status: 'Success' // Assuming success; adjust based on backend response
      }));

      setTransactionHistory(prev => [...prev, ...newTransactions]);
      setTransactionResult(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const renderChart = () => {
    if (!prediction) return null;
    
    const chartData = Object.entries(prediction.breakdown).map(([name, value]) => ({
      name: getCategoryLabel(name, activeTab),
      value
    }));

    return (
      <div className="chart-container">
        <ResponsiveContainer width="100%" height={320}>
          <PieChart>
            <Pie
              data={chartData}
              cx="50%"
              cy="50%"
              innerRadius={80}
              outerRadius={120}
              paddingAngle={3}
              dataKey="value"
              animationDuration={400}
            >
              {chartData.map((entry, index) => (
                <Cell 
                  key={`cell-${index}`} 
                  fill={COLORS[index % COLORS.length]}
                  stroke="#171719"
                  strokeWidth={3}
                />
              ))}
            </Pie>
            <Tooltip 
              formatter={(value) => [
                `$${value.toLocaleString(undefined, { 
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2 
                })}`,
                'Amount'
              ]}
              contentStyle={{
                background: '#1b1b1e',
                borderRadius: '6px',
                boxShadow: '0 8px 24px rgba(0,0,0,0.35)',
                border: '1px solid #38383c',
                color: '#f5f4f2'
              }}
              itemStyle={{ color: '#f5f4f2', fontSize: '12px' }}
              labelStyle={{ color: '#9b999b', fontSize: '10px' }}
            />
          </PieChart>
        </ResponsiveContainer>

        <div className="chart-legend">
          {chartData.map((entry, index) => (
            <div key={index} className="legend-item">
              <div 
                className="legend-color" 
                style={{ backgroundColor: COLORS[index % COLORS.length] }}
              />
              <span>{entry.name}</span>
            </div>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className="dashboard-container">
      <nav className="dashboard-nav">
        <div className="nav-brand">
          <a className="brand-lockup" href="/" aria-label="AvaLedger home">
            <span className="brand-symbol" aria-hidden="true">A</span>
            <span className="brand-name">ava<span>ledger</span></span>
          </a>
          <p>AI-powered public finance</p>
        </div>
        <div className="nav-links" role="group" aria-label="Project type">
          {['road', 'hospital', 'house'].map((tab) => (
            <button
              key={tab}
              type="button"
              aria-pressed={activeTab === tab}
              className={activeTab === tab ? 'active' : ''}
              onClick={() => setActiveTab(tab)}
            >
              {tab === 'road' ? 'Roads' : tab === 'hospital' ? 'Healthcare' : 'Housing'}
            </button>
          ))}
        </div>
        <div className="network-chip">
          <span className="network-indicator" />
          <span>Avalanche Fuji</span>
          <span className="network-divider" />
          <span>Testnet</span>
        </div>
      </nav>

      <div className="dashboard-content">
        <header className="dashboard-intro">
          <div className="intro-copy">
            <p className="eyebrow"><span className="eyebrow-mark" /> FUNDING WORKSPACE <span className="eyebrow-separator">/</span> PROJECT ANALYSIS</p>
            <h1>Make every dollar<br className="desktop-break" /> <span>go further.</span></h1>
            <p className="intro-description">
              Forecast project costs, shape a transparent allocation, and move funds on-chain.
            </p>
          </div>
          <div className="intro-index" aria-hidden="true">
            <span>AVA</span>
            <strong>01</strong>
            <span>LEDGER</span>
          </div>
        </header>

        <div className="overview-strip" aria-label="Platform workflow">
          <div className="overview-item">
            <span className="overview-number">01</span>
            <span><strong>Estimate</strong><small>AI-powered forecasts</small></span>
          </div>
          <div className="overview-item">
            <span className="overview-number">02</span>
            <span><strong>Allocate</strong><small>Clear cost breakdowns</small></span>
          </div>
          <div className="overview-item">
            <span className="overview-number">03</span>
            <span><strong>Distribute</strong><small>Verified on Avalanche</small></span>
          </div>
        </div>

        <div className="input-section">
          <div className="section-heading">
            <div>
              <p className="section-kicker">PROJECT INPUT</p>
              <h2>{activeTab === 'road' ? 'Road' : activeTab === 'hospital' ? 'Healthcare' : 'Housing'} project</h2>
            </div>
            <span className="step-pill">STEP 01 <span>/ 02</span></span>
          </div>
          <p className="section-description">Set the project details to generate an estimated budget and funding plan.</p>
          
          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label htmlFor="project-duration">Project duration <span>(months)</span></label>
              <div className="input-hint">Estimated completion timeline</div>
              <input
                id="project-duration"
                type="number"
                min="1"
                value={formData.duration}
                onChange={(e) => setFormData({...formData, duration: e.target.value})}
              />
            </div>

            {activeTab === 'road' && (
              <>
                <div className="form-group">
                  <label htmlFor="road-length">Road length <span>(km)</span></label>
                  <div className="input-hint">Total length of infrastructure</div>
                  <input 
                    id="road-length"
                    type="number" 
                    step="0.1"
                    min="0.1"
                    value={formData.length_km}
                    onChange={e => setFormData({...formData, length_km: e.target.value})}
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="road-traffic">Average daily traffic</label>
                  <div className="input-hint">Estimated vehicles per day</div>
                  <input 
                    id="road-traffic"
                    type="number"
                    min="100"
                    value={formData.avg_traffic}
                    onChange={e => setFormData({...formData, avg_traffic: e.target.value})}
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="road-lanes">Number of lanes</label>
                  <select
                    id="road-lanes"
                    value={formData.lanes}
                    onChange={e => setFormData({...formData, lanes: e.target.value})}
                  >
                    <option value={2}>2 Lanes</option>
                    <option value={4}>4 Lanes</option>
                    <option value={6}>6 Lanes</option>
                  </select>
                </div>
              </>
            )}

            {activeTab === 'hospital' && (
              <>
                <div className="form-group">
                  <label htmlFor="hospital-beds">Number of beds</label>
                  <div className="input-hint">Total patient beds capacity</div>
                  <input 
                    id="hospital-beds"
                    type="number"
                    min="50"
                    value={formData.beds}
                    onChange={e => setFormData({...formData, beds: e.target.value})}
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="hospital-units">Specialized medical units</label>
                  <div className="input-hint">Critical care units (ICU, NICU, etc.)</div>
                  <input 
                    id="hospital-units"
                    type="number"
                    min="1"
                    value={formData.special_units}
                    onChange={e => setFormData({...formData, special_units: e.target.value})}
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="hospital-floors">Hospital floors</label>
                  <div className="input-hint">Total number of stories in the facility</div>
                  <select
                    id="hospital-floors"
                    value={formData.floors}
                    onChange={e => setFormData({...formData, floors: e.target.value})}
                  >
                    <option value={2}>2 Floors</option>
                    <option value={4}>4 Floors</option>
                    <option value={6}>6 Floors</option>
                    <option value={8}>8 Floors</option>
                  </select>
                </div>
              </>
            )}

            {activeTab === 'house' && (
              <>
                <div className="form-group">
                  <label htmlFor="house-area">Living area <span>(sqm)</span></label>
                  <div className="input-hint">Total constructed area</div>
                  <input 
                    id="house-area"
                    type="number"
                    min="50"
                    step="5"
                    value={formData.area_sqm}
                    onChange={e => setFormData({...formData, area_sqm: e.target.value})}
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="house-floors">Number of floors</label>
                  <div className="input-hint">Storeys in the residence</div>
                  <select
                    id="house-floors"
                    value={formData.house_floors}
                    onChange={e => setFormData({...formData, house_floors: e.target.value})}
                  >
                    <option value={1}>1 Floor</option>
                    <option value={2}>2 Floors</option>
                    <option value={3}>3 Floors</option>
                  </select>
                </div>
                <div className="form-group">
                  <label htmlFor="house-rooms">Total rooms</label>
                  <div className="input-hint">Including bedrooms, bathrooms, etc.</div>
                  <input 
                    id="house-rooms"
                    type="number"
                    min="3"
                    value={formData.rooms}
                    onChange={e => setFormData({...formData, rooms: e.target.value})}
                  />
                </div>
              </>
            )}

            <button type="submit" className="submit-btn" disabled={isLoading}>
              <span>{isLoading ? 'Analyzing project...' : 'Generate funding forecast'}</span>
              <span className="button-arrow" aria-hidden="true">↗</span>
            </button>
          </form>

          {prediction && (
            <div className="wallet-section">
              <div className="section-heading wallet-heading">
                <div>
                  <p className="section-kicker">ON-CHAIN RECIPIENTS</p>
                  <h3>Where should funds go?</h3>
                </div>
                <span className="step-pill">STEP 02 <span>/ 02</span></span>
              </div>
              <p className="section-description">Add an Avalanche C-Chain wallet for each allocation category.</p>
              {Object.keys(prediction.breakdown).map((category) => (
                <div key={category} className="form-group">
                  <label htmlFor={`wallet-${category}`}>{getCategoryLabel(category, activeTab)} wallet</label>
                  <div className="input-hint">Avalanche Fuji C-Chain address for {getCategoryDescription(category, activeTab)}</div>
                  <input
                    id={`wallet-${category}`}
                    type="text"
                    autoComplete="off"
                    spellCheck="false"
                    placeholder="0x..."
                    value={wallets[category] || ''}
                    onChange={(e) => handleWalletChange(category, e.target.value)}
                  />
                </div>
              ))}
              <button 
                className="submit-btn"
                onClick={handleDistributeFunds}
                disabled={isLoading || Object.keys(wallets).length !== Object.keys(prediction.breakdown).length}
              >
                <span>{isLoading ? 'Distributing funds...' : 'Review & distribute funds'}</span>
                <span className="button-arrow" aria-hidden="true">↗</span>
              </button>
            </div>
          )}
        </div>

        <div className="results-section">
          {error && (
            <div className="error-card">
              <div className="error-icon">⚠️</div>
              <div className="error-message">{error}</div>
            </div>
          )}

          {transactionResult && (
            <div className="success-card">
              <div className="success-icon" aria-hidden="true">✓</div>
              <div className="success-message">
                <strong>Distribution confirmed</strong>
                <span>Transaction hash</span>
                <a
                  href={`https://testnet.snowtrace.io/tx/${transactionResult.tx_hash.startsWith('0x') ? transactionResult.tx_hash : `0x${transactionResult.tx_hash}`}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {transactionResult.tx_hash.slice(0, 10)}...
                  <span aria-hidden="true"> ↗</span>
                </a>
              </div>
            </div>
          )}

          {prediction && (
            <div className="results-card">
              <div className="allocation-header">
                <div>
                  <p className="section-kicker">YOUR ALLOCATION</p>
                  <h2>Funding overview</h2>
                </div>
                <span className="forecast-badge"><span /> AI FORECAST</span>
              </div>

              <div className="total-budget">
                ${prediction.total_budget.toLocaleString(undefined, { 
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2 
                })}
                <span>ESTIMATED TOTAL BUDGET</span>
              </div>
                
              {renderChart()}

              <button 
                className={`toggle-breakdown-btn ${showBreakdown ? 'active' : ''}`}
                onClick={() => setShowBreakdown(!showBreakdown)}
              >
                {showBreakdown ? 'Hide breakdown' : 'View full breakdown'}
                <span className="breakdown-chevron" aria-hidden="true">⌄</span>
              </button>

              {showBreakdown && (
                <div className="breakdown-grid">
                  {Object.entries(prediction.breakdown).map(([category, amount], index) => (
                    <div key={category} className="breakdown-item">
                      <div className="category-label">
                        <div 
                          className="color-indicator"
                          style={{ backgroundColor: COLORS[index % COLORS.length] }}
                        />
                        <div>
                          <div className="category-title">
                            {getCategoryLabel(category, activeTab)}
                          </div>
                          <div className="category-subtitle">
                            {getCategoryDescription(category, activeTab)}
                          </div>
                        </div>
                      </div>
                      <div className="category-amount">
                        ${amount.toLocaleString(undefined, {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {!prediction && !error && !transactionResult && (
            <div className="results-empty">
              <div className="empty-visual" aria-hidden="true">
                <span className="empty-ring empty-ring-outer" />
                <span className="empty-ring empty-ring-inner" />
                <span className="empty-core">A</span>
                <span className="empty-orbit empty-orbit-one" />
                <span className="empty-orbit empty-orbit-two" />
              </div>
              <p className="section-kicker">READY WHEN YOU ARE</p>
              <h2>Your forecast<br />starts here.</h2>
              <p>Choose a project type and enter its details. Your budget estimate and allocation plan will appear here.</p>
              <div className="empty-footnote"><span /> Private by design <i /> Recorded on Avalanche Fuji</div>
            </div>
          )}

        </div>

        {transactionHistory.length > 0 && (
          <div className="transaction-table">
            <div className="section-heading transaction-heading">
              <div>
                <p className="section-kicker">ON-CHAIN ACTIVITY</p>
                <h2>Transaction history</h2>
              </div>
              <span className="history-count">{transactionHistory.length.toString().padStart(2, '0')} RECORDS</span>
            </div>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>ALLOCATION</th>
                    <th>RECIPIENT</th>
                    <th>TRANSACTION</th>
                    <th>STATUS</th>
                  </tr>
                </thead>
                <tbody>
                  {transactionHistory.map((tx, index) => (
                    <tr key={index}>
                      <td>{tx.walletName}</td>
                      <td>{tx.walletAddress.slice(0, 6)}...{tx.walletAddress.slice(-4)}</td>
                      <td>
                        <a 
                          href={`https://testnet.snowtrace.io/tx/${tx.txHash.startsWith('0x') ? tx.txHash : `0x${tx.txHash}`}`}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          {tx.txHash.slice(0, 6)}...{tx.txHash.slice(-4)}
                        </a>
                      </td>
                      <td className={`status-${tx.status.toLowerCase()}`}>{tx.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
      <footer className="dashboard-footer">
        <span>AVA<i>LEDGER</i></span>
        <span>Transparent public funding, built on Avalanche Fuji.</span>
      </footer>
    </div>
  );
}

function App() {
  const [showSplash, setShowSplash] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => {
      setShowSplash(false);
    }, 3000);
    return () => clearTimeout(timer);
  }, []);

  return (
    <Router>
      <div className="App">
        {showSplash ? (
          <SplashScreen />
        ) : (
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/dashboard" element={<Dashboard />} />
          </Routes>
        )}
      </div>
    </Router>
  );
}

export default App;