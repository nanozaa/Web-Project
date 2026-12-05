import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { Protected } from './App';
import { useStore } from './store';

function CurrentRoute() {
  const location = useLocation();
  return <p>Current route: {location.pathname}</p>;
}

function renderProtected(role?: 'CUSTOMER' | 'STAFF' | 'ADMIN') {
  if (role) useStore.setState({ user: { id: 'test-user', name: 'Test User', email: 'test@example.com', role } });
  return render(
    <MemoryRouter initialEntries={['/dashboard']}>
      <Routes>
        <Route path="/dashboard" element={<Protected allowedRoles={['ADMIN', 'STAFF']}><p>Dashboard</p></Protected>} />
        <Route path="/login" element={<CurrentRoute />} />
        <Route path="/orders" element={<CurrentRoute />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('protected frontend routes', () => {
  beforeEach(() => {
    localStorage.clear();
    useStore.setState({ user: null, accessToken: '' });
  });

  afterEach(() => cleanup());

  it('redirects signed-out visitors to sign in', () => {
    renderProtected();
    expect(screen.getByText('Current route: /login')).toBeTruthy();
  });

  it('redirects customers away from the staff dashboard', () => {
    renderProtected('CUSTOMER');
    expect(screen.getByText('Current route: /orders')).toBeTruthy();
  });

  it('allows staff to view the dashboard', () => {
    renderProtected('STAFF');
    expect(screen.getByText('Dashboard')).toBeTruthy();
  });

  it('allows administrators to view the dashboard', () => {
    renderProtected('ADMIN');
    expect(screen.getByText('Dashboard')).toBeTruthy();
  });
});
