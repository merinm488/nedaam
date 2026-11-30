"""Bounded public-site HTTP client. Never relax TLS or bypass robots/access controls."""
import ipaddress
import socket
import time
from urllib.parse import urlsplit, urljoin
from urllib.robotparser import RobotFileParser
import requests

AGENT = 'NedaamBot/0.1 (+https://github.com/merinm488/nedaam)'
MAX_BYTES = 4_000_000

class SourceBlocked(RuntimeError):
    pass

class Client:
    def __init__(self, hosts):
        self.hosts = set(hosts)
        self.session = requests.Session()
        self.session.headers.update({'User-Agent': AGENT})
        self.robots = {}
        self.last_request = {}
        self.delays = {}

    def validate(self, url):
        u = urlsplit(url)
        if u.scheme != 'https' or u.hostname not in self.hosts or u.username or u.password or u.port not in (None,443):
            raise SourceBlocked('URL is outside the approved HTTPS sources')
        addresses = socket.getaddrinfo(u.hostname,443,type=socket.SOCK_STREAM)
        if not addresses or any(not ipaddress.ip_address(a[4][0]).is_global for a in addresses):
            raise SourceBlocked('Non-public destination refused')
        return u

    def _request(self, url, is_robots=False):
        for _ in range(5):
            u = self.validate(url)
            if not is_robots:
                self.check_robots(url)
            pause = self.delays.get(u.hostname,2) - (time.monotonic()-self.last_request.get(u.hostname,0))
            if pause > 0:
                time.sleep(pause)
            response = None
            for attempt in range(3):
                response = self.session.get(url,timeout=(12,35),allow_redirects=False,stream=True)
                self.last_request[u.hostname] = time.monotonic()
                if response.status_code not in (429,500,502,503,504):
                    break
                response.close()
                if attempt < 2:
                    time.sleep(min(30,3 * 2**attempt))
            if response.status_code in (301,302,303,307,308):
                url = urljoin(url,response.headers.get('Location',''))
                response.close()
                continue
            if int(response.headers.get('Content-Length','0') or '0') > MAX_BYTES:
                response.close()
                raise SourceBlocked('Source document exceeds size limit')
            chunks=[]
            size=0
            for chunk in response.iter_content(65536):
                size+=len(chunk)
                if size>MAX_BYTES:
                    response.close()
                    raise SourceBlocked('Source document exceeds size limit')
                chunks.append(chunk)
            data=b''.join(chunks)
            response.close()
            return response.status_code,dict(response.headers),data,url
        raise SourceBlocked('Too many redirects')

    def check_robots(self,url):
        u=self.validate(url)
        if u.hostname not in self.robots:
            code,_,data,_=self._request('https://'+u.hostname+'/robots.txt',is_robots=True)
            if code in (401,403):
                raise SourceBlocked('robots.txt denies automated access')
            if code not in (200,404,410):
                raise SourceBlocked('Cannot establish robots.txt policy')
            robot=RobotFileParser()
            robot.parse(data.decode('utf-8','replace').splitlines() if code==200 else [])
            self.robots[u.hostname]=robot
            self.delays[u.hostname]=max(2,robot.crawl_delay('NedaamBot') or robot.crawl_delay('*') or 2)
        if not self.robots[u.hostname].can_fetch('NedaamBot',url):
            raise SourceBlocked('robots.txt disallows this page')

    def get(self,url):
        status,headers,data,final=self._request(url)
        if status in (401,403,429):
            raise SourceBlocked('Official website refused automated access (HTTP %s)'%status)
        if status!=200:
            raise RuntimeError('Official website returned HTTP %s'%status)
        return data,headers,final

    def render(self,url):
        # Optional for JS-only public pages. Never invoked after an HTTP access refusal.
        from playwright.sync_api import sync_playwright
        self.check_robots(url)
        with sync_playwright() as p:
            browser=p.chromium.launch(headless=True)
            context=browser.new_context(user_agent=AGENT,service_workers='block',accept_downloads=False)
            def route_handler(route):
                request=route.request
                if request.resource_type in ('image','media','font','stylesheet'):
                    return route.abort()
                try:
                    self.check_robots(request.url)
                    route.continue_()
                except Exception:
                    route.abort()
            context.route('**/*',route_handler)
            page=context.new_page()
            response=page.goto(url,wait_until='domcontentloaded',timeout=30000)
            page.wait_for_timeout(1500)
            if not response or response.status!=200:
                raise SourceBlocked('Browser did not receive a successful public page')
            self.validate(page.url)
            data=page.content().encode('utf-8')
            final=page.url
            browser.close()
            if len(data)>MAX_BYTES:
                raise SourceBlocked('Rendered document exceeds size limit')
            return data,{'Content-Type':'text/html'},final
