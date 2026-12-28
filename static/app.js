import { STATUS_SNAPSHOT, WORKSPACE_FILES, createSeedUsers } from './data.js';
import {
  clearSessionCookie,
  createResetCode,
  formatDateTime,
  openDocument,
  readSessionCookie,
  setSessionCookie,
} from './helpers.js';

// Safe DOM builder: text is always set with textContent (no innerHTML).
function el(tag, props, ...children) {
  const node = document.createElement(tag);
  if (props) {
    for (const [k, v] of Object.entries(props)) {
      if (v === undefined || v === null || v === false) continue;
      if (k === 'class') node.className = v;
      else if (k === 'value') node.value = v;
      else if (k === 'checked') node.checked = Boolean(v);
      else if (k === 'disabled') node.disabled = Boolean(v);
      else if (k.startsWith('on') && typeof v === 'function') {
        node.addEventListener(k.slice(2).toLowerCase(), v);
      } else {
        node.setAttribute(k, String(v));
      }
    }
  }
  for (const child of children) {
    if (child === undefined || child === null || child === false) continue;
    if (Array.isArray(child)) {
      for (const nested of child) {
        if (nested !== undefined && nested !== null && nested !== false) {
          node.appendChild(
            nested instanceof Node ? nested : document.createTextNode(String(nested))
          );
        }
      }
    } else {
      node.appendChild(
        child instanceof Node ? child : document.createTextNode(String(child))
      );
    }
  }
  return node;
}

const state = {
  users: createSeedUsers(),
  currentUserId: null,
  sessionId: readSessionCookie(),
  resetCodes: [],
  route: 'login',
  profileId: 2,
  selectedDoc: 'sample.txt',
  docError: null,
  docResult: openDocument('sample.txt'),
  directoryQuery: '',
  adminQuery: '',
  editingUserId: null,
  notice: null,
  resetUsername: '',
  lastResetCode: null,
};

function currentUser() {
  return state.users.find((u) => u.id === state.currentUserId) || null;
}

function alertBox(notice) {
  if (!notice) return null;
  const cls =
    notice.kind === 'err' ? 'alert alert-err' : notice.kind === 'ok' ? 'alert alert-ok' : 'alert';
  return el('div', { class: cls }, notice.text);
}

function setHash(route, param) {
  if (route === 'profile' && param) {
    window.location.hash = `#profile/${param}`;
  } else {
    window.location.hash = `#${route}`;
  }
}

function go(route, param) {
  state.notice = null;
  state.route = route;
  if (route === 'profile' && param) {
    state.profileId = Number(param);
  }
  setHash(route, param);
  render();
}

