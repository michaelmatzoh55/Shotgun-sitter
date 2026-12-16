# Loads the iPhone screenshots in appstore/screenshots/ into the App Store listing of the version being prepared.
# It only adds pictures. It never submits anything for review.
import glob, hashlib, json, os, sys, time, urllib.error, urllib.parse, urllib.request, jwt
KID, ISS = ''.join(os.environ['ASC_KEY_ID'].split()), ''.join(os.environ['ASC_ISSUER_ID'].split())
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import asc_key; KEY = asc_key.load(KID)
BUNDLE, TYPE = os.environ.get('BUNDLE_ID', 'com.shotgunsitter.app'), 'APP_IPHONE_67'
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
files = sorted(glob.glob('appstore/screenshots/*.png'))
if not files: sys.exit('No screenshots found in appstore/screenshots/')
app = call('GET', '/v1/apps', **{'filter[bundleId]': BUNDLE})['data']
app = [a for a in app if a['attributes']['bundleId'] == BUNDLE]
if not app: sys.exit('No App Store Connect app found for ' + BUNDLE)
app = app[0]['id']
ok = ['PREPARE_FOR_SUBMISSION', 'DEVELOPER_REJECTED', 'REJECTED', 'METADATA_REJECTED', 'INVALID_BINARY']
vers = call('GET', f'/v1/apps/{app}/appStoreVersions', **{'filter[platform]': 'IOS', 'limit': '20'})['data']
vers = [v for v in vers if v['attributes'].get('appStoreState') in ok or v['attributes'].get('appVersionState') in ('PREPARE_FOR_SUBMISSION', 'DEVELOPER_REJECTED', 'REJECTED', 'METADATA_REJECTED', 'INVALID_BINARY')]
if not vers: sys.exit('No version is open for editing right now, so nothing was changed.')
ver = vers[0]; print('Version', ver['attributes']['versionString'], ver['attributes'].get('appStoreState'))
locs = call('GET', f"/v1/appStoreVersions/{ver['id']}/appStoreVersionLocalizations")['data']
loc = next((l for l in locs if l['attributes']['locale'].startswith('en')), locs[0] if locs else None)
if not loc: sys.exit('This version has no language set up yet.')
print('Language', loc['attributes']['locale'])
sets = call('GET', f"/v1/appStoreVersionLocalizations/{loc['id']}/appScreenshotSets")['data']
s = next((x for x in sets if x['attributes']['screenshotDisplayType'] == TYPE), None)
if s:
    old = call('GET', f"/v1/appScreenshotSets/{s['id']}/appScreenshots")['data']
    for o in old:
        print('Replacing old picture', o['attributes'].get('fileName')); call('DELETE', f"/v1/appScreenshots/{o['id']}")
else:
    s = call('POST', '/v1/appScreenshotSets', {'data': {'type': 'appScreenshotSets', 'attributes': {'screenshotDisplayType': TYPE},
             'relationships': {'appStoreVersionLocalization': {'data': {'type': 'appStoreVersionLocalizations', 'id': loc['id']}}}}})['data']
for f in files:
    data = open(f, 'rb').read(); name = os.path.basename(f)
    shot = call('POST', '/v1/appScreenshots', {'data': {'type': 'appScreenshots', 'attributes': {'fileName': name, 'fileSize': len(data)},
                'relationships': {'appScreenshotSet': {'data': {'type': 'appScreenshotSets', 'id': s['id']}}}}})['data']
    for op in shot['attributes']['uploadOperations']:
        part = data[op['offset']:op['offset'] + op['length']]
        req = urllib.request.Request(op['url'], data=part, method=op['method'],
                                     headers={h['name']: h['value'] for h in op.get('requestHeaders', [])})
        urllib.request.urlopen(req).read()
    call('PATCH', f"/v1/appScreenshots/{shot['id']}", {'data': {'type': 'appScreenshots', 'id': shot['id'],
         'attributes': {'uploaded': True, 'sourceFileChecksum': hashlib.md5(data).hexdigest()}}})
    print('Loaded', name)
time.sleep(20)
left = call('GET', f"/v1/appScreenshotSets/{s['id']}/appScreenshots")['data']
for x in left:
    st = (x['attributes'].get('assetDeliveryState') or {}).get('state')
    print(x['attributes'].get('fileName'), st, (x['attributes'].get('assetDeliveryState') or {}).get('errors') or '')
print(f'Done: {len(left)} pictures in the iPhone listing. Nothing was submitted for review.')
