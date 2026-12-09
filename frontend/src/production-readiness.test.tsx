import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import { useStore } from './store';

function response(body: unknown, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as Response;
}

describe('production readiness flows', () => {
  beforeEach(() => {
    localStorage.clear();
    useStore.setState({ user: null, accessToken: '', cart: [] });
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    window.history.replaceState({}, '', '/');
  });

  it('omits empty menu filters and sends selected filters', async () => {
    const item = {
      id: 'item-1',
      name: 'Burrata & Heirloom Tomato',
      slug: 'burrata-heirloom-tomato',
      description: 'Burrata with tomatoes.',
      price: 16,
      imageUrl: 'https://example.com/dish.jpg',
      category: { name: 'Small Plates', slug: 'small-plates' },
    };
    const fetchMock = vi.fn((input: RequestInfo | URL) => {
      const url = String(input);
      return Promise.resolve(response(url.includes('/categories') ? [{ name: 'Small Plates', slug: 'small-plates' }] : { items: [item] }));
    });
    vi.stubGlobal('fetch', fetchMock);
    window.history.replaceState({}, '', '/menu');

    render(<App/>);
    expect(await screen.findByRole('heading', { name: item.name })).toBeTruthy();
    expect(screen.getByRole('combobox', { name: 'Filter menu by category' })).toBeTruthy();
    expect(screen.getByRole('combobox', { name: 'Sort menu items' })).toBeTruthy();

    const menuRequests = () => fetchMock.mock.calls.map(([url]) => String(url)).filter(url => url.includes('/menu?'));
    await waitFor(() => expect(menuRequests()[0]).toMatch(/\/menu\?limit=50$/));

    const filters = screen.getAllByRole('combobox');
    fireEvent.change(filters[0], { target: { value: 'small-plates' } });
    fireEvent.change(filters[1], { target: { value: 'price_asc' } });
    await waitFor(() => expect(menuRequests()).toEqual(expect.arrayContaining([
      expect.stringMatching(/\/menu\?limit=50&category=small-plates&sort=price_asc$/),
    ])));
  });

  it('uses the local placeholder when a dish image fails to load', async () => {
    const item = {
      id: 'item-2',
      name: 'Citrus Fennel Salad',
      slug: 'citrus-fennel-salad',
      description: 'Shaved fennel and orange.',
      price: 15,
      imageUrl: 'https://example.com/missing-dish.jpg',
      category: { name: 'Small Plates', slug: 'small-plates' },
    };
    vi.stubGlobal('fetch', vi.fn((input: RequestInfo | URL) => {
      const body = String(input).includes('/categories') ? [] : { items: [item] };
      return Promise.resolve(response(body));
    }));
    window.history.replaceState({}, '', '/menu');

    render(<App/>);
    const image = await screen.findByRole('img', { name: item.name });
    fireEvent.error(image);

    expect(image.getAttribute('src')).toBe('/dish-placeholder.svg');
  });

  it('updates accessible field validation while the user corrects input', () => {
    window.history.replaceState({}, '', '/contact');
    render(<App/>);
    const nameField = screen.getByLabelText('Name');

    fireEvent.change(nameField, { target: { value: 'A' } });
    fireEvent.blur(nameField);
    expect(screen.getByText('Enter at least 2 characters.')).toBeTruthy();
    expect(nameField.getAttribute('aria-invalid')).toBe('true');

    fireEvent.change(nameField, { target: { value: 'Alice' } });
    expect(screen.queryByText('Enter at least 2 characters.')).toBeNull();
    expect(nameField.getAttribute('aria-invalid')).toBe('false');
  });

  it('keeps card checkout disabled when Stripe is unavailable', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(response({ cardPaymentsEnabled: false }))));
    useStore.setState({ user: { id: 'customer-1', name: 'Customer', email: 'customer@example.com', role: 'CUSTOMER' } });
    window.history.replaceState({}, '', '/checkout');

    render(<App/>);
    const cardOption = await screen.findByRole('radio', { name: /card payment/i });
    expect(cardOption).toHaveProperty('disabled', true);
    expect(screen.getAllByRole('radio')[1]).toHaveProperty('checked', true);
  });

  it('shows contact delivery failures instead of claiming the message was sent', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(response({ message: 'Contact form is unavailable.' }, 503))));
    window.history.replaceState({}, '', '/contact');

    render(<App/>);
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Test Visitor' } });
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'visitor@example.com' } });
    fireEvent.change(screen.getByLabelText('Message'), { target: { value: 'Please share your dinner menu.' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send message' }));

    expect((await screen.findByRole('alert')).textContent).toContain('Contact form is unavailable.');
    expect(screen.queryByText('Thank you. Your message has been sent.')).toBeNull();
  });

  it('adds a menu item to the cart and updates the cart count', async () => {
    const item = {
      id: 'item-cart',
      name: 'Test Pasta',
      slug: 'test-pasta',
      description: 'Fresh pasta with herbs.',
      price: 18,
      imageUrl: 'https://example.com/pasta.jpg',
      category: { name: 'Mains', slug: 'mains' },
    };
    vi.stubGlobal('fetch', vi.fn((input: RequestInfo | URL) => Promise.resolve(
      response(String(input).includes('/categories') ? [] : { items: [item] }),
    )));
    window.history.replaceState({}, '', '/menu');

    render(<App />);
    await screen.findByRole('heading', { name: item.name });
    fireEvent.click(screen.getByRole('button', { name: 'Add Test Pasta to cart' }));

    expect(screen.getByRole('link', { name: 'Cart with 1 items' })).toBeTruthy();
  });

  it('renders dashboard loading and empty states for staff', async () => {
    vi.stubGlobal('fetch', vi.fn((input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/analytics/daily-reports')) return Promise.resolve(response({ items: [] }));
      if (url.includes('/analytics')) return Promise.resolve(response({ totalRevenue: 0, totalOrders: 0, averageOrderValue: 0, customers: 0, popularDishes: [] }));
      if (url.includes('/reservations')) return Promise.resolve(response([]));
      if (url.includes('/menu')) return Promise.resolve(response({ items: [] }));
      if (url.includes('/orders')) return Promise.resolve(response({ items: [], page: 1, limit: 10, total: 0, pages: 0 }));
      return Promise.resolve(response({}));
    }));
    useStore.setState({ user: { id: 'staff-1', name: 'Staff', email: 'staff@example.com', role: 'STAFF' } });
    window.history.replaceState({}, '', '/dashboard');

    render(<App />);

    expect(await screen.findByRole('heading', { name: 'Good evening, team.' })).toBeTruthy();
    expect(await screen.findByText('No orders match these filters.')).toBeTruthy();
  });
});