function syncFromHash() {
  const raw = (window.location.hash || '').replace(/^#/, '').trim();
  if (!raw) return;
  if (raw.startsWith('profile/')) {
    const id = Number(raw.split('/')[1]);
    if (!Number.isNaN(id)) {
      state.route = 'profile';
      state.profileId = id;
      render();
      return;
    }
  }
  const allowed = [
    'login',
    'admin-login',
    'register',
    'forgot',
    'dashboard',
    'profile',
    'directory',
    'documents',
    'settings',
    'admin',
    'status',
  ];
  if (allowed.includes(raw)) {
    state.route = raw;
    render();
  }
}

window.addEventListener('hashchange', syncFromHash);

// Auth pages (clean dark minimal card)
function authPage(heading, subtext, content) {
  return el(
    'div',
    { class: 'auth-screen' },
    el(
      'header',
      { class: 'auth-top' },
      el('button', { type: 'button', class: 'auth-brand', onClick: () => go('login') }, 'Harbor Desk'),
      el(
        'div',
        { class: 'auth-top-links' },
        el('button', { type: 'button', class: 'auth-nav-link', onClick: () => go('login') }, 'Sign in'),
        el('button', { type: 'button', class: 'auth-nav-link', onClick: () => go('admin-login') }, 'Admin'),
        el('button', { type: 'button', class: 'auth-nav-link', onClick: () => go('register') }, 'Create account')
      )
    ),
    el(
      'main',
      { class: 'auth-center' },
      el(
        'div',
        { class: 'auth-box' },
        el('h1', { class: 'auth-heading' }, heading),
        el('p', { class: 'auth-sub' }, subtext),
        content
      )
    ),
    el(
      'footer',
      { class: 'auth-foot' },
      el('span', null, 'Harbor Desk'),
      el('button', { type: 'button', class: 'auth-nav-link', onClick: () => go('status') }, 'System status')
    )
  );
}

function renderLogin(adminPortal) {
  const uInput = el('input', {
    id: 'username',
    name: 'username',
    type: 'text',
    class: 'auth-input',
    autocomplete: 'username',
    required: true,
  });
  const pInput = el('input', {
    id: 'password',
    name: 'password',
    type: 'password',
    class: 'auth-input',
    autocomplete: 'current-password',
    required: true,
  });

  const form = el(
    'form',
    {
      class: 'auth-form',
      onSubmit: (e) => {
        e.preventDefault();
        const username = uInput.value.trim();
        const password = pInput.value;
        const userRecord = state.users.find(
          (u) => u.username.toLowerCase() === username.toLowerCase()
        );
        if (!userRecord) {
          state.notice = {
            kind: 'err',
            text: `No account found for username "${username}".`,
          };
          render();
          return;
        }
        if (userRecord.password !== password) {
          state.notice = {
            kind: 'err',
            text: `Incorrect password for "${userRecord.username}".`,
          };
          render();
          return;
        }
        if (adminPortal && userRecord.role !== 'admin') {
          state.notice = {
            kind: 'err',
            text: 'This sign-in page is reserved for administrator accounts.',
          };
          render();
          return;
        }
        userRecord.lastLogin = formatDateTime();
        state.currentUserId = userRecord.id;
        state.sessionId = setSessionCookie(userRecord.id);
        state.profileId = userRecord.id;
        state.notice = null;
        go(adminPortal ? 'admin' : 'dashboard');
      },
    },
    state.notice
      ? el('div', { class: state.notice.kind === 'err' ? 'auth-alert' : 'auth-notice' }, state.notice.text)
      : null,
    el('div', null, el('label', { class: 'auth-label', for: 'username' }, 'Username'), uInput),
    el(
      'div',
      null,
      el(
        'div',
        { class: 'row-between', style: 'margin-bottom: 5px;' },
        el('label', { class: 'auth-label', for: 'password', style: 'margin-bottom: 0;' }, 'Password'),
        !adminPortal
          ? el('button', { type: 'button', class: 'auth-link', onClick: () => go('forgot') }, 'Forgot password?')
          : null
      ),
      pInput
    ),
    el('button', { type: 'submit', class: 'auth-btn' }, adminPortal ? 'Sign in as admin' : 'Sign in')
  );

  const links = adminPortal
    ? el(
        'div',
        { class: 'auth-links' },
        el('button', { type: 'button', class: 'auth-link', onClick: () => go('login') }, 'Back to member sign in')
      )
    : el(
        'div',
        { class: 'auth-links' },
        el('button', { type: 'button', class: 'auth-link', onClick: () => go('register') }, 'Create an account'),
        el('button', { type: 'button', class: 'auth-link', onClick: () => go('admin-login') }, 'Admin login')
      );

  return authPage(
    adminPortal ? 'Admin sign in' : 'Sign in',
    adminPortal ? 'Access team account administration' : 'Enter your Harbor Desk credentials',
    el('div', null, form, links)
  );
}

function renderRegister() {
  const uInput = el('input', { id: 'reg-u', type: 'text', class: 'auth-input', required: true });
  const eInput = el('input', { id: 'reg-e', type: 'email', class: 'auth-input', required: true });
  const pInput = el('input', { id: 'reg-p', type: 'password', class: 'auth-input', required: true });

  const form = el(
    'form',
    {
      class: 'auth-form',
      onSubmit: (e) => {
        e.preventDefault();
        const username = uInput.value.trim();
        const email = eInput.value.trim();
        const password = pInput.value;
        if (state.users.some((u) => u.username.toLowerCase() === username.toLowerCase())) {
          state.notice = { kind: 'err', text: `Username "${username}" is already taken.` };
          render();
          return;
        }
        const nextId = state.users.reduce((m, u) => Math.max(m, u.id), 0) + 1;
        const account = {
          id: nextId,
          username,
          email,
          password,
          role: 'user',
          fullName: username,
          department: 'General',
          title: 'Team Member',
          bio: '',
          tier: 'standard',
          createdAt: formatDateTime(),
          lastLogin: formatDateTime(),
        };
        state.users.push(account);
        state.currentUserId = account.id;
        state.sessionId = setSessionCookie(account.id);
        state.profileId = account.id;
        go('dashboard');
      },
    },
    state.notice ? el('div', { class: 'auth-alert' }, state.notice.text) : null,
    el('div', null, el('label', { class: 'auth-label', for: 'reg-u' }, 'Username'), uInput),
    el('div', null, el('label', { class: 'auth-label', for: 'reg-e' }, 'Email'), eInput),
    el('div', null, el('label', { class: 'auth-label', for: 'reg-p' }, 'Password'), pInput),
    el('button', { type: 'submit', class: 'auth-btn' }, 'Create account')
  );

  return authPage(
    'Create account',
    'Register for a Harbor Desk workspace account',
    el(
      'div',
      null,
      form,
      el(
        'div',
        { class: 'auth-links' },
        el('span', null, 'Already have an account?'),
        el('button', { type: 'button', class: 'auth-link', onClick: () => go('login') }, 'Sign in')
      )
    )
  );
}

function renderForgot() {
  const userInput = el('input', {
    id: 'forgot-user',
    type: 'text',
    class: 'auth-input',
    value: state.resetUsername,
    placeholder: 'Username',
    required: true,
  });
  const codeInput = el('input', {
    id: 'forgot-code',
    type: 'text',
    class: 'auth-input mono',
    value: state.lastResetCode || '',
    placeholder: 'Reset code',
    required: true,
  });
  const passInput = el('input', {
    id: 'forgot-pass',
    type: 'password',
    class: 'auth-input',
    placeholder: 'New password',
    required: true,
  });

  const body = el(
    'div',
    { class: 'auth-form' },
    state.notice
      ? el('div', { class: state.notice.kind === 'err' ? 'auth-alert' : 'auth-notice' }, state.notice.text)
      : null,
    el(
      'form',
      {
        class: 'auth-form',
        onSubmit: (e) => {
          e.preventDefault();
          const uname = userInput.value.trim();
          state.resetUsername = uname;
          const target = state.users.find((u) => u.username.toLowerCase() === uname.toLowerCase());
          if (!target) {
            state.lastResetCode = null;
            state.notice = { kind: 'err', text: `No account registered with username "${uname}".` };
            render();
            return;
          }
          const code = createResetCode(target);
          state.lastResetCode = code;
          state.resetCodes.push({ code, userId: target.id });
          state.notice = {
            kind: 'info',
            text: `Reset code generated (no email server configured): ${code}`,
          };
          render();
        },
      },
      el('label', { class: 'auth-label', for: 'forgot-user' }, 'Request reset code'),
      el('div', { class: 'row' }, userInput, el('button', { type: 'submit', class: 'auth-btn-secondary' }, 'Send'))
    ),
    el(
      'form',
      {
        class: 'auth-form',
        style: 'padding-top: 14px; border-top: 1px solid #343d48;',
        onSubmit: (e) => {
          e.preventDefault();
          const code = codeInput.value.trim();
          const entry = state.resetCodes.find((r) => r.code === code);
          if (!entry) {
            state.notice = { kind: 'err', text: 'Invalid reset code.' };
            render();
            return;
          }
          const target = state.users.find((u) => u.id === entry.userId);
          if (target) {
            target.password = passInput.value;
          }
          state.notice = { kind: 'info', text: 'Password updated. You can now sign in.' };
          render();
        },
      },
      el('label', { class: 'auth-label', for: 'forgot-code' }, 'Enter code and new password'),
      codeInput,
      passInput,
      el('button', { type: 'submit', class: 'auth-btn' }, 'Reset password')
    ),
    el(
      'div',
      { class: 'auth-links' },
      el('button', { type: 'button', class: 'auth-link', onClick: () => go('login') }, 'Back to sign in')
    )
  );

  return authPage('Reset password', 'Recover access to your account', body);
}

// Signed-in workspace shell
function workspace(breadcrumb, inner) {
  const user = currentUser();
  const nav = [
    { id: 'dashboard', label: 'Dashboard', show: Boolean(user) },
    {
      id: 'profile',
      label: 'Profile',
      show: Boolean(user),
      onClick: () => go('profile', user ? user.id : 1),
    },
    { id: 'directory', label: 'Directory', show: Boolean(user) },
    { id: 'documents', label: 'Documents', show: Boolean(user) },
    { id: 'settings', label: 'Settings', show: Boolean(user) },
    { id: 'admin', label: 'Manage users', show: Boolean(user && user.role === 'admin') },
  ];

  return el(
    'div',
    { class: 'shell' },
    el(
      'aside',
      { class: 'sidebar' },
      el(
        'div',
        { class: 'sidebar-top' },
        el('button', { type: 'button', class: 'brand-mark', onClick: () => go(user ? 'dashboard' : 'login') }, 'Harbor Desk')
      ),
      el(
        'nav',
        { class: 'nav-list' },
        nav
          .filter((item) => item.show)
          .map((item) =>
            el(
              'button',
              {
                type: 'button',
                class: `nav-item${state.route === item.id ? ' active' : ''}`,
                onClick: item.onClick || (() => go(item.id)),
              },
              item.label
            )
          )
      ),
      el(
        'div',
        { class: 'sidebar-bottom' },
        user
          ? [
              el(
                'div',
                null,
                el('div', { class: 'user-summary-name' }, user.fullName || user.username),
                el('div', { class: 'user-summary-meta' }, `${user.username} · ${user.role}`)
              ),
              el(
                'button',
                {
                  type: 'button',
                  class: 'btn btn-secondary btn-sm',
                  onClick: () => {
                    state.currentUserId = null;
                    clearSessionCookie();
                    state.sessionId = null;
                    go('login');
                  },
                },
                'Sign out'
              ),
            ]
          : el('button', { type: 'button', class: 'btn btn-primary btn-sm', onClick: () => go('login') }, 'Sign in')
      )
    ),
    el(
      'div',
      { class: 'main-col' },
      el(
        'header',
        { class: 'header' },
        el('div', { class: 'header-crumb' }, 'Harbor Desk / ', el('strong', null, breadcrumb)),
        el(
          'div',
          { class: 'header-actions' },
          user ? el('span', { class: 'mono tabular' }, `ID #${user.id}`) : null
        )
      ),
      el('main', { class: 'main-body' }, inner),
      el(
        'footer',
        { class: 'app-footer' },
        el('span', null, 'Harbor Desk Team Portal'),
        el('button', { type: 'button', class: 'subtle-link', onClick: () => go('status') }, 'System status')
      )
    )
  );
}

function renderDashboard() {
  const user = currentUser();
  if (!user) return renderLogin(false);

  return el(
    'div',
    { class: 'stack-lg' },
    el(
      'div',
      { class: 'page-header' },
      el(
        'div',
        null,
        el('h1', { class: 'page-title' }, `Welcome back, ${user.fullName || user.username}`),
        el('p', { class: 'page-desc' }, `${user.title} · ${user.department}`)
      ),
      el('button', { type: 'button', class: 'btn btn-primary', onClick: () => go('settings') }, 'Edit profile')
    ),
    el(
      'div',
      { class: 'grid-dash' },
      el(
        'section',
        { class: 'panel stack-md' },
        el('h2', { class: 'panel-title' }, 'Account overview'),
        el(
          'div',
          null,
          el('div', { class: 'kv' }, el('span', { class: 'kv-k' }, 'Member ID'), el('span', { class: 'kv-v mono tabular' }, user.id)),
          el('div', { class: 'kv' }, el('span', { class: 'kv-k' }, 'Username'), el('span', { class: 'kv-v mono' }, user.username)),
          el('div', { class: 'kv' }, el('span', { class: 'kv-k' }, 'Email'), el('span', { class: 'kv-v' }, user.email)),
          el('div', { class: 'kv' }, el('span', { class: 'kv-k' }, 'Role'), el('span', { class: 'kv-v' }, user.role)),
          el('div', { class: 'kv' }, el('span', { class: 'kv-k' }, 'Department'), el('span', { class: 'kv-v' }, user.department)),
          el('div', { class: 'kv' }, el('span', { class: 'kv-k' }, 'Member since'), el('span', { class: 'kv-v mono tabular' }, user.createdAt))
        ),
        user.bio
          ? el('div', { class: 'divider-top' }, el('div', { class: 'label', style: 'margin-bottom: 4px;' }, 'About'), el('p', { style: 'margin: 0; font-size: 13px; color: var(--text-muted);' }, user.bio))
          : null
      ),
      el(
        'section',
        { class: 'panel stack-md' },
        el('h2', { class: 'panel-title' }, 'Quick links'),
        el(
          'div',
          { class: 'stack-sm' },
          el('button', { type: 'button', class: 'btn btn-secondary', style: 'justify-content: flex-start;', onClick: () => go('profile', user.id) }, 'View my profile'),
          el('button', { type: 'button', class: 'btn btn-secondary', style: 'justify-content: flex-start;', onClick: () => go('directory') }, 'Browse team directory'),
          el('button', { type: 'button', class: 'btn btn-secondary', style: 'justify-content: flex-start;', onClick: () => go('documents') }, 'Open shared documents'),
          el('button', { type: 'button', class: 'btn btn-secondary', style: 'justify-content: flex-start;', onClick: () => go('settings') }, 'Update account settings')
        )
      )
    )
  );
}

function renderProfile() {
  const user = currentUser();
  if (!user) return renderLogin(false);
  const member = state.users.find((u) => u.id === state.profileId) || null;

  return el(
    'div',
    { class: 'stack-lg', style: 'max-width: 760px;' },
    el(
      'div',
      { class: 'page-header' },
      el(
        'div',
        null,
        el('h1', { class: 'page-title' }, member ? member.fullName : 'Profile not found'),
        el('p', { class: 'page-desc mono tabular' }, `Member ID #${state.profileId}`)
      ),
      user.id === state.profileId
        ? el('button', { type: 'button', class: 'btn btn-secondary', onClick: () => go('settings') }, 'Edit')
        : null
    ),
    member
      ? el(
          'section',
          { class: 'panel stack-md' },
          el(
            'div',
            { class: 'grid-2' },
            el('div', null, el('div', { class: 'label' }, 'Username'), el('div', { class: 'mono', style: 'margin-top: 3px;' }, member.username)),
            el('div', null, el('div', { class: 'label' }, 'Email'), el('div', { style: 'margin-top: 3px;' }, member.email)),
            el('div', null, el('div', { class: 'label' }, 'Department'), el('div', { style: 'margin-top: 3px;' }, member.department)),
            el('div', null, el('div', { class: 'label' }, 'Role'), el('div', { style: 'margin-top: 3px;' }, member.role)),
            el('div', null, el('div', { class: 'label' }, 'Job title'), el('div', { style: 'margin-top: 3px;' }, member.title || '—')),
            el('div', null, el('div', { class: 'label' }, 'Account tier'), el('div', { style: 'margin-top: 3px;' }, member.tier))
          ),
          el('div', { class: 'divider-top' }, el('div', { class: 'label' }, 'Notes'), el('p', { style: 'margin: 4px 0 0; font-size: 13px; color: var(--text-muted);' }, member.bio || 'No bio added.'))
        )
      : el('div', { class: 'panel muted' }, `No member record exists for ID ${state.profileId}.`)
  );
}

function renderDirectory() {
  const user = currentUser();
  if (!user) return renderLogin(false);

  const q = state.directoryQuery.trim().toLowerCase();
  const rows = state.users.filter(
    (u) =>
      !q ||
      u.username.toLowerCase().includes(q) ||
      u.fullName.toLowerCase().includes(q) ||
      u.department.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q)
  );

  const searchInput = el('input', {
    id: 'dir-search',
    type: 'text',
    class: 'input',
    style: 'max-width: 280px;',
    value: state.directoryQuery,
    placeholder: 'Search by name, username, or department',
    onInput: (e) => {
      state.directoryQuery = e.target.value;
      render();
      const restored = document.getElementById('dir-search');
      if (restored) {
        restored.focus();
        restored.setSelectionRange(restored.value.length, restored.value.length);
      }
    },
  });

  return el(
    'div',
    { class: 'stack-lg' },
    el(
      'div',
      { class: 'page-header' },
      el('div', null, el('h1', { class: 'page-title' }, 'Team directory'), el('p', { class: 'page-desc' }, 'Look up coworkers and departments.'))
    ),
    el(
      'section',
      { class: 'panel-flush' },
      el('div', { class: 'table-bar' }, el('span', { class: 'muted', style: 'font-size: 13px;' }, `${rows.length} member(s)`), searchInput),
      el(
        'div',
        { class: 'table-scroll' },
        el(
          'table',
          null,
          el(
            'thead',
            null,
            el('tr', null, el('th', null, 'Name'), el('th', null, 'Username'), el('th', null, 'Department'), el('th', null, 'Email'), el('th', { class: 'right' }, 'Profile'))
          ),
          el(
            'tbody',
            null,
            rows.length === 0
              ? el('tr', null, el('td', { colspan: '5', class: 'muted', style: 'text-align: center; padding: 24px;' }, 'No members match that search.'))
              : rows.map((u) =>
                  el(
                    'tr',
                    null,
                    el('td', { style: 'font-weight: 500;' }, u.fullName),
                    el('td', { class: 'mono muted' }, u.username),
                    el('td', { class: 'muted' }, u.department),
                    el('td', { class: 'muted' }, u.email),
                    el('td', { class: 'right' }, el('button', { type: 'button', class: 'link-btn', onClick: () => go('profile', u.id) }, 'Open'))
                  )
                )
          )
        )
      )
    )
  );
}

