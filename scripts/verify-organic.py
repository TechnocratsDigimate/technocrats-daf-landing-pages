"""Read-only HTTP/HTML release checks. User-agent checks do not impersonate verified bot IPs."""
import argparse, concurrent.futures, json, time, urllib.request, urllib.parse, urllib.robotparser
from datetime import datetime, timezone
from html.parser import HTMLParser
from pathlib import Path

ARTICLES = [json.loads(p.read_text(encoding='utf-8')) for p in sorted((Path(__file__).resolve().parent.parent / 'content' / 'ai-visibility-articles').glob('*.json'))]
PUBLISHED = [a for a in ARTICLES if a.get('status') == 'approved' and a.get('datePublished')]
SUPERSEDED = {a['supersedes'] for a in PUBLISHED if a.get('supersedes')}
PAGES = [p for p in ['/', '/ai-visibility', '/ai-visibility-pilot.html', '/ai-visibility-self-assessment.html',
 '/blog/white-label-aeo-geo-services-agencies', '/blog/ai-visibility-audit-mentions-citations',
 '/blog/seo-vs-aeo-vs-geo-agency-pricing'] if p not in SUPERSEDED] + [a['path'] for a in PUBLISHED]
class Page(HTMLParser):
    def __init__(self):
        super().__init__(); self.canonical=[]; self.robots=[]; self.links=[]; self.images=[]; self.schemas=[]; self.h1=0; self.ld=False; self.chunk=''; self.description=''
    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        if tag=='h1': self.h1+=1
        if tag=='link' and a.get('rel')=='canonical': self.canonical.append(a.get('href'))
        if tag=='meta' and a.get('name')=='robots': self.robots.append(a.get('content',''))
        if tag=='meta' and a.get('name')=='description': self.description=a.get('content','')
        if tag=='a' and a.get('href'): self.links.append(a['href'])
        if tag=='img' and a.get('src'): self.images.append(a['src'])
        if tag=='script' and a.get('type')=='application/ld+json': self.ld=True; self.chunk=''
    def handle_data(self,data):
        if self.ld:self.chunk+=data
    def handle_endtag(self,tag):
        if tag=='script' and self.ld:
            self.schemas.append(json.loads(self.chunk));self.ld=False
def get(base,path,agent='TDX-ReadOnly-ReleaseCheck/1.0'):
    start=time.monotonic()
    try:
        with urllib.request.urlopen(urllib.request.Request(base+path,headers={'User-Agent':agent}),timeout=30) as r:
            b=r.read(); return {'path':path,'status':r.status,'url':r.url,'bytes':len(b),'seconds':round(time.monotonic()-start,3),'xRobotsTag':r.headers.get('X-Robots-Tag'), 'body':b.decode('utf-8','replace')}
    except Exception as e:return {'path':path,'error':str(e)}
def main():
    p=argparse.ArgumentParser();p.add_argument('--base',default='https://technocratsdigimate.com');p.add_argument('--output',required=True);a=p.parse_args()
    results=[];targets=set();errors=[]
    with concurrent.futures.ThreadPoolExecutor(max_workers=5) as ex:
        for r in ex.map(lambda path:get(a.base,path),PAGES):
            body=r.pop('body','');html=Page();html.feed(body)
            r.update(canonicals=html.canonical,h1=html.h1,description=html.description,robots=html.robots,schemas=html.schemas)
            if r.get('status')!=200:errors.append(f"{r['path']}: not HTTP 200")
            if r['path']!='/':
                if html.canonical != ['https://technocratsdigimate.com'+r['path']]:errors.append(f"{r['path']}: canonical")
                if html.h1!=1 or not html.description:errors.append(f"{r['path']}: heading/description")
                if 'noindex' in ' '.join(html.robots+[r.get('xRobotsTag') or '']):errors.append(f"{r['path']}: noindex")
            for href in html.links+html.images:
                u=urllib.parse.urlsplit(href)
                if href.startswith('/') and not href.startswith('//'):targets.add(u.path+('?' + u.query if u.query else ''))
            results.append(r)
        linkResults=[]
        for r in ex.map(lambda path:get(a.base,path),sorted(targets)):
            r.pop('body',None);linkResults.append(r)
            if r.get('status')!=200:errors.append(f"link {r['path']}: not HTTP 200")
    robots=get(a.base,'/robots.txt');rp=urllib.robotparser.RobotFileParser();rp.parse(robots.pop('body','').splitlines())
    crawler=[]
    for agent in ['Googlebot','OAI-SearchBot','PerplexityBot']:
        r=get(a.base,'/ai-visibility-pilot.html',agent);r.pop('body',None)
        crawler.append({'userAgent':agent,'robotsAllowsLanding':rp.can_fetch(agent,a.base+'/ai-visibility-pilot.html'),'robotsBlocksAPI':not rp.can_fetch(agent,a.base+'/api/leads'),**r})
    sitemap=get(a.base,'/sitemap.xml');body=sitemap.pop('body','')
    sitemap['containsAllSprintPages']=all('https://technocratsdigimate.com'+x in body for x in PAGES[1:])
    if not sitemap['containsAllSprintPages']:errors.append('sitemap missing sprint pages')
    result={'checkedAt':datetime.now(timezone.utc).isoformat(),'base':a.base,'pages':results,'internalLinksAndImages':linkResults,'robots':robots,'sitemap':sitemap,'crawlerUserAgentProbes':crawler,'limitations':'HTTP diagnostics from this machine, not verified crawler-IP visits, indexing proof or a performance benchmark. External source links are not covered.','errors':errors}
    Path(a.output).write_text(json.dumps(result,indent=2,ensure_ascii=False)+'\n',encoding='utf-8');print(json.dumps({'pages':len(results),'linksAndImages':len(linkResults),'errors':errors}))
    raise SystemExit(bool(errors))
if __name__=='__main__':main()
