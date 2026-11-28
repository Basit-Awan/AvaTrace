import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';
import './App.css';

function SplashScreen() {
  return (
    <div className="splash-container">
      <div className="splash-content">
        <h1 className="splash-title">AI & Blockchain Based Funds Distribution System</h1>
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

  const COLORS = ['#2A4365', '#38B2AC', '#4299E1', '#48BB78', '#9F7AEA'];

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
        <ResponsiveContainer width="100%" height={400}>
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
                  stroke="#ffffff"
                  strokeWidth={2}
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
                background: '#ffffff',
                borderRadius: '8px',
                boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
                border: 'none'
              }}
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
          <h1>Funds Distribution System</h1>
          <p>Powered by AI & Blockchain</p>
        </div>
        <div className="nav-links">
          {['road', 'hospital', 'house'].map((tab) => (
            <button
              key={tab}
              className={activeTab === tab ? 'active' : ''}
              onClick={() => setActiveTab(tab)}
            >
              {tab.charAt(0).toUpperCase() + tab.slice(1)} Projects
            </button>
          ))}
        </div>
      </nav>

      <div className="dashboard-content">
        <div className="input-section">
          <h2>{activeTab.charAt(0).toUpperCase() + activeTab.slice(1)} Project Parameters</h2>
          
          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label>Project Duration (Months)</label>
              <div className="input-hint">Estimated completion timeline</div>
              <input
                type="number"
                min="1"
                value={formData.duration}
                onChange={(e) => setFormData({...formData, duration: e.target.value})}
              />
            </div>

            {activeTab === 'road' && (
              <>
                <div className="form-group">
                  <label>Road Length (KM)</label>
                  <div className="input-hint">Total length of infrastructure</div>
                  <input 
                    type="number" 
                    step="0.1"
                    min="0.1"
                    value={formData.length_km}
                    onChange={e => setFormData({...formData, length_km: e.target.value})}
                  />
                </div>
                <div className="form-group">
                  <label>Average Daily Traffic</label>
                  <div className="input-hint">Estimated vehicles per day</div>
                  <input 
                    type="number"
                    min="100"
                    value={formData.avg_traffic}
                    onChange={e => setFormData({...formData, avg_traffic: e.target.value})}
                  />
                </div>
                <div className="form-group">
                  <label>Number of Lanes</label>
                  <select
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
                  <label>Number of Beds</label>
                  <div className="input-hint">Total patient beds capacity</div>
                  <input 
                    type="number"
                    min="50"
                    value={formData.beds}
                    onChange={e => setFormData({...formData, beds: e.target.value})}
                  />
                </div>
                <div className="form-group">
                  <label>Specialized Medical Units</label>
                  <div className="input-hint">Critical care units (ICU, NICU, etc.)</div>
                  <input 
                    type="number"
                    min="1"
                    value={formData.special_units}
                    onChange={e => setFormData({...formData, special_units: e.target.value})}
                  />
                </div>
                <div className="form-group">
                  <label>Hospital Floors</label>
                  <div className="input-hint">Total number of stories in the facility</div>
                  <select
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
                  <label>Living Area (sqm)</label>
                  <div className="input-hint">Total constructed area</div>
                  <input 
                    type="number"
                    min="50"
                    step="5"
                    value={formData.area_sqm}
                    onChange={e => setFormData({...formData, area_sqm: e.target.value})}
                  />
                </div>
                <div className="form-group">
                  <label>Number of Floors</label>
                  <div className="input-hint">Storeys in the residence</div>
                  <select
                    value={formData.house_floors}
                    onChange={e => setFormData({...formData, house_floors: e.target.value})}
                  >
                    <option value={1}>1 Floor</option>
                    <option value={2}>2 Floors</option>
                    <option value={3}>3 Floors</option>
                  </select>
                </div>
                <div className="form-group">
                  <label>Total Rooms</label>
                  <div className="input-hint">Including bedrooms, bathrooms, etc.</div>
                  <input 
                    type="number"
                    min="3"
                    value={formData.rooms}
                    onChange={e => setFormData({...formData, rooms: e.target.value})}
                  />
                </div>
              </>
            )}

            <button type="submit" className="submit-btn" disabled={isLoading}>
              {isLoading ? 'Analyzing...' : 'Analyze Project'}
            </button>
          </form>

          {prediction && (
            <div className="wallet-section">
              <h3>Wallet Addresses for Fund Distribution</h3>
              {Object.keys(prediction.breakdown).map((category) => (
                <div key={category} className="form-group">
                  <label>{getCategoryLabel(category, activeTab)} Wallet</label>
                  <div className="input-hint">Avalanche Fuji C-Chain address for {getCategoryDescription(category, activeTab)}</div>
                  <input
                    type="text"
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
                {isLoading ? 'Distributing...' : 'Initiate Fund Distribution'}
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
              <div className="success-icon">✅</div>
              <div className="success-message">
                Funds distributed successfully!<br />
                Transaction Hash: <a 
                  href={`https://testnet.snowtrace.io/tx/${transactionResult.tx_hash.startsWith('0x') ? transactionResult.tx_hash : `0x${transactionResult.tx_hash}`}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {transactionResult.tx_hash.slice(0, 10)}...
                </a>
              </div>
            </div>
          )}

          {prediction && (
            <div className="results-card">
              <div className="allocation-header">
                <h3>AI-Optimized Fund Distribution</h3>
              </div>

              <div className="total-budget">
                ${prediction.total_budget.toLocaleString(undefined, { 
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2 
                })}
                <span>Total Predicted Budget</span>
              </div>
                
              {renderChart()}

              <button 
                className={`toggle-breakdown-btn ${showBreakdown ? 'active' : ''}`}
                onClick={() => setShowBreakdown(!showBreakdown)}
              >
                {showBreakdown ? 'Hide Detailed Breakdown' : 'Show Detailed Breakdown'}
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

          {transactionHistory.length > 0 && (
            <div className="transaction-table">
              <h3>Transaction History</h3>
              <table>
                <thead>
                  <tr>
                    <th>Wallet Name</th>
                    <th>Wallet Address</th>
                    <th>Transaction Hash</th>
                    <th>Status</th>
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
          )}
        </div>
      </div>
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