function renderDocuments() {
  const user = currentUser();
  if (!user) return renderLogin(false);

  const publicFiles = WORKSPACE_FILES.filter((f) => !f.restricted);
  const pathInput = el('input', {
    type: 'text',
    class: 'input mono',
    value: state.selectedDoc,
    placeholder: 'sample.txt',
  });

  const openByName = (name) => {
    state.selectedDoc = name;
    state.docResult = openDocument(name);
    render();
  };

  return el(
    'div',
    { class: 'stack-lg' },
    el(
      'div',
      { class: 'page-header' },
      el('div', null, el('h1', { class: 'page-title' }, 'Documents'), el('p', { class: 'page-desc' }, 'Shared text notes and team checklists.'))
    ),
    el(
      'div',
      { class: 'grid-dash', style: 'grid-template-columns: 230px minmax(0, 1fr);' },
      el(
        'aside',
        { class: 'panel stack-sm', style: 'padding: 12px;' },
        el('div', { class: 'label', style: 'padding: 4px 8px;' }, 'Shared files'),
        publicFiles.map((f) =>
          el(
            'button',
            {
              type: 'button',
              class: `file-btn mono${state.docResult.file && state.docResult.file.name === f.name ? ' active' : ''}`,
              onClick: () => openByName(f.name),
            },
            f.name
          )
        )
      ),
      el(
        'section',
        { class: 'panel stack-md' },
        el(
          'form',
          {
            class: 'row',
            onSubmit: (e) => {
              e.preventDefault();
              openByName(pathInput.value);
            },
          },
          pathInput,
          el('button', { type: 'submit', class: 'btn btn-secondary' }, 'Open')
        ),
        state.docResult.ok && state.docResult.file
          ? el(
              'div',
              { class: 'stack-sm' },
              el('div', { class: 'mono subtle', style: 'font-size: 12px;' }, state.docResult.path),
              el('pre', { class: 'doc-pre' }, state.docResult.file.content)
            )
          : el('div', { class: 'alert alert-err' }, state.docResult.message || 'Unable to open file.')
      )
    )
  );
}

