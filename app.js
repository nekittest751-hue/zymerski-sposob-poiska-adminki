const $ = s => document.querySelector(s);
const logEl = $('#log');
const frame = $('#frame');
const blocked = $('#blocked');
const loading = $('#loading');

function log(msg, cls = '') {
  const d = document.createElement('div');
  d.className = 'line ' + cls;
  d.textContent = msg;
  logEl.append(d);
  logEl.scrollTop = logEl.scrollHeight;
}

$('#clear').onclick = () => { logEl.innerHTML = ''; };

function normalizeDomain(input) {
  let d = input.trim();
  if (!/^https?:\/\//i.test(d)) d = 'https://' + d;
  try { return new URL(d).origin; } catch { return null; }
}

function loadSite(origin) {
  loading.classList.remove('hidden');
  blocked.style.display = 'none';
  frame.style.display = 'block';
  frame.src = origin;
  const timer = setTimeout(() => {
    loading.classList.add('hidden');
  }, 3000);
  frame.onload = () => {
    clearTimeout(timer);
    loading.classList.add('hidden');
  };
}

async function scan(type) {
  const origin = normalizeDomain($('#domain').value);
  if (!origin) { log('Некорректный домен', 'err'); return; }
  log(`\n▸ Запуск сканирования: ${type.toUpperCase()}`, 'accent');
  log(`  ${origin}`, 'dim');

  // Загружаем сайт справа
  loadSite(origin);

  const endpoint = type === 'admin' ? '/api/scan' :
                   type === 'db' ? '/api/scan_db' : '/api/scan_api';
  try {
    const r = await fetch(`${endpoint}?domain=${encodeURIComponent(origin)}`);
    const data = await r.json();
    if (!r.ok) throw new Error(data.detail || 'Ошибка');

    log(`  Найдено: ${data.found.length} из ${data.total}`, 'ok');
    if (data.found.length === 0) {
      log('  Ничего не найдено.', 'warn');
    } else {
      data.found.forEach(f => {
        const s = f.status;
        const cls = s === 200 ? 'ok' : 'warn';
        log(`  [${s}] ${f.path}${s === 401 || s === 403 ? ' (закрыто)' : ''}`, cls);
      });
    }
  } catch (e) {
    log(`  Ошибка: ${e.message}`, 'err');
  }
}

$('#scan-admin').onclick = () => scan('admin');
$('#scan-db').onclick = () => scan('db');
$('#scan-api').onclick = () => scan('api');

$('#open').onclick = () => {
  const origin = normalizeDomain($('#domain').value);
  if (!origin) { log('Некорректный домен', 'err'); return; }
  log(`▸ Загрузка: ${origin}`, 'accent');
  loadSite(origin);
};

$('#source').onclick = async () => {
  const origin = normalizeDomain($('#domain').value);
  if (!origin) { log('Некорректный домен', 'err'); return; }
  log(`▸ Дамп исходника: ${origin}`, 'accent');
  try {
    const r = await fetch(`/api/source?url=${encodeURIComponent(origin)}`);
    const data = await r.json();
    if (!r.ok) throw new Error(data.detail || 'Ошибка');
    log(`  Статус: ${data.status}, длина: ${data.html.length}`, 'ok');
    const blob = new Blob([data.html], { type: 'text/html' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'source.html';
    a.click();
  } catch (e) {
    log(`  Ошибка: ${e.message}`, 'err');
  }
};

$('#open-tab').onclick = () => {
  const origin = normalizeDomain($('#domain').value);
  if (origin) window.open(origin, '_blank');
};
