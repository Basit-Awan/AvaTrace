import React from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import App from './App';

const prediction = {
  total_budget: 1000000,
  breakdown: {
    materials: 400000,
    labor: 300000,
    equipment: 200000,
    permits: 100000
  }
};

const distribution = {
  tx_hash: `0x${'a'.repeat(64)}`
};

function mockResponse(data) {
  return {
    ok: true,
    json: async () => data
  };
}

beforeEach(() => {
  window.history.pushState({}, '', '/');
  window.localStorage.clear();
  global.fetch = jest.fn().mockResolvedValue(mockResponse({
    contract_address: `0x${'1'.repeat(40)}`
  }));
});

test('the landing page explains AvaTrace and links to the guided app', async () => {
  render(<App />);

  expect(screen.getByRole('heading', {
    name: 'Know the budget. Pay every wallet. Prove it on-chain.'
  })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: /launch app/i })).toHaveAttribute('href', '/app');
  expect(screen.getByRole('img', { name: 'AvaTrace' })).toHaveAttribute(
    'src',
    '/avatrace-lockup-dark.png'
  );
  expect(screen.queryByText('PKR 12.4M')).not.toBeInTheDocument();
  expect(screen.queryByText(/PUBLIC INFRASTRUCTURE/)).not.toBeInTheDocument();
  expect(screen.queryByText(/Runs on Avalanche Fuji testnet/)).not.toBeInTheDocument();
  expect(screen.queryByText(/Every payout is publicly verifiable/)).not.toBeInTheDocument();
  const budgetVisual = screen.getByRole('figure', { name: 'A budget takes shape.' });
  expect(within(budgetVisual).getByText('Materials')).toBeInTheDocument();
  expect(within(budgetVisual).getByText('40%')).toBeInTheDocument();
  expect(await screen.findByRole('link', { name: /0x111111/ })).toHaveAttribute(
    'href',
    `https://testnet.snowtrace.io/address/0x${'1'.repeat(40)}`
  );
});

test('sample project can be estimated, allocated, and sent with the existing API payloads', async () => {
  window.history.pushState({}, '', '/app?sample=road');
  global.fetch
    .mockResolvedValueOnce(mockResponse(prediction))
    .mockResolvedValueOnce(mockResponse(distribution));

  render(<App />);

  fireEvent.click(screen.getByRole('button', { name: /continue to project details/i }));
  expect(screen.getByLabelText(/road length/i)).toHaveValue(12);
  fireEvent.click(screen.getByRole('button', { name: /calculate budget/i }));
  await screen.findByText('YOUR BUDGET ESTIMATE');

  expect(global.fetch).toHaveBeenNthCalledWith(1, 'http://localhost:5000/predict', expect.objectContaining({
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      project_type: 'road',
      duration: 8,
      length_km: 12,
      avg_traffic: 2400,
      lanes: 4
    })
  }));

  fireEvent.change(screen.getByRole('spinbutton', { name: 'Construction materials share in percent' }), {
    target: { value: '35' }
  });
  fireEvent.change(screen.getByRole('spinbutton', { name: 'Workforce & labor share in percent' }), {
    target: { value: '35' }
  });
  fireEvent.click(screen.getByRole('button', { name: /choose recipients/i }));
  fireEvent.click(screen.getByRole('button', { name: /fill demo addresses/i }));
  fireEvent.click(screen.getByRole('button', { name: /review payment/i }));
  fireEvent.click(screen.getByRole('button', { name: /^send payment/i }));
  const cancelButton = screen.getByRole('button', { name: /go back/i });
  const confirmButton = screen.getByRole('button', { name: /confirm testnet payment/i });
  expect(cancelButton).toHaveFocus();
  fireEvent.keyDown(window, { key: 'Tab', shiftKey: true });
  expect(confirmButton).toHaveFocus();
  fireEvent.keyDown(window, { key: 'Tab' });
  expect(cancelButton).toHaveFocus();
  fireEvent.click(confirmButton);

  await screen.findByRole('heading', { name: 'Payment recorded.' });

  expect(global.fetch).toHaveBeenNthCalledWith(2, 'http://localhost:5000/distribute_funds', expect.objectContaining({
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      project_type: 'road',
      breakdown: {
        materials: 350000,
        labor: 350000,
        equipment: 200000,
        permits: 100000
      },
      wallets: {
        materials: '0x0000000000000000000000000000000000000011',
        labor: '0x0000000000000000000000000000000000000022',
        equipment: '0x0000000000000000000000000000000000000033',
        permits: '0x0000000000000000000000000000000000000044'
      }
    })
  }));
  expect(screen.getByText(distribution.tx_hash)).toBeInTheDocument();
});

test('the transactions page shows a helpful empty state for a new browser', () => {
  window.history.pushState({}, '', '/transactions');

  render(<App />);

  expect(screen.getByRole('heading', { name: /no transactions yet/i })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: /plan a project/i })).toHaveAttribute('href', '/app');
});
