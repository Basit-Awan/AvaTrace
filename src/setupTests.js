import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import '@testing-library/jest-dom';
import App from './App';
import Dashboard from './Dashboard';

// Mock the fetch API
global.fetch = jest.fn(() =>
  Promise.resolve({
    ok: true,
    json: () => Promise.resolve({
      total_budget: 1500000,
      breakdown: {
        materials: 500000,
        labor: 450000,
        equipment: 300000,
        permits: 250000
      }
    }),
  })
);

beforeEach(() => {
  fetch.mockClear();
});

describe('Splash Screen', () => {
  test('renders splash screen on initial load', () => {
    render(<App />);
    expect(screen.getByText(/AI & Blockchain Based Funds Distribution System/i)).toBeInTheDocument();
    expect(screen.getByText(/Optimizing Project Funding through Advanced Technologies/i)).toBeInTheDocument();
  });

  test('hides splash screen after 3 seconds', async () => {
    jest.useFakeTimers();
    render(<App />);
    
    act(() => {
      jest.advanceTimersByTime(3000);
    });

    expect(screen.queryByText(/AI & Blockchain Based Funds Distribution System/i)).not.toBeInTheDocument();
    jest.useRealTimers();
  });
});

describe('Dashboard Component', () => {
  test('renders navigation tabs correctly', () => {
    render(<Dashboard />);
    expect(screen.getByText('Road Projects')).toBeInTheDocument();
    expect(screen.getByText('Hospital Projects')).toBeInTheDocument();
    expect(screen.getByText('House Projects')).toBeInTheDocument();
  });

  test('switches between project types', () => {
    render(<Dashboard />);
    
    fireEvent.click(screen.getByText('Hospital Projects'));
    expect(screen.getByText('Number of Beds')).toBeInTheDocument();
    
    fireEvent.click(screen.getByText('House Projects'));
    expect(screen.getByText('Living Area (sqm)')).toBeInTheDocument();
  });

  test('handles form submission successfully', async () => {
    render(<Dashboard />);
    
    fireEvent.change(screen.getByLabelText(/Project Duration/i), { target: { value: '8' } });
    fireEvent.click(screen.getByText(/Analyze & Distribute Funds/i));

    await waitFor(() => {
      expect(fetch).toHaveBeenCalledTimes(1);
      expect(screen.getByText(/AI-Optimized Fund Distribution/i)).toBeInTheDocument();
      expect(screen.getByText(/\$1,500,000.00/)).toBeInTheDocument();
    });
  });

  test('handles API errors gracefully', async () => {
    fetch.mockImplementationOnce(() =>
      Promise.reject(new Error('API is down'))
    );

    render(<Dashboard />);
    fireEvent.click(screen.getByText(/Analyze & Distribute Funds/i));

    await waitFor(() => {
      expect(screen.getByText(/API is down/i)).toBeInTheDocument();
    });
  });

  test('updates form inputs correctly', () => {
    render(<Dashboard />);
    
    const durationInput = screen.getByLabelText(/Project Duration/i);
    fireEvent.change(durationInput, { target: { value: '12' } });
    expect(durationInput.value).toBe('12');

    fireEvent.click(screen.getByText('Hospital Projects'));
    const bedsInput = screen.getByLabelText(/Number of Beds/i);
    fireEvent.change(bedsInput, { target: { value: '200' } });
    expect(bedsInput.value).toBe('200');
  });

  test('displays validation errors for invalid inputs', async () => {
    render(<Dashboard />);
    
    fireEvent.change(screen.getByLabelText(/Project Duration/i), { target: { value: '0' } });
    fireEvent.click(screen.getByText(/Analyze & Distribute Funds/i));

    await waitFor(() => {
      expect(screen.getByText(/Project duration must be at least 1 month/i)).toBeInTheDocument();
    });
  });

  test('toggles detailed breakdown visibility', async () => {
    render(<Dashboard />);
    
    // First submit form to get prediction
    fireEvent.click(screen.getByText(/Analyze & Distribute Funds/i));
    await waitFor(() => screen.getByText(/AI-Optimized Fund Distribution/i));

    const toggleButton = screen.getByText(/Show Detailed Breakdown/i);
    fireEvent.click(toggleButton);
    expect(screen.getByText(/Hide Detailed Breakdown/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Construction Materials/i)).toHaveLength(1);

    fireEvent.click(toggleButton);
    expect(screen.queryByText(/Construction Materials/i)).not.toBeInTheDocument();
  });
});

describe('Chart Functionality', () => {
  test('renders pie chart with correct data', async () => {
    render(<Dashboard />);
    
    fireEvent.click(screen.getByText(/Analyze & Distribute Funds/i));
    
    await waitFor(() => {
      expect(screen.getByText(/Construction Materials/i)).toBeInTheDocument();
      expect(screen.getByText(/\$500,000.00/)).toBeInTheDocument();
      expect(screen.getByRole('img')).toBeInTheDocument(); // Pie chart SVG
    });
  });

  test('updates chart when project type changes', async () => {
    render(<Dashboard />);
    
    // Test for road project
    fireEvent.click(screen.getByText(/Analyze & Distribute Funds/i));
    await waitFor(() => screen.getByText(/Construction Materials/i));

    // Switch to hospital project
    fireEvent.click(screen.getByText('Hospital Projects'));
    fireEvent.click(screen.getByText(/Analyze & Distribute Funds/i));
    
    await waitFor(() => {
      expect(screen.getByText(/Medical Supplies/i)).toBeInTheDocument();
    });
  });
});