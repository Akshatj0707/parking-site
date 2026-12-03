'use strict';

// The front door: opening the site (or the booking page) without being signed in goes to the sign in / sign up page first, and
// after signing in or signing up the customer carries on to booking. People who are already signed in skip the sign in page.
// The public home page (rates, how it works) stays open at /home.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { makeSite } = require('./helpers');

const OP = { OPERATOR_PASSWORD: 'correct horse battery' };
const REQUIRED = { ...OP, CUSTOMER_LOGIN_REQUIRED: 'on' }; // the default of a real site (the test helper turns it off)
const HTML_ASK = { accept: 'text/html,application/xhtml+xml' };
const NO_FOLLOW = { redirect: 'manual', headers: HTML_ASK };
const SIGN_IN_FIRST = '/login?next=%2Fbook';

const cookieOf = (r) => {
  const line = r.headers.getSetCookie().find((c) => c.startsWith('bf_session='));
  return line && !line.startsWith('bf_session=;') ? line.split(';')[0] : null;
};
const asCookie = (cookie) => ({ redirect: 'manual', headers: { cookie, ...HTML_ASK } });
const PUBLIC = path.join(__dirname, '..', 'public');

async function site(t, env = REQUIRED) {
  const s = await makeSite({ env });
  t.after(() => s.close());
  return s;
}

test('opening the site without being signed in goes to the sign in page, which then carries on to booking', async (t) => {
  const s = await site(t);
  const r = await s.get('/', NO_FOLLOW);
  assert.equal(r.status, 302);
  assert.equal(r.headers.get('location'), SIGN_IN_FIRST);
  assert.equal(r.headers.get('cache-control'), 'no-store', 'a browser never remembers the redirect');
  const login = await s.get(r.headers.get('location'));
  assert.equal(login.status, 200);
  assert.ok(login.text.includes('auth-root'), 'it is the sign in / sign up page');
});

test('the booking page needs a signed-in customer: a visitor is sent to sign in first', async (t) => {
  const s = await site(t);
  const r = await s.get('/book', NO_FOLLOW);
  assert.equal(r.status, 302);
  assert.equal(r.headers.get('location'), SIGN_IN_FIRST);
  const asker = await s.post('/api/auth/signup', { name: 'Asha Verma', email: 'asha.verma@example.com', password: 'a-good-password' });
  assert.equal(asker.status, 201, asker.text);
  const cookie = cookieOf(asker);
  const open = await s.get('/book', asCookie(cookie));
  assert.equal(open.status, 200);
  assert.ok(open.text.includes('Book a bay') || open.text.includes('Your vehicle'), 'a signed-in customer sees the booking page');
});

test('a signed-in customer who opens the site goes straight to booking', async (t) => {
  const s = await site(t);
  const signup = await s.post('/api/auth/signup', { name: 'Asha Verma', email: 'asha.verma@example.com', password: 'a-good-password' });
  const r = await s.get('/', asCookie(cookieOf(signup)));
  assert.equal(r.status, 302);
  assert.equal(r.headers.get('location'), '/book');
});

test('the owner who opens the site goes to the dashboard, and an attendant to the scanner', async (t) => {
  const s = await site(t);
  const admin = await s.post('/api/auth/login', { identifier: 'operator', password: OP.OPERATOR_PASSWORD });
  assert.equal(admin.status, 200, admin.text);
  const adminCookie = cookieOf(admin);
  const r = await s.get('/', asCookie(adminCookie));
  assert.equal(r.headers.get('location'), '/dashboard');
  const made = await s.post('/api/dashboard/attendants', { name: 'Ramesh Gate', email: 'ramesh.gate@example.com', password: 'gate-pass-1234' }, { headers: { cookie: adminCookie, accept: 'application/json' } });
  assert.equal(made.status, 201, made.text);
  const gate = await s.post('/api/auth/login', { identifier: 'ramesh.gate@example.com', password: 'gate-pass-1234' });
  const g = await s.get('/', asCookie(cookieOf(gate)));
  assert.equal(g.headers.get('location'), '/scan');
});

test('a signed-out browser or a signed-in staff member are not given the old direct route to booking', async (t) => {
  const s = await site(t);
  // Signing out lands on / and so on the sign in page.
  const gone = await s.get('/', { redirect: 'manual', headers: { ...HTML_ASK, cookie: 'bf_session=not-a-real-session' } });
  assert.equal(gone.headers.get('location'), SIGN_IN_FIRST);
});

test('the public home page is still open at /home, and its section links work', async (t) => {
  const s = await site(t);
  const home = await s.get('/home', NO_FOLLOW);
  assert.equal(home.status, 200);
  assert.ok(home.text.includes('id="pricing"') && home.text.includes('id="how"'));
  for (const file of ['auth', 'book', 'legal', 'lookup']) {
    const html = fs.readFileSync(path.join(PUBLIC, file + '.html'), 'utf8');
    assert.ok(html.includes('href="/home#pricing"') && !html.includes('href="/#pricing"'), `${file}.html links to /home#pricing`);
  }
});

test('after signing in the page sends a customer to booking and staff only to staff pages', () => {
  const js = fs.readFileSync(path.join(PUBLIC, 'js', 'auth.js'), 'utf8');
  assert.ok(js.includes('isStaff(done.user) ? operatorPath(wanted) : !operatorPath(wanted)'), 'staff never land on /book, customers never on a staff page');
  assert.ok(js.includes("wanted && !operatorPath(wanted) ? wanted : '/account'"), 'a new customer carries on to the page they wanted (booking)');
});

test('when the owner lets people book without an account the site address shows the home page and booking stays open', async (t) => {
  const s = await site(t, { ...OP, CUSTOMER_LOGIN_REQUIRED: 'off' });
  const root = await s.get('/', NO_FOLLOW);
  assert.equal(root.status, 200, 'no redirect');
  assert.ok(root.text.includes('id="pricing"') && root.text.includes('id="how"'), 'it is the home page');
  const book = await s.get('/book', NO_FOLLOW);
  assert.equal(book.status, 200, 'a visitor can open booking');
});

test('the home page says what is true about accounts for the way the site is set up', async (t) => {
  const on = await site(t);
  const required = (await on.get('/home')).text;
  assert.ok(required.includes('Sign in or create a free account once'), 'it says an account is needed');
  assert.ok(!required.includes('No account and no app'), 'it never says that no account is needed');
  assert.ok(required.includes('Yes, a free one'), 'the question "Do I need an account?" is answered yes');
  const off = await site(t, { ...OP, CUSTOMER_LOGIN_REQUIRED: 'off' });
  const optional = (await off.get('/home')).text;
  assert.ok(optional.includes('No account and no app') && optional.includes('No. You book with your vehicle number'));
  assert.ok(!optional.includes('{{'), 'no unfilled placeholder is left on the page');
});
