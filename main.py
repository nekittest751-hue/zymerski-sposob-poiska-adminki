from fastapi import FastAPI, Query, HTTPException
from fastapi.responses import HTMLResponse, FileResponse
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
import httpx
import asyncio
from urllib.parse import urljoin, urlparse

app = FastAPI(title="Admin Hunter Pro")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])

# Пути для админок
ADMIN_PATHS = [
    '/admin', '/admin/', '/admin/login', '/admin/login.php',
    '/administrator', '/administrator/', '/wp-admin', '/wp-admin/',
    '/wp-login.php', '/manager/html', '/manager', '/panel',
    '/cpanel', '/login', '/login.php', '/signin', '/auth',
    '/dashboard', '/control', '/backend', '/secure',
    '/phpmyadmin', '/pma', '/mysql', '/db',
    '/api/admin', '/api/v1/admin', '/graphql',
    '/.git/config', '/.env', '/config.php', '/backup.zip',
    '/robots.txt', '/sitemap.xml'
]

# Пути для БД
DB_PATHS = [
    '/phpmyadmin', '/pma', '/mysql', '/db', '/adminer.php',
    '/adminer', '/sql', '/sqlite', '/database', '/backup.sql',
    '/dump.sql', '/db.sql', '/.env', '/config.php', '/wp-config.php'
]

# Пути для API
API_PATHS = [
    '/api', '/api/v1', '/api/v2', '/graphql', '/swagger', '/swagger-ui',
    '/openapi.json', '/api/docs', '/docs', '/api/admin', '/api/users',
    '/api/login', '/api/auth', '/api/v1/users', '/api/v1/auth',
    '/rest', '/rest/api', '/json', '/xml', '/rpc'
]

async def check_url(client: httpx.AsyncClient, base: str, path: str):
    url = base.rstrip('/') + path
    try:
        r = await client.get(url, follow_redirects=False, timeout=10.0)
        return {
            "path": path,
            "url": url,
            "status": r.status_code,
            "headers": dict(r.headers),
            "size": len(r.text)
        }
    except Exception as e:
        return {"path": path, "url": url, "status": 0, "error": str(e)}

async def scan_async(base: str, paths: list):
    headers = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"
    }
    async with httpx.AsyncClient(headers=headers) as client:
        tasks = [check_url(client, base, p) for p in paths]
        return await asyncio.gather(*tasks)

@app.get("/api/scan")
async def api_scan(domain: str = Query(...)):
    if not domain.startswith(('http://', 'https://')):
        domain = 'https://' + domain
    try:
        results = await scan_async(domain, ADMIN_PATHS)
        found = [r for r in results if r["status"] in (200, 401, 403)]
        return {"domain": domain, "found": found, "total": len(results)}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/scan_db")
async def api_scan_db(domain: str = Query(...)):
    if not domain.startswith(('http://', 'https://')):
        domain = 'https://' + domain
    try:
        results = await scan_async(domain, DB_PATHS)
        found = [r for r in results if r["status"] in (200, 401, 403)]
        return {"domain": domain, "found": found, "total": len(results)}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/scan_api")
async def api_scan_api(domain: str = Query(...)):
    if not domain.startswith(('http://', 'https://')):
        domain = 'https://' + domain
    try:
        results = await scan_async(domain, API_PATHS)
        found = [r for r in results if r["status"] in (200, 401, 403)]
        return {"domain": domain, "found": found, "total": len(results)}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/source")
async def api_source(url: str = Query(...)):
    try:
        async with httpx.AsyncClient(follow_redirects=True, timeout=15.0) as client:
            r = await client.get(url)
            return {"url": str(r.url), "status": r.status_code, "html": r.text}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/")
async def index():
    return FileResponse("index.html")

app.mount("/static", StaticFiles(directory="."), name="static")
