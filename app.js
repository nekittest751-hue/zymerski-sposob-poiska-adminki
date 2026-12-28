const $ = s => document.querySelector(s);
const logEl = $('#log');
const frame = $('#frame');
const blocked = $('#blocked');

function log(msg, cls = '') {
  const d = document.createElement('div');
  if (cls) d.className = cls;
  d.textContent = msg;
  logEl.append(d);
  logEl.scrollTop = logEl.scrollHeight;
}

$('#clear').onclick = () => { logEl.innerHTML = ''; };

// Словарь путей
const ADMIN_PATHS = [
  '/admin', '/admin/', '/admin/login', '/admin/login.php',
  '/administrator', '/administrator/', '/wp-admin', '/wp-admin/',
  '/wp-login.php', '/manager/html', '/manager', '/panel',
  '/cpanel', '/login', '/login.php', '/signin', '/auth',
  '/dashboard', '/control', '/backend', '/secure',
  '/phpmyadmin', '/pma', '/mysql', '/db',
  '/api/admin', '/api/v1/admin', '/graphql',
  '/.git/config', '/.env', '/config.php', '/backup.zip',
  '/robots.txt', '/sitemap.xml'
];

// Нормализация домена
function normalizeDomain(input) {
  let d = input.trim();
  if (!/^https?:\/\//i.test(d)) d = 'https://' + d;
  try {
    const u = new URL(d);
    return u.origin;
  } catch {
    return null;
  }
}

// Загрузка сайта в iframe
function loadSite(origin) {
  blocked.style.display = 'none';
  frame.style.display = 'block';
  frame.src = origin;
  // Если через 4 секунды iframe пустой — показываем заглушку
  const timer = setTimeout(() => {
    try {
      const doc = frame.contentDocument;
      if (!doc || doc.body.innerHTML.trim() === '') {
        blocked.style.display = 'flex';
        frame.style.display = 'none';
      }
    } catch {
      // cross-origin — не можем проверить, но iframe уже загружен
    }
  }, 4000);
  frame.onload = () => clearTimeout(timer);
}

$('#open').onclick = () => {
  const origin = normalizeDomain($('#domain').value);
  if (!origin) { log('Некорректный домен', 'err'); return; }
  log('Загружаю: ' + origin, 'dim');
  loadSite(origin);
};

$('#open-tab').onclick = () => {
  const origin = normalizeDomain($('#domain').value);
  if (origin) window.open(origin, '_blank');
};

// Сканирование через CORS-прокси
async function probeViaProxy(url) {
  // Публичный прокси — медленно, но работает
  const proxy = 'https://api.allorigins.win/raw?url=' + encodeURIComponent(url);
  try {
    const r = await fetch(proxy, { signal: AbortSignal.timeout(8000) });
    return { status: r.status, ok: r.ok, text: await r.text() };
  } catch (e) {
    return { status: 0, ok: false, error: e.message };
  }
}

$('#scan').onclick = async () => {
  const origin = normalizeDomain($('#domain').value);
  if (!origin) { log('Некорректный домен', 'err'); return; }

  log('=== Сканирование ' + origin + ' ===', 'ok');
  log('Путей в словаре: ' + ADMIN_PATHS.length, 'dim');
  log('Прокси: allorigins.win (медленно, ~150мс на запрос)', 'warn');

  let found = 0;
  for (let i = 0; i < ADMIN_PATHS.length; i++) {
    const path = ADMIN_PATHS[i];
    const url = origin + path;
    const res = await probeViaProxy(url);

    if (res.status === 200) {
      log(`[200] ${path}`, 'ok');
      found++;
    } else if (res.status === 401 || res.status === 403) {
      log(`[${res.status}] ${path} (панель есть, но закрыта)`, 'warn');
      found++;
    } else if (res.status === 0) {
      log(`[ERR] ${path} — ${res.error}`, 'err');
    } else {
      log(`[${res.status}] ${path}`, 'dim');
    }

    // пауза чтобы не забанили прокси
    await new Promise(r => setTimeout(r, 200));
  }

  log('=== Готово. Найдено: ' + found + ' ===', 'ok');
};