function renderSettings() {
  const user = currentUser();
  if (!user) return renderLogin(false);

  const fnInput = el('input', { type: 'text', class: 'input', value: user.fullName });
  const emInput = el('input', { type: 'email', class: 'input', value: user.email });
  const dpInput = el('input', { type: 'text', class: 'input', value: user.department });
  const ttInput = el('input', { type: 'text', class: 'input', value: user.title || '' });
  const bioInput = el('textarea', { class: 'textarea' }, user.bio || '');

  const jsonInput = el(
    'textarea',
    { class: 'textarea mono', style: 'font-size: 12px; min-height: 92px;' },
    JSON.stringify({ department: user.department, title: user.title || 'Team Member' }, null, 2)
  );

  return el(
    'div',
    { class: 'stack-lg', style: 'max-width: 780px;' },
    el(
      'div',
      { class: 'page-header' },
      el('div', null, el('h1', { class: 'page-title' }, 'Account settings'), el('p', { class: 'page-desc' }, 'Manage your profile details and preferences.'))
    ),
    alertBox(state.notice),
    el(
      'form',
      {
        class: 'panel stack-md',
        onSubmit: (e) => {
          e.preventDefault();
          user.fullName = fnInput.value.trim();
          user.email = emInput.value.trim();
          user.department = dpInput.value.trim();
          user.title = ttInput.value.trim();
          user.bio = bioInput.value.trim();
          state.notice = { kind: 'ok', text: 'Your profile changes were saved.' };
          render();
        },
      },
      el('h2', { class: 'panel-title' }, 'Profile details'),
      el(
        'div',
        { class: 'grid-2' },
        el('div', { class: 'field' }, el('label', { class: 'label' }, 'Full name'), fnInput),
        el('div', { class: 'field' }, el('label', { class: 'label' }, 'Email address'), emInput),
        el('div', { class: 'field' }, el('label', { class: 'label' }, 'Department'), dpInput),
        el('div', { class: 'field' }, el('label', { class: 'label' }, 'Job title'), ttInput)
      ),
      el('div', { class: 'field' }, el('label', { class: 'label' }, 'Bio'), bioInput),
      el('div', { style: 'display: flex; justify-content: flex-end;' }, el('button', { type: 'submit', class: 'btn btn-primary' }, 'Save changes'))
    ),
    el(
      'form',
      {
        class: 'panel stack-md',
        onSubmit: (e) => {
          e.preventDefault();
          try {
            const payload = JSON.parse(jsonInput.value);
            if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
              throw new Error('Expected a JSON object.');
            }
            Object.assign(user, payload);
            state.notice = { kind: 'ok', text: 'Account preferences imported.' };
          } catch (err) {
            state.notice = { kind: 'err', text: `Could not parse JSON: ${err.message}` };
          }
          render();
        },
      },
      el('div', null, el('h2', { class: 'panel-title' }, 'Import profile JSON'), el('p', { class: 'panel-sub' }, 'Apply account fields directly from a JSON object.')),
      jsonInput,
      el('div', { style: 'display: flex; justify-content: flex-end;' }, el('button', { type: 'submit', class: 'btn btn-secondary' }, 'Apply JSON'))
    )
  );
}

