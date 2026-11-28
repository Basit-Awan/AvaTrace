import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import SiteHeader from './SiteHeader';
import { readTransactions, writeTransactions } from './transactionStore';

const API_BASE = 'http://localhost:5000';
const EXPLORER_BASE = 'https://testnet.snowtrace.io';
const PROJECTS = [
  { id: 'road', title: 'Road', description: 'Build or improve a public road.', mark: 'R' },
  { id: 'hospital', title: 'Hospital', description: 'Plan a healthcare facility.', mark: 'H' },
  { id: 'house', title: 'House', description: 'Estimate a residential build.', mark: '⌂' }
];
const INITIAL_VALUES = {
  duration: '6',
  length_km: '10',
  avg_traffic: '1000',
  lanes: '2',
  beds: '100',
  special_units: '2',
  floors: '4',
  area_sqm: '150',
  house_floors: '1',
  rooms: '3'
};
const SAMPLE_VALUES = {
  road: { duration: '8', length_km: '12', avg_traffic: '2400', lanes: '4' },
  hospital: { duration: '18', beds: '180', special_units: '5', floors: '6' },
  house: { duration: '10', area_sqm: '240', house_floors: '2', rooms: '6' }
};
const COLORS = ['#800D35', '#A52A52', '#D9829F', '#F2C5D0', '#D8C3CA'];
const STEPS = ['Project', 'Budget', 'Recipients', 'Review', 'Done'];

const FIELDS = {
  road: [
    { key: 'duration', label: 'Project duration', unit: 'months', min: 1, max: 120, step: 1, example: '8', hint: 'How long do you expect construction to take?' },
    { key: 'length_km', label: 'Road length', unit: 'km', min: 0.1, max: 1000, step: 0.1, example: '12', hint: 'Total length of road to build or improve.' },
    { key: 'avg_traffic', label: 'Average daily traffic', unit: 'vehicles / day', min: 100, max: 1000000, step: 1, example: '2,400', hint: 'Estimated number of vehicles using the road each day.' },
    { key: 'lanes', label: 'Number of lanes', min: 2, max: 6, options: ['2', '4', '6'], hint: 'Select the planned number of lanes.' }
  ],
  hospital: [
    { key: 'duration', label: 'Project duration', unit: 'months', min: 1, max: 120, step: 1, example: '18', hint: 'How long do you expect construction to take?' },
    { key: 'beds', label: 'Patient beds', unit: 'beds', min: 50, max: 5000, step: 1, example: '180', hint: 'Total inpatient bed capacity.' },
    { key: 'special_units', label: 'Specialized medical units', unit: 'units', min: 1, max: 100, step: 1, example: '5', hint: 'Include units such as ICU, NICU, or emergency care.' },
    { key: 'floors', label: 'Hospital floors', unit: 'floors', min: 2, max: 8, options: ['2', '4', '6', '8'], hint: 'Choose the planned number of floors.' }
  ],
  house: [
    { key: 'duration', label: 'Project duration', unit: 'months', min: 1, max: 120, step: 1, example: '10', hint: 'How long do you expect construction to take?' },
    { key: 'area_sqm', label: 'Living area', unit: 'm²', min: 50, max: 5000, step: 5, example: '240', hint: 'Total constructed floor area.' },
    { key: 'house_floors', label: 'Number of floors', unit: 'floors', min: 1, max: 3, options: ['1', '2', '3'], hint: 'Choose the number of storeys.' },
    { key: 'rooms', label: 'Total rooms', unit: 'rooms', min: 3, max: 100, step: 1, example: '6', hint: 'Count bedrooms, bathrooms, and shared rooms.' }
  ]
};

function projectName(type) {
  return PROJECTS.find((project) => project.id === type)?.title || 'Project';
}

function categoryName(key, projectType) {
  const labels = {
    road: { materials: 'Construction materials', labor: 'Workforce & labor', equipment: 'Heavy equipment', permits: 'Permits & licenses' },
    hospital: { medicines: 'Medical supplies', equipment: 'Medical equipment', staff: 'Medical staff', facilities: 'Facility costs' },
    house: { materials: 'Building materials', labor: 'Construction labor', design: 'Architecture & design', utilities: 'Utility connections' }
  };
  return labels[projectType]?.[key] || key.replace(/_/g, ' ');
}

