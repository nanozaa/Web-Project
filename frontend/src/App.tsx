import { useEffect, useState, type ReactNode, type FormEvent, type ChangeEvent } from 'react';
import { BrowserRouter, Link, Navigate, Route, Routes, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { BarChart3, CalendarDays, ChevronRight, Clock3, Menu, Search, ShoppingBag , UserRound, Utensils, X } from 'lucide-react';
import { io } from 'socket.io-client';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useStore, type MenuItem } from './store';

const API = import.meta.env.VITE_API_URL || 'http://localhost:4000/api/v1';
let refreshInFlight: Promise<string | null> | null = null;

function refreshAccessToken(): Promise<string | null> {
  if (!refreshInFlight) {
    refreshInFlight = fetch(`${API}/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
    }).then(async response => {
      if (!response.ok) return null;
      const body = await response.json() as { accessToken?: string };
      if (typeof body.accessToken !== 'string' || !body.accessToken) return null;
      useStore.setState({ accessToken: body.accessToken });
      return body.accessToken;
    }).finally(() => {
      refreshInFlight = null;
    });
  }
  return refreshInFlight;
}

async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  async function request(withAccessToken = true): Promise<Response> {
    const token = useStore.getState().accessToken;
    return fetch(`${API}${path}`, {
      ...options,
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', ...(withAccessToken && token ? { Authorization: `Bearer ${token}` } : {}), ...options.headers },
    });
  }
  let response = await request();
  if (response.status === 401 && path !== '/auth/login' && path !== '/auth/register' && path !== '/auth/refresh') {
    try {
      const accessToken = await refreshAccessToken();
      if (accessToken) {
        response = await request();
      } else {
        useStore.setState({ user: null, accessToken: '' });
      }
    } catch {
      useStore.setState({ user: null, accessToken: '' });
    }
  }
  if (!response.ok) {
    const body = await response.json().catch(() => ({ message: 'Request failed' }));
    throw new Error(body.message || 'Request failed');
  }
  if (response.status === 204) return undefined as T;
  return response.json();
}

function Header() {
  const [open, setOpen] = useState(false);
  const { cart, user, logout } = useStore();
  const count = cart.reduce((sum, item) => sum + item.quantity, 0);
  return <header className="header">
    <Link to="/" className="brand" aria-label="Savoria home"><span>S</span><strong>SAVORIA</strong></Link>
    <nav id="primary-navigation" className={open ? 'nav open' : 'nav'} aria-label="Primary navigation">
      <Link to="/" onClick={() => setOpen(false)}>Home</Link>
      <Link to="/menu" onClick={() => setOpen(false)}>Menu</Link>
      <Link to="/about" onClick={() => setOpen(false)}>Our Story</Link>
      <Link to="/reservations" onClick={() => setOpen(false)}>Reservations</Link>
      <Link to="/contact" onClick={() => setOpen(false)}>Contact</Link>
      {user && <button type="button" className="nav-signout" onClick={() => { logout(); setOpen(false); }}>Sign out</button>}
    </nav>
    <div className="header-actions">
      {user ? <><Link className="icon-link" to={user.role === 'CUSTOMER' ? '/orders' : '/dashboard'} title="Account"><UserRound size={19}/></Link><button className="text-btn" onClick={logout}>Sign out</button></> : <Link className="text-btn" to="/login">Sign in</Link>}
      <Link to="/cart" className="cart-link" aria-label={`Cart with ${count} items`}><ShoppingBag size={20}/>{count > 0 && <b>{count}</b>}</Link>
      <button className="menu-btn" onClick={() => setOpen(!open)} aria-label="Toggle navigation" aria-expanded={open} aria-controls="primary-navigation">{open ? <X/> : <Menu/>}</button>
    </div>
  </header>;
}

function Footer() {
  return <footer><div><div className="footer-brand"><span>S</span><strong>SAVORIA</strong></div><p>Seasonal ingredients. Thoughtful cooking.<br/>An evening worth remembering.</p></div><div><b>Visit</b><p>18 Olive Street, Brooklyn</p><p>Tue-Sun, 5pm-11pm</p></div><div><b>Explore</b><Link to="/menu">Menu</Link><Link to="/reservations">Reservations</Link><Link to="/contact">Contact</Link></div></footer>;
}

function Shell({ children }: { children: ReactNode }) { return <><Header/><main>{children}</main><Footer/></>; }

function Home() {
  const [items, setItems] = useState<MenuItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  useEffect(() => {
    let active = true;
    api<{ items: MenuItem[] }>('/menu?limit=4')
      .then(data => { if (active) setItems(data.items); })
      .catch(() => { if (active) setError(true); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);
  return <Shell><section className="hero-section">
    <div className="hero-copy"><p className="eyebrow">Modern Mediterranean Dining</p><h1>Made with season,<br/><em>served with soul.</em></h1><p>Warm hospitality, vibrant ingredients and dishes that invite you to linger a little longer.</p><div className="hero-buttons"><Link className="primary" to="/menu">Explore the menu <ChevronRight size={18}/></Link><Link className="secondary" to="/reservations">Reserve a table</Link></div></div>
    <div className="hero-image"><img src="https://images.unsplash.com/photo-1547592180-85f173990554?w=1400" alt="Seasonal dish presentation"/><div className="chef-note"><span>Tonight's ritual</span><b>Share, taste, stay</b></div></div>
  </section>
  <section className="featured"><div className="section-heading"><div><p className="eyebrow">From the kitchen</p><h2>Seasonal favourites</h2></div><Link to="/menu">View full menu <ChevronRight size={16}/></Link></div>
    {loading ? <div className="loading" role="status">Loading seasonal favourites...</div> : error ? <ApiError/> : items.length ? <div className="dish-grid">{items.map(item => <DishCard key={item.id} item={item}/>)}</div> : <ApiEmpty/>}
  </section></Shell>;
}

function ApiEmpty() { return <div className="empty"><Utensils/><h3>The kitchen is warming up</h3><p>There are no menu items available yet.</p></div>; }
function ApiError() { return <div className="empty" role="alert"><Utensils/><h3>Menu temporarily unavailable</h3><p>We could not load the menu. Please try again shortly.</p></div>; }

function DishImage({ src, alt }: { src?: string | null; alt: string }) {
  return <img
    src={src || '/dish-placeholder.svg'}
    alt={alt}
    onError={event => {
      event.currentTarget.onerror = null;
      event.currentTarget.src = '/dish-placeholder.svg';
    }}
  />;
}

function DishCard({ item }: { item: MenuItem }) {
  const add = useStore(s => s.addToCart);
  return <article className="dish-card"><Link to={`/menu/${item.slug}`}><DishImage src={item.imageUrl} alt={item.name}/></Link><div><p className="category">{item.category?.name || 'Savoria'}</p><h3>{item.name}</h3><p>{item.description}</p><div className="dish-bottom"><strong>${Number(item.price).toFixed(2)}</strong><button onClick={() => add(item)} aria-label={`Add ${item.name} to cart`}>+</button></div></div></article>;
}

function MenuPage() {
  const [items, setItems] = useState<MenuItem[]>([]);
  const [categories, setCategories] = useState<{name:string;slug:string}[]>([]);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [sort, setSort] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  useEffect(() => {
    let active = true;
    const params = new URLSearchParams({ limit: '50' });
    if (search.trim()) params.set('search', search.trim());
    if (category) params.set('category', category);
    if (sort) params.set('sort', sort);
    api<{items:MenuItem[]}>(`/menu?${params}`)
      .then(data => { if (active) setItems(data.items); })
      .catch(() => { if (active) { setItems([]); setError(true); } })
      .finally(() => { if (active) setLoading(false); });
    api<any[]>('/categories').then(data => { if (active) setCategories(data); }).catch(() => { if (active) setCategories([]); });
    return () => { active = false; };
  }, [search, category, sort]);
  return <Shell><div className="page-header"><p className="eyebrow">Savoria kitchen</p><h1>Our menu</h1></div><div className="menu-toolbar"><label><Search size={18}/><input value={search} onChange={e => { setSearch(e.target.value); setError(false); }} placeholder="Search dishes"/></label><select aria-label="Filter menu by category" value={category} onChange={e => { setCategory(e.target.value); setError(false); }}><option value="">All categories</option>{categories.map(c => <option key={c.slug} value={c.slug}>{c.name}</option>)}</select><select aria-label="Sort menu items" value={sort} onChange={e => { setSort(e.target.value); setError(false); }}><option value="">Recommended</option><option value="price_asc">Price: low to high</option><option value="price_desc">Price: high to low</option></select></div>{loading ? <div className="loading" role="status">Loading menu...</div> : error ? <ApiError/> : items.length ? <div className="dish-grid menu-grid">{items.map(item => <DishCard key={item.id} item={item}/>)}</div> : <ApiEmpty/>}</Shell>;
}

function Details() {
  const { slug } = useParams();
  const [item, setItem] = useState<MenuItem & { ingredients?: string[]; allergens?: string[] }>();
  const [qty, setQty] = useState(1);
  const add = useStore(s => s.addToCart);
  useEffect(() => { api<MenuItem & { ingredients?: string[]; allergens?: string[] }>(`/menu/${slug}`).then(setItem).catch(() => setItem(undefined)); }, [slug]);
  if (!item) return <Shell><ApiEmpty/></Shell>;
  return <Shell><div className="detail-page"><DishImage src={item.imageUrl} alt={item.name}/><div><p className="eyebrow">{item.category?.name}</p><h1>{item.name}</h1><p className="detail-description">{item.description}</p><strong className="detail-price">${Number(item.price).toFixed(2)}</strong><div className="quantity"><button onClick={() => setQty(Math.max(1, qty - 1))}>-</button><span>{qty}</span><button onClick={() => setQty(qty + 1)}>+</button></div><button className="primary add-large" onClick={() => add(item, qty)}>Add to cart <ShoppingBag size={18}/></button>{item.ingredients && <div className="detail-meta"><b>Ingredients</b><p>{item.ingredients.join(', ')}</p></div>}</div></div></Shell>;
}

export function Protected({ children, allowedRoles }: { children: ReactNode; allowedRoles?: Array<'CUSTOMER' | 'STAFF' | 'ADMIN'> }) {
  const user = useStore(s => s.user);
  if (!user) return <Navigate to="/login" replace />;
  if (allowedRoles && !allowedRoles.includes(user.role)) return <Navigate to={user.role === 'CUSTOMER' ? '/orders' : '/'} replace />;
  return <>{children}</>;
}

function Cart() {
  const { cart, setQuantity, removeFromCart } = useStore();
  const subtotal = cart.reduce((sum, item) => sum + Number(item.price) * item.quantity, 0);
  return <Shell><div className="page-header"><p className="eyebrow">Your selection</p><h1>Shopping cart</h1></div>{cart.length ? <div className="cart-layout"><div>{cart.map(item => <article className="cart-line" key={item.id}><DishImage src={item.imageUrl} alt={item.name}/><div><h3>{item.name}</h3><p>${Number(item.price).toFixed(2)}</p></div><div className="quantity small"><button onClick={() => setQuantity(item.id, item.quantity - 1)}>−</button><span>{item.quantity}</span><button onClick={() => setQuantity(item.id, item.quantity + 1)}>+</button></div><button className="remove" onClick={() => removeFromCart(item.id)} aria-label={`Remove ${item.name}`}><X size={18}/></button></article>)}</div><aside className="summary"><h3>Order summary</h3><p><span>Subtotal</span><b>${subtotal.toFixed(2)}</b></p><p><span>Delivery</span><b>$4.50</b></p><hr/><p className="total"><span>Total</span><b>${(subtotal + 4.5).toFixed(2)}</b></p><Link className="primary" to="/checkout">Proceed to checkout</Link></aside></div> : <div className="empty"><ShoppingBag/><h3>Your cart is empty</h3><Link className="primary" to="/menu">Explore menu</Link></div>}</Shell>;
}

function Checkout() {
  const { cart, clearCart } = useStore();
  const [searchParams, setSearchParams] = useSearchParams();
  const existingOrderId = searchParams.get('orderId');
  const [method, setMethod] = useState<'CARD'|'CASH'>(existingOrderId ? 'CARD' : 'CASH');
  const [cardPaymentsEnabled, setCardPaymentsEnabled] = useState(false);
  const [status, setStatus] = useState(searchParams.get('payment') === 'cancelled'
    ? 'Card payment was cancelled. You can retry it or choose cash on delivery.'
    : '');
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;
    api<{cardPaymentsEnabled:boolean}>('/payments/config')
      .then(config => { if (active) setCardPaymentsEnabled(config.cardPaymentsEnabled); })
      .catch(() => { if (active) setCardPaymentsEnabled(false); });
    return () => { active = false; };
  }, [existingOrderId]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!cart.length && !existingOrderId) return;
    if (existingOrderId && method !== 'CARD') {
      setStatus('This order is awaiting card payment. Retry card payment to continue.');
      return;
    }
    setStatus('Placing your order...');
    try {
      let orderId = existingOrderId;
      if (!orderId) {
        const order = await api<{id:string}>('/orders', { method: 'POST', body: JSON.stringify({ items: cart.map(i => ({ itemId: i.id, quantity: i.quantity })), paymentMethod: method }) });
        orderId = order.id;
        if (method === 'CARD') setSearchParams({ orderId }, { replace: true });
      }
      if (method === 'CARD') {
        const session = await api<{url:string}>('/payments/checkout-session', { method: 'POST', body: JSON.stringify({ orderId }) });
        clearCart();
        window.location.assign(session.url);
        return;
      }
      clearCart();
      navigate('/orders');
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Checkout failed');
    }
  }
  const subtotal = cart.reduce((sum, item) => sum + Number(item.price) * item.quantity, 0);
  return <Shell><div className="page-header"><p className="eyebrow">Secure checkout</p><h1>Complete your order</h1></div><form className="checkout-layout" onSubmit={submit}><section className="checkout-card"><h3>Payment method</h3><label className={method === 'CARD' ? 'payment-option selected' : 'payment-option'}><input type="radio" name="payment" checked={method === 'CARD'} disabled={!cardPaymentsEnabled} onChange={() => setMethod('CARD')}/><span><b>Card payment</b><small>{cardPaymentsEnabled ? 'Secure Stripe checkout' : 'Currently unavailable; choose cash on delivery'}</small></span></label><label className={method === 'CASH' ? 'payment-option selected' : 'payment-option'}><input type="radio" name="payment" checked={method === 'CASH'} disabled={Boolean(existingOrderId)} onChange={() => setMethod('CASH')}/><span><b>Cash on delivery</b><small>Pay when your order arrives</small></span></label></section><aside className="summary"><h3>Payment summary</h3><p><span>Subtotal</span><b>${subtotal.toFixed(2)}</b></p><p><span>Delivery</span><b>$4.50</b></p><hr/><p className="total"><span>Total</span><b>${(subtotal + (cart.length ? 4.5 : 0)).toFixed(2)}</b></p><button className="primary" disabled={(!cart.length && !existingOrderId) || (method === 'CARD' && !cardPaymentsEnabled)}>{method === 'CARD' ? 'Continue to secure payment' : 'Place cash order'}</button>{status && <p className="form-status" role="status">{status}</p>}</aside></form></Shell>;
}

function Login() {
  const [register, setRegister] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const setAuth = useStore(s => s.setAuth);
  const navigate = useNavigate();
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    setBusy(true); setError('');
    try {
      if (register) await api('/auth/register', { method: 'POST', body: JSON.stringify({ name: data.get('name'), email: data.get('email'), password: data.get('password') }) });
      const result = await api<{accessToken:string;user:any}>('/auth/login', { method: 'POST', body: JSON.stringify({ email: data.get('email'), password: data.get('password') }) });
      setAuth(result.user, result.accessToken);
      navigate(result.user.role === 'CUSTOMER' ? '/orders' : '/dashboard');
    } catch (err) { setError(err instanceof Error ? err.message : 'Authentication failed'); }
    finally { setBusy(false); }
  }
  return <Shell><div className="auth-page"><form className="auth-card" onSubmit={submit}><p className="eyebrow">{register ? 'Join Savoria' : 'Welcome back'}</p><h1>{register ? 'Create account' : 'Sign in'}</h1>{register && <LiveField label="Full name" name="name" minLength={2}/>}<LiveField label="Email address" name="email" type="email"/><LiveField label="Password" name="password" type="password" minLength={8}/>{error && <p className="form-error" role="alert">{error}</p>}<button className="primary" disabled={busy}>{busy ? 'Please wait...' : register ? 'Create account' : 'Sign in'}</button><button type="button" className="link-button" onClick={() => setRegister(!register)}>{register ? 'Already have an account? Sign in' : 'New to Savoria? Create account'}</button>{import.meta.env.DEV && <div className="demo-logins"><b>Local demo accounts</b><small>Customer: customer@savoria.com</small><small>Staff: staff@savoria.com</small><small>Admin: admin@savoria.com</small><small>Password: Password123!</small></div>}</form></div></Shell>;
}

function LiveField({ label, name, type = 'text', minLength, maxLength, rows }: {
  label: string;
  name: string;
  type?: 'text' | 'email' | 'password';
  minLength?: number;
  maxLength?: number;
  rows?: number;
}) {
  const [value, setValue] = useState('');
  const [touched, setTouched] = useState(false);
  const error = !touched ? '' : !value.trim()
    ? 'This field is required.'
    : type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
      ? 'Enter a valid email address.'
      : minLength && value.trim().length < minLength
        ? `Enter at least ${minLength} characters.`
        : '';
  const id = `field-${name}`;
  const errorId = `${id}-error`;
  const fieldProps = {
    id,
    name,
    required: true,
    minLength,
    maxLength,
    value,
    'aria-invalid': Boolean(error),
    'aria-describedby': error ? errorId : undefined,
    onChange: (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setValue(event.target.value),
    onBlur: () => setTouched(true),
  };
  return <label htmlFor={id}>{label}{rows
    ? <textarea {...fieldProps} rows={rows}/>
    : <input {...fieldProps} type={type}/>}
    {error && <span className="form-error" id={errorId}>{error}</span>}
  </label>;
}

function Reservations() {
  const user = useStore(s => s.user);
  const [status, setStatus] = useState('');
  const [defaultDate] = useState(() => {
    const date = new Date();
    date.setUTCDate(date.getUTCDate() + 1);
    return date.toISOString().slice(0, 10);
  });
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!user) { setStatus('Please sign in to reserve a table'); return; }
    const data = new FormData(e.currentTarget);
    try {
      await api('/reservations', { method: 'POST', body: JSON.stringify({ date: new Date(`${data.get('date')}T${data.get('time')}:00`).toISOString(), time: data.get('time'), guests: Number(data.get('guests')), specialNotes: data.get('notes') }) });
      setStatus('Reservation request received');
    } catch (err) { setStatus(err instanceof Error ? err.message : 'Reservation failed'); }
  }
  return <Shell><div className="reservation-page"><div><p className="eyebrow">At the table</p><h1>A seat is waiting.</h1><p>Join us for an evening shaped around the season.</p><div className="reservation-detail"><CalendarDays/><span><b>Opening hours</b><small>Tuesday-Sunday, 5pm-11pm</small></span></div></div><form className="reservation-form" onSubmit={submit}><h3>Reserve your table</h3><div className="form-row"><label>Date<input name="date" type="date" required defaultValue={defaultDate}/></label><label>Time<select name="time" defaultValue="19:30"><option>17:30</option><option>18:00</option><option>18:30</option><option>19:00</option><option>19:30</option><option>20:00</option><option>20:30</option><option>21:00</option></select></label></div><label>Guests<select name="guests" defaultValue="2">{[1,2,3,4,5,6,7,8].map(n => <option key={n} value={n}>{n} {n === 1 ? 'guest' : 'guests'}</option>)}</select></label><label>Special requests<textarea name="notes" rows={3} placeholder="Dietary needs or a special occasion"/></label><button className="primary">Request reservation</button>{status && <p role="status" className="form-status">{status}</p>}</form></div></Shell>;
}

function Orders() {
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchParams] = useSearchParams();
  useEffect(() => {
    const socketUrl = import.meta.env.VITE_SOCKET_URL || (import.meta.env.DEV ? 'http://localhost:4000' : undefined);
    const socket = socketUrl ? io(socketUrl) : undefined;
    let active = true;
    let loaded = false;
    const refreshOrders = async () => {
      try {
        const data = await api<{items:any[]}>('/orders');
        if (!active) return;
        setOrders(data.items);
        setError('');
        if (!loaded) data.items.forEach(order => socket?.emit('join-order', order.id));
        loaded = true;
      } catch (requestError) {
        if (active) setError(requestError instanceof Error ? requestError.message : 'Unable to load orders');
      } finally {
        if (active) setLoading(false);
      }
    };
    const onStatus = (update: {orderId:string;status:string}) => setOrders(current => current.map(order => order.id === update.orderId ? {...order, status: update.status} : order));
    socket?.on('order-status', onStatus);
    void refreshOrders();
    const refreshInterval = window.setInterval(() => void refreshOrders(), 15000);
    return () => {
      active = false;
      window.clearInterval(refreshInterval);
      socket?.off('order-status', onStatus);
      socket?.disconnect();
    };
  }, []);
  return <Shell><div className="page-header"><p className="eyebrow">Your account</p><h1>Order tracking</h1></div>{searchParams.get('payment') === 'success' && <p className="form-status" role="status">Payment received. Your order status will update shortly.</p>}{loading ? <p className="loading" role="status">Loading your orders...</p> : error ? <p className="form-error" role="alert">{error}</p> : orders.length ? <div className="order-list">{orders.map(order => <article className="order-card" key={order.id}><div><b>{order.orderNumber}</b><small>{new Date(order.createdAt).toLocaleDateString()}</small></div><div className="status-pill">{order.status.replaceAll('_',' ')}</div><strong>${Number(order.total).toFixed(2)}</strong></article>)}</div> : <div className="empty"><Clock3/><h3>No orders yet</h3><Link className="primary" to="/menu">Order from the menu</Link></div>}</Shell>;
}

function About() {
  return <Shell><section className="story-page"><div><p className="eyebrow">Our story</p><h1>Cooking with conviction.</h1><p>Savoria began with a simple belief: the best dining feels generous, relaxed and deeply connected to place.</p><p>Our kitchen works closely with growers, bakers and makers, letting excellent ingredients lead every dish.</p></div><img src="https://images.unsplash.com/photo-1414235077428-338989a2e8c0?w=1200" alt="Savoria dining room"/></section></Shell>;
}

function Contact() {
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setBusy(true);
    setStatus('');
    setError(false);
    try {
      await api('/contact', {
        method: 'POST',
        body: JSON.stringify({ name: data.get('name'), email: data.get('email'), message: data.get('message') }),
      });
      setStatus('Thank you. Your message has been sent.');
      form.reset();
    } catch (submitError) {
      setStatus(submitError instanceof Error ? submitError.message : 'Unable to send your message.');
      setError(true);
    } finally { setBusy(false); }
  }
  return <Shell><div className="contact-page"><div><p className="eyebrow">Get in touch</p><h1>We would love to hear from you.</h1><p><b>Visit</b><br/>18 Olive Street, Brooklyn, NY 11201</p><p><b>Call</b><br/>+1 555 0142</p><p><b>Hours</b><br/>Tuesday-Sunday, 5pm-11pm</p></div><form className="contact-form" onSubmit={submit}><LiveField label="Name" name="name" minLength={2} maxLength={100}/><LiveField label="Email" name="email" type="email" maxLength={254}/><LiveField label="Message" name="message" minLength={10} maxLength={3000} rows={5}/><button className="primary" disabled={busy}>{busy ? 'Sending...' : 'Send message'}</button>{status && <p className={error ? 'form-error' : 'form-status'} role={error ? 'alert' : 'status'}>{status}</p>}</form></div></Shell>;
}

function AdminMenuTools() {
  const [items, setItems] = useState<MenuItem[]>([]);
  const [categories, setCategories] = useState<{ id: string; name: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  useEffect(() => {
    let active = true;
    Promise.all([
      api<{items:MenuItem[]}>('/admin/menu?limit=50'),
      api<{id:string;name:string}[]>('/categories'),
    ]).then(([menu, menuCategories]) => {
      if (!active) return;
      setItems(menu.items);
      setCategories(menuCategories);
    }).catch(loadError => {
      if (active) setError(loadError instanceof Error ? loadError.message : 'Unable to load menu');
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, []);

  async function createMenuItem(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setStatus('');
    setError('');
    try {
      const created = await api<MenuItem>('/menu', {
        method: 'POST',
        body: JSON.stringify({
          categoryId: data.get('categoryId'),
          name: data.get('name'),
          slug: data.get('slug'),
          description: data.get('description'),
          price: Number(data.get('price')),
          imageUrl: data.get('imageUrl'),
        }),
      });
      setItems(current => [...current, created].sort((a, b) => a.name.localeCompare(b.name)));
      form.reset();
      setStatus('Menu item created.');
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : 'Unable to create menu item');
    }
  }

  async function toggleAvailability(item: MenuItem) {
    setError('');
    try {
      const updated = await api<MenuItem>(`/menu/${item.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ available: !item.available }),
      });
      setItems(current => current.map(currentItem => currentItem.id === updated.id ? updated : currentItem));
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : 'Unable to update menu item');
    }
  }

  return <section className="orders-panel">
    <div className="orders-panel-heading"><h2>Menu management</h2><span>{items.length} items</span></div>
    <form className="menu-admin-form" onSubmit={createMenuItem}>
      <label>Category<select name="categoryId" required defaultValue=""><option value="" disabled>Select category</option>{categories.map(category => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
      <label>Name<input name="name" minLength={2} maxLength={120} required/></label>
      <label>Slug<input name="slug" pattern="[a-z0-9]+(?:-[a-z0-9]+)*" required/></label>
      <label>Description<textarea name="description" minLength={10} maxLength={2000} required/></label>
      <label>Price<input name="price" type="number" min="0.01" max="10000" step="0.01" required/></label>
      <label>Image URL<input name="imageUrl" type="url" required/></label>
      <button type="submit" className="primary" disabled={loading || categories.length === 0}>Add menu item</button>
    </form>
    {status && <p className="form-status" role="status">{status}</p>}
    {error && <p className="form-error" role="alert">{error}</p>}
    {loading ? <p className="orders-state" role="status">Loading menu items...</p> : items.length ? <div className="dashboard-order-list">{items.map(item => <article key={item.id}>
      <span><b>{item.name}</b><small>{item.category?.name || 'Menu'} · ${Number(item.price).toFixed(2)}</small></span>
      <button type="button" className="secondary" onClick={() => void toggleAvailability(item)}>{item.available === false ? 'Mark available' : 'Mark unavailable'}</button>
    </article>)}</div> : <p className="orders-state">No menu items available.</p>}
  </section>;
}

function Dashboard() {
  const [stats, setStats] = useState<any>();
  const [orders, setOrders] = useState<any[]>([]);
  const [reports, setReports] = useState<any[]>([]);
  const [reservations, setReservations] = useState<any[]>([]);
  const user = useStore(s => s.user);
  const [page, setPage] = useState(1);
  const [pageCount, setPageCount] = useState(0);
  const [totalOrders, setTotalOrders] = useState(0);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [analyticsError, setAnalyticsError] = useState('');
  const [ordersError, setOrdersError] = useState('');
  const [filters, setFilters] = useState({ search: '', status: '', from: '', to: '' });
  const [draftFilters, setDraftFilters] = useState(filters);
  useEffect(() => {
    api<any>('/analytics').then(setStats).catch(err => setAnalyticsError(err instanceof Error ? err.message : 'Unable to load analytics'));
    api<{items:any[]}>('/analytics/daily-reports?limit=5').then(data => setReports(data.items)).catch(err => setAnalyticsError(err instanceof Error ? err.message : 'Unable to load reports'));
    api<any[]>('/reservations').then(setReservations).catch(err => setOrdersError(err instanceof Error ? err.message : 'Unable to load reservations'));
  }, []);
  useEffect(() => {
    const query = new URLSearchParams({ page: String(page), limit: '10' });
    if (filters.search) query.set('search', filters.search);
    if (filters.status) query.set('status', filters.status);
    if (filters.from) query.set('from', filters.from);
    if (filters.to) query.set('to', filters.to);
    api<{items:any[]; pages:number; total:number}>(`/orders?${query.toString()}`)
      .then(data => { setOrders(data.items); setPageCount(data.pages); setTotalOrders(data.total); })
      .catch(err => setOrdersError(err instanceof Error ? err.message : 'Unable to load orders'))
      .finally(() => setOrdersLoading(false));
  }, [filters, page]);
  const chartData = stats?.popularDishes?.map((dish:any) => ({ name: dish.name, quantity: dish.quantity })) || [];
  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPage(1);
    setOrdersLoading(true);
    setOrdersError('');
    setFilters({ ...draftFilters, search: draftFilters.search.trim() });
  }
  function clearFilters() {
    const empty = { search: '', status: '', from: '', to: '' };
    setDraftFilters(empty);
    setFilters(empty);
    setPage(1);
    setOrdersLoading(true);
    setOrdersError('');
  }
  async function updateOrderStatus(orderId: string, status: string) {
    try {
      const updated = await api<any>(`/orders/${orderId}/status`, { method: 'PATCH', body: JSON.stringify({ status }) });
      setOrders(current => current.map(order => order.id === updated.id ? updated : order));
    } catch (error) {
      setOrdersError(error instanceof Error ? error.message : 'Unable to update order');
    }
  }
  async function updateReservationStatus(reservationId: string, status: string) {
    try {
      const updated = await api<any>(`/reservations/${reservationId}/status`, { method: 'PATCH', body: JSON.stringify({ status }) });
      setReservations(current => current.map(reservation => reservation.id === updated.id ? updated : reservation));
    } catch (error) {
      setOrdersError(error instanceof Error ? error.message : 'Unable to update reservation');
    }
  }
  return <Shell><div className="dashboard"><aside className="dashboard-nav"><div className="footer-brand"><span>S</span><strong>SAVORIA</strong></div><Link to="/dashboard" className="active"><BarChart3/>Overview</Link><Link to="/menu"><Utensils/>Menu</Link><Link to="/orders"><ShoppingBag/>Orders</Link><Link to="/reservations"><CalendarDays/>Reservations</Link></aside><section className="dashboard-main"><div className="dashboard-heading"><div><p className="eyebrow">Operations</p><h1>Good evening, team.</h1></div><span className="live-dot">Live</span></div>{analyticsError && <p className="form-error" role="alert">{analyticsError}</p>}<div className="metric-grid"><article><p>Revenue</p><h2>${Number(stats?.totalRevenue || 0).toFixed(2)}</h2></article><article><p>Orders</p><h2>{stats?.totalOrders || 0}</h2></article><article><p>Average order</p><h2>${Number(stats?.averageOrderValue || 0).toFixed(2)}</h2></article><article><p>Customers</p><h2>{stats?.customers || 0}</h2></article></div><div className="dashboard-grid"><article className="chart-card"><h3>Popular dishes</h3>{chartData.length ? <ResponsiveContainer width="100%" height={260}><BarChart data={chartData}><CartesianGrid strokeDasharray="3 3" vertical={false}/><XAxis dataKey="name" hide/><YAxis/><Tooltip/><Bar dataKey="quantity" fill="#741f35" radius={[6,6,0,0]}/></BarChart></ResponsiveContainer> : <div className="chart-empty">No sales data yet</div>}</article><article className="recent-card"><h3>Daily sales reports</h3>{reports.length ? reports.map(report => <div key={report.id}><span><b>{new Date(report.reportDate).toLocaleDateString()}</b><small>{report.totalOrders} orders</small></span><strong>${Number(report.totalRevenue).toFixed(2)}</strong></div>) : <p className="report-empty">Reports are generated daily after deployment.</p>}</article></div><section className="orders-panel"><div className="orders-panel-heading"><h2>Orders</h2><span>{totalOrders} matching</span></div><form className="dashboard-filters" onSubmit={applyFilters}><label>Search<input value={draftFilters.search} onChange={event => setDraftFilters({ ...draftFilters, search: event.target.value })} placeholder="Order, customer, email"/></label><label>Status<select value={draftFilters.status} onChange={event => setDraftFilters({ ...draftFilters, status: event.target.value })}><option value="">All statuses</option>{['PENDING','CONFIRMED','PREPARING','READY','OUT_FOR_DELIVERY','DELIVERED','CANCELLED'].map(status => <option key={status} value={status}>{status.replaceAll('_',' ')}</option>)}</select></label><label>From<input type="date" value={draftFilters.from} onChange={event => setDraftFilters({ ...draftFilters, from: event.target.value })}/></label><label>To<input type="date" value={draftFilters.to} onChange={event => setDraftFilters({ ...draftFilters, to: event.target.value })}/></label><div className="filter-actions"><button className="primary" type="submit">Apply</button><button className="secondary" type="button" onClick={clearFilters}>Clear</button></div></form>{ordersError && <p className="form-error" role="alert">{ordersError}</p>  }<div className="dashboard-order-list" aria-live="polite">{ordersLoading ? <p className="orders-state">Loading orders...</p> : orders.length ? orders.map(order => <article key={order.id}><span><b>{order.orderNumber}</b><small>{order.user?.name || 'Customer'} · {new Date(order.createdAt).toLocaleDateString()}</small></span><label className="order-status">Status<select aria-label={`Status for ${order.orderNumber}`} value={order.status} onChange={event => void updateOrderStatus(order.id, event.target.value)}>{['PENDING','CONFIRMED','PREPARING','READY','OUT_FOR_DELIVERY','DELIVERED','CANCELLED'].map(status => <option key={status} value={status}>{status.replaceAll('_',' ')}</option>)}</select></label><strong>${Number(order.total).toFixed(2)}</strong></article>) : <p className="orders-state">No orders match these filters.</p>}</div>    <div className="pagination"><button type="button" className="secondary" disabled={page <= 1 || ordersLoading} onClick={() => { setOrdersLoading(true); setPage(current => current - 1); }}>Previous</button><span>Page {page} of {Math.max(pageCount, 1)}</span><button type="button" className="secondary" disabled={pageCount === 0 || page >= pageCount || ordersLoading} onClick={() => { setOrdersLoading(true); setPage(current => current + 1); }}>Next</button></div></section>
  <section className="orders-panel"><div className="orders-panel-heading"><h2>Reservations</h2><span>{reservations.length} total</span></div>{reservations.length ? <div className="dashboard-order-list">{reservations.map(reservation => <article key={reservation.id}><span><b>{reservation.user?.name || 'Customer'}</b><small>{new Date(reservation.date).toLocaleDateString()} · {reservation.time} · {reservation.guests} guests</small></span><label className="order-status">Status<select aria-label={`Status for reservation ${reservation.id}`} value={reservation.status} onChange={event => void updateReservationStatus(reservation.id, event.target.value)}>{['PENDING','CONFIRMED','CANCELLED','COMPLETED'].map(status => <option key={status} value={status}>{status}</option>)}</select></label></article>)}</div> : <p className="orders-state">No reservations yet.</p>}</section>
  {user?.role === 'ADMIN' && <AdminMenuTools/>}
  </section></div></Shell>;
}

function AppRoutes() {
  return <Routes>
    <Route path="/" element={<Home/>}/>
    <Route path="/menu" element={<MenuPage/>}/>
    <Route path="/menu/:slug" element={<Details/>}/>
    <Route path="/about" element={<About/>}/>
    <Route path="/contact" element={<Contact/>}/>
    <Route path="/reservations" element={<Reservations/>}/>
    <Route path="/login" element={<Login/>}/>
    <Route path="/cart" element={<Cart/>}/>
    <Route path="/checkout" element={<Protected><Checkout/></Protected>}/>
    <Route path="/orders" element={<Protected><Orders/></Protected>}/>
    <Route path="/dashboard" element={<Protected allowedRoles={['ADMIN', 'STAFF']}><Dashboard/></Protected>}/>
    <Route path="*" element={<Navigate to="/" replace/>}/>
  </Routes>;
}

export default function App() {
  return <BrowserRouter><AppRoutes/></BrowserRouter>;
}