function renderAdmin() {
  const user = currentUser();
  if (!user) return renderLogin(true);

  const q = state.adminQuery.trim().toLowerCase();
  const rows = state.users.filter(
    (u) =>
      !q ||
      u.username.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      String(u.id).includes(q) ||
      u.role.toLowerCase().includes(q)
  );
  const adminCount = state.users.filter((u) => u.role === 'admin').length;
  const memberCount = state.users.length - adminCount;

  const editing = state.users.find((u) => u.id === state.editingUserId) || null;
  let editForm = null;
  if (editing) {
    const fn = el('input', { type: 'text', class: 'input', value: editing.fullName, placeholder: 'Full name' });
    const un = el('input', { type: 'text', class: 'input', value: editing.username, placeholder: 'Username', required: true });
    const em = el('input', { type: 'email', class: 'input', value: editing.email, placeholder: 'Email', required: true });
    const rl = el(
      'select',
      { class: 'select' },
      el('option', { value: 'user', selected: editing.role === 'user' ? 'selected' : null }, 'user'),
      el('option', { value: 'admin', selected: editing.role === 'admin' ? 'selected' : null }, 'admin')
    );
    editForm = el(
      'form',
      {
        class: 'panel stack-md',
        onSubmit: (e) => {
          e.preventDefault();
          editing.fullName = fn.value.trim();
          editing.username = un.value.trim();
          editing.email = em.value.trim();
          editing.role = rl.value;
          state.notice = { kind: 'ok', text: `Updated account #${editing.id}.` };
          state.editingUserId = null;
          render();
        },
      },
      el(
        'div',
        { class: 'row-between' },
        el('h2', { class: 'panel-title' }, `Edit account #${editing.id} (${editing.username})`),
        el('button', { type: 'button', class: 'subtle-link', onClick: () => { state.editingUserId = null; render(); } }, 'Cancel')
      ),
      el('div', { class: 'grid-4' }, fn, un, em, rl),
      el('div', { style: 'display: flex; justify-content: flex-end;' }, el('button', { type: 'submit', class: 'btn btn-primary btn-sm' }, 'Save user'))
    );
  }

  const searchInput = el('input', {
    id: 'admin-filter',
    type: 'text',
    class: 'input',
    style: 'max-width: 250px; padding: 6px 10px; font-size: 12.5px;',
    value: state.adminQuery,
    placeholder: 'Filter accounts',
    onInput: (e) => {
      state.adminQuery = e.target.value;
      render();
      const restored = document.getElementById('admin-filter');
      if (restored) {
        restored.focus();
        restored.setSelectionRange(restored.value.length, restored.value.length);
      }
    },
  });

  return el(
    'div',
    { class: 'stack-lg' },
    el(
      'div',
      { class: 'page-header' },
      el('div', null, el('h1', { class: 'page-title' }, 'Manage users'), el('p', { class: 'page-desc' }, 'Workspace accounts and permissions.'))
    ),
    el(
      'div',
      { class: 'grid-3' },
      el('div', { class: 'panel' }, el('div', { class: 'metric-label' }, 'Total accounts'), el('div', { class: 'metric-num' }, state.users.length)),
      el('div', { class: 'panel' }, el('div', { class: 'metric-label' }, 'Administrators'), el('div', { class: 'metric-num' }, adminCount)),
      el('div', { class: 'panel' }, el('div', { class: 'metric-label' }, 'Members'), el('div', { class: 'metric-num' }, memberCount))
    ),
    alertBox(state.notice),
    editForm,
    el(
      'section',
      { class: 'panel-flush' },
      el('div', { class: 'table-bar' }, el('h2', { class: 'panel-title' }, 'Accounts'), searchInput),
      el(
        'div',
        { class: 'table-scroll' },
        el(
          'table',
          null,
          el(
            'thead',
            null,
            el('tr', null, el('th', { class: 'right', style: 'width: 60px;' }, 'ID'), el('th', null, 'Username'), el('th', null, 'Name'), el('th', null, 'Email'), el('th', null, 'Role'), el('th', { class: 'right' }, 'Actions'))
          ),
          el(
            'tbody',
            null,
            rows.map((u) =>
              el(
                'tr',
                null,
                el('td', { class: 'mono tabular right muted' }, u.id),
                el('td', { class: 'mono' }, u.username),
                el('td', null, u.fullName),
                el('td', { class: 'muted' }, u.email),
                el('td', { class: 'muted' }, u.role),
                el(
                  'td',
                  { class: 'right' },
                  el(
                    'div',
                    { class: 'row', style: 'justify-content: flex-end; gap: 6px;' },
                    el('button', { type: 'button', class: 'btn btn-secondary btn-sm', onClick: () => go('profile', u.id) }, 'View'),
                    el('button', { type: 'button', class: 'btn btn-secondary btn-sm', onClick: () => { state.editingUserId = u.id; render(); } }, 'Edit'),
                    el(
                      'button',
                      {
                        type: 'button',
                        class: 'btn btn-danger btn-sm',
                        disabled: u.id === user.id,
                        onClick: () => {
                          if (u.id === user.id) return;
                          state.users = state.users.filter((x) => x.id !== u.id);
                          state.notice = { kind: 'ok', text: `Deleted account ${u.username}.` };
                          render();
                        },
                      },
                      'Delete'
                    )
                  )
                )
              )
            )
          )
        )
      )
    )
  );
}