function categoryReason(key, projectType) {
  const reasons = {
    materials: 'materials and supplies required for construction',
    labor: 'the skilled workforce needed to complete the project',
    equipment: 'equipment and specialist tools for delivery',
    permits: 'approvals, licenses, and required documentation',
    medicines: 'medical supplies and pharmaceuticals',
    staff: 'clinical and support staff',
    facilities: 'facility operations and utilities',
    design: 'architecture and engineering work',
    utilities: 'water, electricity, and sewage connections'
  };
  return `${categoryName(key, projectType)} covers ${reasons[key] || 'this part of the project'}.`;
}

function formatMoney(value) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(Number(value) || 0);
}

function CountUpAmount({ value }) {
  const [amount, setAmount] = useState(0);

  useEffect(() => {
    const target = Number(value) || 0;
    const reducedMotion = typeof window.matchMedia === 'function'
      && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) {
      setAmount(target);
      return undefined;
    }

    const startedAt = Date.now();
    const duration = 650;
    const updateAmount = () => {
      const progress = Math.min(1, (Date.now() - startedAt) / duration);
      const eased = 1 - ((1 - progress) ** 3);
      setAmount(target * eased);
      if (progress === 1) window.clearInterval(timer);
    };
    const timer = window.setInterval(updateAmount, 24);
    updateAmount();
    return () => window.clearInterval(timer);
  }, [value]);

  return formatMoney(amount);
}

function initialPercentages(breakdown, total) {
  const entries = Object.entries(breakdown);
  if (!entries.length || !total) return {};
  const values = entries.map(([, amount]) => Number(((Number(amount) / Number(total)) * 100).toFixed(1)));
  const roundedTotal = values.reduce((sum, value) => sum + value, 0);
  values[values.length - 1] = Number((values[values.length - 1] + 100 - roundedTotal).toFixed(1));
  return Object.fromEntries(entries.map(([category], index) => [category, String(values[index])]));
}

function evenPercentages(categories) {
  if (!categories.length) return {};
  const share = Math.floor((1000 / categories.length)) / 10;
  const values = categories.map(() => share);
  values[values.length - 1] = Number((100 - share * (categories.length - 1)).toFixed(1));
  return Object.fromEntries(categories.map((category, index) => [category, String(values[index])]));
}

function getAdjustedBreakdown(total, categories, percentages) {
  let assigned = 0;
  return Object.fromEntries(categories.map(([category], index) => {
    const amount = index === categories.length - 1
      ? Number((Number(total) - assigned).toFixed(2))
      : Number((Number(total) * (Number(percentages[category]) || 0) / 100).toFixed(2));
    assigned += amount;
    return [category, amount];
  }));
}

function explainError(error, operation) {
  const message = String(error?.message || '');
  if (/failed to fetch|networkerror|load failed|fetch failed/i.test(message)) {
    return 'AvaTrace could not reach the funding service. Check that the backend is running, then try again.';
  }
  if (/invalid wallet address/i.test(message)) {
    return 'One of the recipient addresses was rejected. Check each address and make sure it starts with 0x.';
  }
  if (/insufficient balance/i.test(message)) {
    return 'The demo sender does not have enough Fuji test tokens for this payout. Fund its testnet account, then retry.';
  }
  if (operation === 'predict') {
    return 'The budget estimate could not be calculated. Check the project details and try again.';
  }
  return 'The backend could not confirm the payout. Check the Fuji explorer before retrying in case the transaction was already sent.';
}

function Stepper({ currentStep, onStepChange }) {
  return (
    <ol className="wizard-stepper" aria-label="Project setup progress">
      {STEPS.map((label, index) => (
        <li className={index === currentStep ? 'is-current' : index < currentStep ? 'is-complete' : ''} key={label}>
          <button type="button" onClick={() => index < currentStep && onStepChange(index)} aria-current={index === currentStep ? 'step' : undefined} disabled={index > currentStep}>
            <span className="stepper-index">{index < currentStep ? '✓' : `0${index + 1}`}</span>
            <span className="stepper-label">{label}</span>
          </button>
        </li>
      ))}
    </ol>
  );
}

