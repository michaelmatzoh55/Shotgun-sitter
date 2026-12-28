# Fills the App Store listing's text from appstore/listing.md: subtitle, category, promotional text, description,
# keywords, support and privacy addresses. It can also pick the build. It prints everything it wrote.
# It never submits anything for review and never touches age rating, privacy answers, price, contact or passwords.
import json, os, re, sys, time, urllib.error, urllib.parse, urllib.request, jwt
KID, ISS = ''.join(os.environ['ASC_KEY_ID'].split()), ''.join(os.environ['ASC_ISSUER_ID'].split())
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import asc_key; KEY = asc_key.load(KID)
BUNDLE = os.environ.get('BUNDLE_ID', 'com.shotgunsitter.app')
WANT_BUILD = (os.environ.get('BUILD') or 'newest').strip()

def call(method, path, body=None, **q):
    tok = jwt.encode({'iss': ISS, 'iat': int(time.time()), 'exp': int(time.time()) + 600, 'aud': 'appstoreconnect-v1'},
                     KEY, algorithm='ES256', headers={'kid': KID, 'typ': 'JWT'})
    url = 'https://api.appstoreconnect.apple.com' + path + ('?' + urllib.parse.urlencode(q) if q else '')
    req = urllib.request.Request(url, method=method, data=json.dumps(body).encode() if body else None,
                                 headers={'Authorization': 'Bearer ' + tok, 'Content-Type': 'application/json'})
    try:
        with urllib.request.urlopen(req) as r:
            t = r.read(); return json.loads(t) if t else {}
    except urllib.error.HTTPError as e:
        sys.exit(f'Apple said no ({e.code}) on {method} {path}: {e.read().decode()[:800]}')

# ---- read listing.md ----
s = open('appstore/listing.md', encoding='utf-8').read()
def line(label):
    m = re.search(r'\*\*' + re.escape(label) + r'[^*]*:\*\*\s*(.+)', s)
    if not m: sys.exit('listing.md has no line for ' + label)
    return m.group(1).strip()
def section(head):
    if head not in s: sys.exit('listing.md has no section ' + head)
    return s.split(head, 1)[1].split('\n## ', 1)[0].strip()
T = {
    'subtitle': line('Subtitle'),
    'privacyPolicyUrl': line('Privacy policy URL'),
    'supportUrl': line('Support URL'),
    'promotionalText': section('## Promotional text (170 max)'),
    'description': section('## Description'),
    'keywords': section('## Keywords (100 max)'),
}
LIMITS = {'subtitle': 30, 'promotionalText': 170, 'description': 4000, 'keywords': 100}
for k, n in LIMITS.items():
    if len(T[k]) > n: sys.exit(f'{k} is {len(T[k])} characters, Apple allows {n}. Nothing was changed.')
for k in ('privacyPolicyUrl', 'supportUrl'):
    if not T[k].startswith('https://shotgunsitter.com/'): sys.exit(f'{k} is not on shotgunsitter.com: {T[k]}. Nothing was changed.')

# ---- find the app and the version being prepared ----
app = [a for a in call('GET', '/v1/apps', **{'filter[bundleId]': BUNDLE})['data'] if a['attributes']['bundleId'] == BUNDLE]
if not app: sys.exit('No App Store Connect app found for ' + BUNDLE)
app = app[0]['id']
OPEN = ('PREPARE_FOR_SUBMISSION', 'DEVELOPER_REJECTED', 'REJECTED', 'METADATA_REJECTED', 'INVALID_BINARY')
vers = call('GET', f'/v1/apps/{app}/appStoreVersions', **{'filter[platform]': 'IOS', 'limit': '20'})['data']
vers = [v for v in vers if v['attributes'].get('appStoreState') in OPEN or v['attributes'].get('appVersionState') in OPEN]
if not vers: sys.exit('No version is open for editing right now, so nothing was changed.')
ver = vers[0]; print('Version', ver['attributes']['versionString'], ver['attributes'].get('appStoreState'))

# ---- app information: subtitle, privacy address, category ----
infos = call('GET', f'/v1/apps/{app}/appInfos')['data']
info = next((i for i in infos if (i['attributes'].get('appStoreState') or i['attributes'].get('state')) in OPEN + ('PREPARE_FOR_SUBMISSION',)), infos[0] if infos else None)
if not info: sys.exit('No app information record found.')
ilocs = call('GET', f"/v1/appInfos/{info['id']}/appInfoLocalizations")['data']
iloc = next((l for l in ilocs if l['attributes']['locale'].startswith('en')), None)
if not iloc: sys.exit('App information has no English language yet.')
call('PATCH', f"/v1/appInfoLocalizations/{iloc['id']}", {'data': {'type': 'appInfoLocalizations', 'id': iloc['id'],
     'attributes': {'subtitle': T['subtitle'], 'privacyPolicyUrl': T['privacyPolicyUrl']}}})
call('PATCH', f"/v1/appInfos/{info['id']}", {'data': {'type': 'appInfos', 'id': info['id'],
     'relationships': {'primaryCategory': {'data': {'type': 'appCategories', 'id': 'BUSINESS'}}}}})

# ---- version text ----
vlocs = call('GET', f"/v1/appStoreVersions/{ver['id']}/appStoreVersionLocalizations")['data']
vloc = next((l for l in vlocs if l['attributes']['locale'].startswith('en')), None)
if not vloc: sys.exit('This version has no English language yet.')
call('PATCH', f"/v1/appStoreVersionLocalizations/{vloc['id']}", {'data': {'type': 'appStoreVersionLocalizations', 'id': vloc['id'],
     'attributes': {k: T[k] for k in ('description', 'keywords', 'promotionalText', 'supportUrl')}}})

# ---- build ----
builds = call('GET', '/v1/builds', **{'filter[app]': app, 'sort': '-uploadedDate', 'limit': '20'})['data']
ready = [b for b in builds if b['attributes'].get('processingState') == 'VALID' and not b['attributes'].get('expired')]
pick = ready[0] if WANT_BUILD == 'newest' and ready else next((b for b in ready if b['attributes']['version'] == WANT_BUILD), None)
if pick:
    call('PATCH', f"/v1/appStoreVersions/{ver['id']}/relationships/build", {'data': {'type': 'builds', 'id': pick['id']}})
    print('Build picked:', pick['attributes']['version'], '(uploaded', pick['attributes'].get('uploadedDate', '')[:16] + ')')
else:
    print('Build: none picked. No finished build matches', WANT_BUILD, '- choose it later on the version page.')

# ---- read back and print what Apple now holds ----
a = call('GET', f"/v1/appInfoLocalizations/{iloc['id']}")['data']['attributes']
b = call('GET', f"/v1/appStoreVersionLocalizations/{vloc['id']}")['data']['attributes']
c = call('GET', f"/v1/appInfos/{info['id']}/primaryCategory")['data']
print('\n--- Apple now has ---')
print('Subtitle:', a.get('subtitle')); print('Privacy policy URL:', a.get('privacyPolicyUrl'))
print('Primary category:', c['id'] if c else None); print('Support URL:', b.get('supportUrl'))
print('Keywords:', b.get('keywords')); print('Promotional text:', b.get('promotionalText'))
print('Description:\n' + (b.get('description') or ''))
bad = [k for k in ('subtitle', 'privacyPolicyUrl') if a.get(k) != T[k]] + [k for k in ('description', 'keywords', 'promotionalText', 'supportUrl') if b.get(k) != T[k]]
if bad: sys.exit('These did not match listing.md after saving: ' + ', '.join(bad))
print('\nDone. Text matches listing.md. Nothing was submitted for review.')