function renderStatus() {
  return el(
    'div',
    { class: 'stack-lg', style: 'max-width: 720px;' },
    el(
      'div',
      { class: 'page-header' },
      el('div', null, el('div', { class: 'err-code' }, 'diagnostics'), el('h1', { class: 'page-title' }, 'System status'), el('p', { class: 'page-desc' }, 'Runtime details and recent error snapshot.'))
    ),
    el(
      'section',
      { class: 'panel' },
      el('div', { class: 'kv' }, el('span', { class: 'kv-k' }, 'Service'), el('span', { class: 'kv-v mono' }, STATUS_SNAPSHOT.service)),
      el('div', { class: 'kv' }, el('span', { class: 'kv-k' }, 'Environment'), el('span', { class: 'kv-v mono' }, STATUS_SNAPSHOT.environment)),
      el('div', { class: 'kv' }, el('span', { class: 'kv-k' }, 'Debug mode'), el('span', { class: 'kv-v mono' }, String(STATUS_SNAPSHOT.debugMode))),
      el('div', { class: 'kv' }, el('span', { class: 'kv-k' }, 'Database'), el('span', { class: 'kv-v mono' }, STATUS_SNAPSHOT.database)),
      el('div', { class: 'kv' }, el('span', { class: 'kv-k' }, 'Session prefix'), el('span', { class: 'kv-v mono' }, STATUS_SNAPSHOT.sessionPrefix)),
      el('div', { class: 'kv' }, el('span', { class: 'kv-k' }, 'Reset delivery'), el('span', { class: 'kv-v mono' }, STATUS_SNAPSHOT.authResetMode)),
      el('div', { class: 'kv' }, el('span', { class: 'kv-k' }, 'Active users'), el('span', { class: 'kv-v mono tabular' }, state.users.length)),
      el('div', { class: 'kv' }, el('span', { class: 'kv-k' }, 'Last build'), el('span', { class: 'kv-v mono tabular' }, STATUS_SNAPSHOT.lastBuild))
    ),
    el(
      'section',
      { class: 'panel stack-sm' },
      el('h2', { class: 'panel-title' }, 'Recent exception trace'),
      el('pre', { class: 'doc-pre' }, STATUS_SNAPSHOT.traceSample.join('\n'))
    )
  );
}

function render() {
  const root = document.getElementById('app');
  if (!root) return;
  root.replaceChildren();

  let node;
  if (state.route === 'login') node = renderLogin(false);
  else if (state.route === 'admin-login') node = renderLogin(true);
  else if (state.route === 'register') node = renderRegister();
  else if (state.route === 'forgot') node = renderForgot();
  else {
    const titles = {
      dashboard: 'Dashboard',
      profile: `Profile #${state.profileId}`,
      directory: 'Directory',
      documents: 'Documents',
      settings: 'Settings',
      admin: 'Manage users',
      status: 'System status',
    };
    let page;
    if (state.route === 'dashboard') page = renderDashboard();
    else if (state.route === 'profile') page = renderProfile();
    else if (state.route === 'directory') page = renderDirectory();
    else if (state.route === 'documents') page = renderDocuments();
    else if (state.route === 'settings') page = renderSettings();
    else if (state.route === 'admin') page = renderAdmin();
    else page = renderStatus();
    node = workspace(titles[state.route] || 'Dashboard', page);
  }
  root.appendChild(node);
}

syncFromHash();
render();