function ProjectForm() {
  const [searchParams] = useSearchParams();
  const querySample = searchParams.get('sample');
  const validSample = Object.prototype.hasOwnProperty.call(SAMPLE_VALUES, querySample);
  const [projectType, setProjectType] = useState(validSample ? querySample : 'road');
  const [formData, setFormData] = useState(() => ({
    ...INITIAL_VALUES,
    ...(validSample ? SAMPLE_VALUES[querySample] : {})
  }));
  const [step, setStep] = useState(0);
  const [prediction, setPrediction] = useState(null);
  const [percentages, setPercentages] = useState({});
  const [wallets, setWallets] = useState({});
  const [recipientNames, setRecipientNames] = useState({});
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [confirmationOpen, setConfirmationOpen] = useState(false);
  const [transaction, setTransaction] = useState(null);
  const [copied, setCopied] = useState(false);
  const [historyWarning, setHistoryWarning] = useState('');
  const cancelButtonRef = useRef(null);
  const confirmationRef = useRef(null);
  const confirmTriggerRef = useRef(null);
  const doneHeadingRef = useRef(null);

  const categories = useMemo(
    () => prediction ? Object.entries(prediction.breakdown) : [],
    [prediction]
  );
  const categoryKeys = categories.map(([category]) => category);
  const percentageTotal = categoryKeys.reduce((sum, category) => sum + (Number(percentages[category]) || 0), 0);
  const adjustedBreakdown = prediction
    ? getAdjustedBreakdown(prediction.total_budget, categories, percentages)
    : {};
  const adjustedEntries = Object.entries(adjustedBreakdown);
  const isPercentageTotalValid = Math.abs(percentageTotal - 100) < 0.001;
  const arePercentagesValid = isPercentageTotalValid && categoryKeys.every((category) => {
    const value = Number(percentages[category]);
    return Number.isFinite(value) && value >= 1 && value <= 100;
  });
  const areWalletsValid = categoryKeys.length > 0 && categoryKeys.every((category) => /^0x[a-fA-F0-9]{40}$/.test(wallets[category] || ''));

  useEffect(() => {
    if (!confirmationOpen) return undefined;
    cancelButtonRef.current?.focus();
    const handleDialogKeys = (event) => {
      if (event.key === 'Escape') {
        setConfirmationOpen(false);
        window.setTimeout(() => confirmTriggerRef.current?.focus(), 0);
      }
      if (event.key === 'Tab') {
        const focusable = confirmationRef.current?.querySelectorAll('button:not(:disabled), a[href], input:not(:disabled)');
        if (!focusable?.length) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener('keydown', handleDialogKeys);
    return () => window.removeEventListener('keydown', handleDialogKeys);
  }, [confirmationOpen]);

  useEffect(() => {
    if (step === 4) doneHeadingRef.current?.focus();
  }, [step]);

  const closeConfirmation = () => {
    setConfirmationOpen(false);
    window.setTimeout(() => confirmTriggerRef.current?.focus(), 0);
  };

  const chooseProject = (type) => {
    setProjectType(type);
    setPrediction(null);
    setPercentages({});
    setWallets({});
    setError('');
  };

  const loadSample = (type = projectType) => {
    setProjectType(type);
    setFormData({ ...INITIAL_VALUES, ...SAMPLE_VALUES[type] });
    setPrediction(null);
    setPercentages({});
    setWallets({});
    setError('');
    setFieldErrors({});
  };

  const validateFields = () => {
    const nextErrors = {};
    FIELDS[projectType].forEach((field) => {
      const value = Number(formData[field.key]);
      if (!formData[field.key] || !Number.isFinite(value)) {
        nextErrors[field.key] = 'Enter a number to continue.';
      } else if (value < field.min || value > field.max) {
        nextErrors[field.key] = `Enter a value from ${field.min} to ${field.max}${field.unit ? ` ${field.unit}` : ''}.`;
      }
    });
    setFieldErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const calculateBudget = async (event) => {
    event.preventDefault();
    setError('');
    if (!validateFields()) return;

    setIsLoading(true);
    try {
      const payload = {
        project_type: projectType,
        duration: parseFloat(formData.duration),
        ...(projectType === 'road' && {
          length_km: parseFloat(formData.length_km),
          avg_traffic: parseInt(formData.avg_traffic, 10),
          lanes: parseInt(formData.lanes, 10)
        }),
        ...(projectType === 'hospital' && {
          beds: parseInt(formData.beds, 10),
          special_units: parseInt(formData.special_units, 10),
          floors: parseInt(formData.floors, 10)
        }),
        ...(projectType === 'house' && {
          area_sqm: parseFloat(formData.area_sqm),
          house_floors: parseInt(formData.house_floors, 10),
          rooms: parseInt(formData.rooms, 10)
        })
      };
      const response = await fetch(`${API_BASE}/predict`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Prediction failed.');
      if (!Number.isFinite(Number(data.total_budget)) || !data.breakdown || !Object.keys(data.breakdown).length) {
        throw new Error('The budget service returned an incomplete estimate.');
      }

      setPrediction(data);
      setPercentages(initialPercentages(data.breakdown, data.total_budget));
      setRecipientNames(Object.fromEntries(Object.keys(data.breakdown).map((category) => [category, categoryName(category, projectType)])));
      setWallets({});
    } catch (requestError) {
      console.error('Unable to calculate a project budget.', requestError);
      setError(explainError(requestError, 'predict'));
    } finally {
      setIsLoading(false);
    }
  };

  const updatePercentage = (category, value) => {
    setPercentages((previous) => ({ ...previous, [category]: value }));
  };

  const updateWallet = (category, value) => {
    setWallets((previous) => ({ ...previous, [category]: value.trim() }));
  };

  const fillDemoRecipients = () => {
    const demoAddresses = [
      '0x0000000000000000000000000000000000000011',
      '0x0000000000000000000000000000000000000022',
      '0x0000000000000000000000000000000000000033',
      '0x0000000000000000000000000000000000000044',
      '0x0000000000000000000000000000000000000055'
    ];
    setWallets(Object.fromEntries(categoryKeys.map((category, index) => [category, demoAddresses[index]])));
  };

  const beginDistribution = async () => {
    setConfirmationOpen(false);
    setError('');
    setHistoryWarning('');
    if (!arePercentagesValid) {
      setError('Set each category share to at least 1% and make the total exactly 100% before sending.');
      setStep(2);
      return;
    }
    if (!areWalletsValid) {
      setError('Add a valid 0x wallet address for every category before sending.');
      setStep(2);
      return;
    }

    setIsLoading(true);
    try {
      const payload = {
        project_type: projectType,
        breakdown: adjustedBreakdown,
        wallets: Object.fromEntries(categoryKeys.map((category) => [category, wallets[category]]))
      };
      const response = await fetch(`${API_BASE}/distribute_funds`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Fund distribution failed.');
      if (!data.tx_hash) throw new Error('The backend did not return a transaction hash.');

      const savedTransaction = {
        id: `${Date.now()}-${data.tx_hash}`,
        createdAt: new Date().toISOString(),
        projectType,
        projectLabel: `${projectName(projectType)} project`,
        totalBudget: Number(prediction.total_budget),
        status: 'confirmed',
        txHash: data.tx_hash,
        breakdown: adjustedBreakdown,
        wallets: Object.fromEntries(categoryKeys.map((category) => [category, wallets[category]]))
      };
      const history = readTransactions();
      if (!writeTransactions([savedTransaction, ...history])) {
        setHistoryWarning('Payment confirmed, but this browser could not save the receipt locally. Copy the hash below.');
      }
      setTransaction(savedTransaction);
      setStep(4);
    } catch (requestError) {
      console.error('Unable to complete fund distribution.', requestError);
      setError(explainError(requestError, 'distribute'));
      setStep(3);
    } finally {
      setIsLoading(false);
    }
  };

  const copyTransactionHash = async () => {
    try {
      await navigator.clipboard.writeText(transaction.txHash);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch (copyError) {
      console.error('Unable to copy the transaction hash.', copyError);
      setError('Could not copy the hash. Select and copy it directly instead.');
    }
  };

  const resetProject = () => {
    setStep(0);
    setProjectType('road');
    setFormData({ ...INITIAL_VALUES });
    setPrediction(null);
    setPercentages({});
    setWallets({});
    setRecipientNames({});
    setTransaction(null);
    setError('');
    setHistoryWarning('');
  };

  const chartData = adjustedEntries.map(([category, value]) => ({
    name: categoryName(category, projectType),
    value
  }));
  const largestCategory = adjustedEntries.reduce(
    (largest, current) => Number(current[1]) > Number(largest[1]) ? current : largest,
    ['', 0]
  );
  const transactionHash = transaction?.txHash || '';
  const explorerLink = transactionHash
    ? `${EXPLORER_BASE}/tx/${transactionHash.startsWith('0x') ? transactionHash : `0x${transactionHash}`}`
    : '';

  return (
    <div className="site-page app-page">
      <SiteHeader variant="app" />
      <div className="testnet-banner">
        <span className="banner-dot" />
        Testnet demo. No real money is moved.
        <span className="banner-separator">·</span>
        <span>Payments are sent on Avalanche Fuji</span>
      </div>
      <main className="wizard-page content-width">
        <div className="wizard-intro">
          <div>
            <p className="page-overline">PROJECT FUNDING <span>/</span> GUIDED SETUP</p>
            <h1>{step === 4 ? 'Payment receipt' : 'Plan a project'}</h1>
            <p>Follow each step. You can review every amount before any testnet payment is sent.</p>
          </div>
          {step < 4 && <Link className="wizard-explainer-link" to="/#how-it-works">How this works <span aria-hidden="true">↗</span></Link>}
        </div>

        <Stepper currentStep={step} onStepChange={(nextStep) => { setError(''); setStep(nextStep); }} />
        {error && <div className="form-message form-message-error wizard-alert" role="alert"><span aria-hidden="true">!</span>{error}</div>}
        {historyWarning && <div className="form-message form-message-warning wizard-alert" role="status">{historyWarning}</div>}

        {step === 0 && (
          <section className="wizard-panel panel" aria-labelledby="project-step-title">
            <div className="wizard-panel-heading">
              <p className="section-label">STEP 01 <span>/ 05</span></p>
              <h2 id="project-step-title">What are you planning?</h2>
              <p>Choose the kind of public infrastructure project you want to estimate.</p>
            </div>
            <div className="project-choice-grid">
              {PROJECTS.map((project) => (
                <button
                  type="button"
                  className={`project-choice ${projectType === project.id ? 'is-selected' : ''}`}
                  key={project.id}
                  aria-pressed={projectType === project.id}
                  onClick={() => chooseProject(project.id)}
                >
                  <span className="choice-mark" aria-hidden="true">{project.mark}</span>
                  <span className="choice-copy"><strong>{project.title}</strong><small>{project.description}</small></span>
                  <span className="choice-radio" aria-hidden="true" />
                </button>
              ))}
            </div>
            <div className="wizard-panel-footer">
              <button className="text-button sample-action" type="button" onClick={() => loadSample()}>
                <span aria-hidden="true">↳</span> Use sample data
              </button>
              <button className="button button-primary" type="button" onClick={() => { setError(''); setStep(1); }}>
                Continue to project details <span aria-hidden="true">→</span>
              </button>
            </div>
          </section>
        )}

        {step === 1 && (
          <section className="wizard-panel panel" aria-labelledby="budget-step-title">
            <div className="wizard-panel-heading">
              <p className="section-label">STEP 02 <span>/ 05</span></p>
              <h2 id="budget-step-title">Add project details</h2>
              <p>These details help the model estimate the likely project cost. Use the examples as a guide.</p>
            </div>
            <form className="project-details-form" onSubmit={calculateBudget} noValidate>
              <div className="field-grid">
                {FIELDS[projectType].map((field) => (
                  <div className={`form-field ${fieldErrors[field.key] ? 'has-error' : ''}`} key={field.key}>
                    <label htmlFor={`field-${field.key}`}>
                      {field.label} {field.unit && <span className="field-unit">({field.unit})</span>}
                    </label>
                    <p className="field-hint">{field.hint}{field.example && <span> Example: {field.example}</span>}</p>
                    {field.options ? (
                      <select
                        id={`field-${field.key}`}
                        value={formData[field.key]}
                        onChange={(event) => setFormData((previous) => ({ ...previous, [field.key]: event.target.value }))}
                        aria-describedby={fieldErrors[field.key] ? `error-${field.key}` : undefined}
                      >
                        {field.options.map((option) => <option value={option} key={option}>{option} {field.unit}</option>)}
                      </select>
                    ) : (
                      <input
                        id={`field-${field.key}`}
                        type="number"
                        inputMode="decimal"
                        min={field.min}
                        max={field.max}
                        step={field.step}
                        value={formData[field.key]}
                        onChange={(event) => setFormData((previous) => ({ ...previous, [field.key]: event.target.value }))}
                        aria-invalid={Boolean(fieldErrors[field.key])}
                        aria-describedby={fieldErrors[field.key] ? `error-${field.key}` : undefined}
                      />
                    )}
                    <span className="field-range">Allowed: {field.min}–{field.max}{field.unit ? ` ${field.unit}` : ''}</span>
                    {fieldErrors[field.key] && <span className="field-error" id={`error-${field.key}`}>{fieldErrors[field.key]}</span>}
                  </div>
                ))}
              </div>
              {isLoading ? (
                <div className="loading-estimate" role="status" aria-live="polite">
                  <span className="skeleton-line skeleton-line-short" />
                  <span className="skeleton-line skeleton-line-long" />
                  <span className="skeleton-block" />
                  <span className="sr-only">Calculating your project budget</span>
                </div>
              ) : (
                <button className="button button-primary" type="submit">Calculate budget <span aria-hidden="true">→</span></button>
              )}
            </form>

            {prediction && !isLoading && (
              <div className="forecast-result" aria-live="polite">
                <div className="forecast-result-heading">
                  <div>
                    <p className="section-label">YOUR BUDGET ESTIMATE</p>
                    <h3 className="money-amount"><CountUpAmount value={prediction.total_budget} /></h3>
                    <p>AI estimate for a {projectName(projectType).toLowerCase()} project</p>
                  </div>
                  <span className="estimate-badge">ESTIMATE <span className="help-dot" title="This estimate is generated by a model trained on sample data. It is not a quote or a guarantee." aria-label="This estimate is generated by a model trained on sample data. It is not a quote or a guarantee.">?</span></span>
                </div>
                <p className="allocation-intro">Adjust each share to match your plan. Shares must add up to 100%; the amounts update automatically.</p>
                <div className="forecast-breakdown">
                  <div className="forecast-chart">
                    <ResponsiveContainer width="100%" height={230}>
                      <PieChart>
                        <Pie data={chartData} dataKey="value" nameKey="name" innerRadius={62} outerRadius={94} paddingAngle={3} animationDuration={400}>
                          {chartData.map((entry, index) => <Cell key={entry.name} fill={COLORS[index % COLORS.length]} stroke="#260A16" strokeWidth={3} />)}
                        </Pie>
                        <Tooltip
                          formatter={(value) => [formatMoney(value), 'Estimated amount']}
                          contentStyle={{ background: 'var(--surface)', border: '1px solid var(--border-strong)', borderRadius: '12px', color: 'var(--text)' }}
                          labelStyle={{ color: 'var(--muted)' }}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="category-table">
                    <div className="category-table-head"><span>PROJECT CATEGORY</span><span>SHARE</span><span>ESTIMATED AMOUNT</span></div>
                    {categories.map(([category], index) => (
                      <div className="category-table-row" key={category}>
                        <span className="category-table-name"><i style={{ backgroundColor: COLORS[index % COLORS.length] }} />{categoryName(category, projectType)}</span>
                        <label className="percentage-input-wrap" aria-label={`${categoryName(category, projectType)} percentage`}>
                          <input
                            type="number"
                            min="1"
                            max="100"
                            step="0.1"
                            value={percentages[category] ?? ''}
                            aria-invalid={!Number.isFinite(Number(percentages[category])) || Number(percentages[category]) < 1 || Number(percentages[category]) > 100}
                            onChange={(event) => updatePercentage(category, event.target.value)}
                            aria-label={`${categoryName(category, projectType)} share in percent`}
                          />
                          <span>%</span>
                        </label>
                        <span className="money-amount category-money">{formatMoney(adjustedBreakdown[category])}</span>
                      </div>
                    ))}
                    <div className={`percentage-total ${arePercentagesValid ? 'is-valid' : 'is-invalid'}`} role="status">
                      <span>Total share</span>
                      <strong>{percentageTotal.toFixed(1)}% <i aria-hidden="true">{arePercentagesValid ? '✓' : '!'}</i></strong>
                    </div>
                  </div>
                </div>
                {largestCategory[0] && (
                  <p className="allocation-reason">
                    <span className="reason-mark" aria-hidden="true">↳</span>
                    {categoryName(largestCategory[0], projectType)} is the largest share at {Number(percentages[largestCategory[0]] || 0).toFixed(1)}%. {categoryReason(largestCategory[0], projectType)}
                  </p>
                )}
                <div className="wizard-panel-footer">
                  <button className="text-button" type="button" onClick={() => { setPrediction(null); setStep(0); }}>← Change project</button>
                  <button className="button button-primary" type="button" disabled={!arePercentagesValid} onClick={() => { setError(''); setStep(2); }}>
                    Choose recipients <span aria-hidden="true">→</span>
                  </button>
                </div>
                {!arePercentagesValid && <p className="inline-hint">Set every share to at least 1% and make the total exactly 100% to continue.</p>}
              </div>
            )}
          </section>
        )}

        {step === 2 && prediction && (
          <section className="wizard-panel panel" aria-labelledby="recipients-step-title">
            <div className="wizard-panel-heading">
              <p className="section-label">STEP 03 <span>/ 05</span></p>
              <h2 id="recipients-step-title">Who should receive each share?</h2>
              <p>Enter one recipient wallet for each category. A wallet is an address that can receive funds on Avalanche Fuji.</p>
            </div>
            <div className="recipient-tools">
              <button className="text-button" type="button" onClick={() => setPercentages(evenPercentages(categoryKeys))}>Split evenly</button>
              <button className="text-button" type="button" onClick={fillDemoRecipients}>Fill demo addresses</button>
            </div>
            <p className="demo-address-warning">Demo addresses are examples only. Use a wallet you control if you want to keep testnet tokens sent to it.</p>
            <div className="recipient-list">
              {categories.map(([category], index) => {
                const address = wallets[category] || '';
                const isAddressValid = /^0x[a-fA-F0-9]{40}$/.test(address);
                return (
                  <div className="recipient-row" key={category}>
                    <span className="recipient-number">{String(index + 1).padStart(2, '0')}</span>
                    <div className="recipient-category">
                      <strong>{categoryName(category, projectType)}</strong>
                      <span className="money-amount">{formatMoney(adjustedBreakdown[category])}</span>
                    </div>
                    <div className="form-field recipient-name-field">
                      <label htmlFor={`recipient-name-${category}`}>Recipient name</label>
                      <input
                        id={`recipient-name-${category}`}
                        value={recipientNames[category] || ''}
                        onChange={(event) => setRecipientNames((previous) => ({ ...previous, [category]: event.target.value }))}
                        placeholder="e.g. Road materials supplier"
                      />
                    </div>
                    <div className="form-field recipient-address-field">
                      <label htmlFor={`recipient-address-${category}`}>Wallet address</label>
                      <div className={`address-input-wrap ${isAddressValid ? 'address-valid' : ''}`}>
                        <input
                          id={`recipient-address-${category}`}
                          className="mono-address"
                          value={address}
                          onChange={(event) => updateWallet(category, event.target.value)}
                          placeholder="0x..."
                          autoComplete="off"
                          spellCheck="false"
                          aria-invalid={Boolean(address) && !isAddressValid}
                          aria-describedby={`recipient-address-help-${category}`}
                        />
                        {isAddressValid && <span className="address-check" aria-label="Valid wallet address">✓</span>}
                      </div>
                      <span className="field-hint" id={`recipient-address-help-${category}`}>
                        {address && !isAddressValid ? 'Enter a 42-character address starting with 0x.' : 'Avalanche C-Chain address'}
                      </span>
                    </div>
                    <label className="recipient-share-field">
                      <span>Share</span>
                      <span className="percentage-input-wrap">
                        <input
                          type="number"
                          min="1"
                          max="100"
                          step="0.1"
                          value={percentages[category] ?? ''}
                          onChange={(event) => updatePercentage(category, event.target.value)}
                          aria-label={`${categoryName(category, projectType)} share in percent`}
                        />
                        <i>%</i>
                      </span>
                    </label>
                  </div>
                );
              })}
            </div>
            <div className={`recipient-total ${isPercentageTotalValid && areWalletsValid ? 'is-valid' : ''}`} role="status">
              <span><strong>{categoryKeys.length}</strong> recipient wallets</span>
              <span>Allocation total <strong>{percentageTotal.toFixed(1)}% {arePercentagesValid ? '✓' : '(shares must total 100%)'}</strong></span>
            </div>
            <div className="wizard-panel-footer">
              <button className="text-button" type="button" onClick={() => { setError(''); setStep(1); }}>← Back to budget</button>
              <button className="button button-primary" type="button" disabled={!areWalletsValid || !arePercentagesValid} onClick={() => { setError(''); setStep(3); }}>
                Review payment <span aria-hidden="true">→</span>
              </button>
            </div>
            {!areWalletsValid && <p className="inline-hint">Enter a valid address for every recipient. Address format: 0x followed by 40 letters or numbers.</p>}
            {!arePercentagesValid && <p className="inline-hint inline-hint-error">Each share must be at least 1%, and the category shares must total exactly 100%.</p>}
          </section>
        )}

        {step === 3 && prediction && (
          <section className="wizard-panel panel" aria-labelledby="review-step-title">
            <div className="wizard-panel-heading">
              <p className="section-label">STEP 04 <span>/ 05</span></p>
              <h2 id="review-step-title">Review before sending</h2>
              <p>Nothing is sent until you confirm. This creates one transaction to pay all listed recipients.</p>
            </div>
            <div className="review-summary">
              <div><span>PROJECT</span><strong>{projectName(projectType)} project</strong></div>
              <div><span>ESTIMATED TOTAL</span><strong className="money-amount">{formatMoney(prediction.total_budget)}</strong></div>
              <div><span>NETWORK</span><strong>Avalanche Fuji <small>Testnet</small></strong></div>
            </div>
            <p className="review-statement">
              You are about to send <strong className="money-amount">{formatMoney(prediction.total_budget)}</strong> to <strong>{categoryKeys.length} wallets</strong> on Avalanche Fuji (testnet).
            </p>
            <div className="review-table-wrap">
              <table className="data-table review-table">
                <thead><tr><th>RECIPIENT</th><th>CATEGORY</th><th>SHARE</th><th>AMOUNT</th></tr></thead>
                <tbody>
                  {categories.map(([category], index) => (
                    <tr key={category}>
                      <td><strong>{recipientNames[category] || categoryName(category, projectType)}</strong><code className="mono-address">{wallets[category]}</code></td>
                      <td>{categoryName(category, projectType)}</td>
                      <td>{Number(percentages[category]).toFixed(1)}%</td>
                      <td className="money-amount">{formatMoney(adjustedBreakdown[category])}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="review-note"><span className="note-mark">i</span><p>This is a testnet prototype. Only test tokens are sent. The demo backend pays the network fee.</p></div>
            <div className="wizard-panel-footer">
              <button className="text-button" type="button" onClick={() => { setError(''); setStep(2); }}>← Edit recipients</button>
              <button ref={confirmTriggerRef} className="button button-primary" type="button" onClick={() => setConfirmationOpen(true)}>Send payment <span aria-hidden="true">→</span></button>
            </div>
          </section>
        )}

        {step === 4 && transaction && (
          <section className="wizard-panel panel done-panel" aria-labelledby="done-title">
            <div className="success-symbol" aria-hidden="true">✓</div>
            <p className="section-label">STEP 05 <span>/ 05</span> <i className="confirmed-dot" /> CONFIRMED</p>
            <h2 id="done-title" ref={doneHeadingRef} tabIndex="-1">Payment recorded.</h2>
            <p className="done-description">{formatMoney(transaction.totalBudget)} was sent to {Object.keys(transaction.wallets).length} recipient wallets in one Avalanche Fuji transaction.</p>
            <div className="transaction-receipt">
              <div className="receipt-topline"><span>TRANSACTION HASH</span><span>PUBLIC RECORD</span></div>
              <code className="mono-hash">{transactionHash}</code>
              <div className="receipt-actions">
                <button type="button" className="button button-outline" onClick={copyTransactionHash}>{copied ? 'Copied ✓' : 'Copy hash'}</button>
                <a className="button button-primary" href={explorerLink} target="_blank" rel="noopener noreferrer">View on explorer <span aria-hidden="true">↗</span></a>
              </div>
            </div>
            <p className="done-explainer">The explorer is a public website. Anyone with this hash can check the transaction.</p>
            <div className="wizard-panel-footer done-actions">
              <Link className="text-button" to="/transactions">View transactions <span aria-hidden="true">→</span></Link>
              <button className="button button-primary" type="button" onClick={resetProject}>Start another project</button>
            </div>
          </section>
        )}
      </main>
      <footer className="wizard-footer">
        <Link className="wordmark" to="/"><img className="wordmark-lockup" src="/avatrace-lockup-dark.png" alt="AvaTrace" /></Link>
        <span>Testnet demo. No real funds.</span>
        <Link to="/transactions">Transactions</Link>
      </footer>

      {confirmationOpen && (
        <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) closeConfirmation(); }}>
          <section ref={confirmationRef} className="confirmation-modal panel" role="dialog" aria-modal="true" aria-labelledby="confirm-title" aria-describedby="confirm-description">
            <p className="section-label">FINAL CHECK <span>/ AVALANCHE FUJI</span></p>
            <h2 id="confirm-title">Send this payment?</h2>
            <p id="confirm-description">This will make one testnet transaction paying {categoryKeys.length} wallets. It cannot be reversed once confirmed.</p>
            <div className="confirm-amount money-amount">{formatMoney(prediction?.total_budget)}</div>
            <div className="modal-actions">
              <button className="button button-outline" type="button" ref={cancelButtonRef} onClick={closeConfirmation}>Go back</button>
              <button className="button button-primary" type="button" disabled={isLoading} onClick={beginDistribution}>
                {isLoading ? 'Sending...' : 'Confirm testnet payment'}
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

export default ProjectForm;
