# Small read-only App Store Connect helper for the cloud build (team ID and next build number). Reads the key from ~/.appstoreconnect.
import json, os, sys, time, urllib.request, urllib.parse, jwt
KID, ISS = ''.join(os.environ['ASC_KEY_ID'].split()), ''.join(os.environ['ASC_ISSUER_ID'].split())
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import asc_key; KEY = asc_key.load(KID)
def get(path, **q):
    tok = jwt.encode({'iss': ISS, 'iat': int(time.time()), 'exp': int(time.time()) + 600, 'aud': 'appstoreconnect-v1'},
                     KEY, algorithm='ES256', headers={'kid': KID, 'typ': 'JWT'})
    url = 'https://api.appstoreconnect.apple.com' + path + ('?' + urllib.parse.urlencode(q) if q else '')
    req = urllib.request.Request(url, headers={'Authorization': 'Bearer ' + tok})
    return json.load(urllib.request.urlopen(req))
cmd, bid = sys.argv[1], (sys.argv[2] if len(sys.argv) > 2 else '')
if cmd == 'team':
    d = get('/v1/bundleIds', **{'filter[identifier]': bid})['data']
    d = [x for x in d if x['attributes']['identifier'] == bid]
    print(d[0]['attributes']['seedId'])
elif cmd == 'nextbuild':
    apps = get('/v1/apps', **{'filter[bundleId]': bid})['data']
    if not apps:
        sys.exit('No app with bundle ID ' + bid + ' in App Store Connect yet. Create it there first: Apps, the + button, New App.')
    app = apps[0]['id']
    b = get('/v1/builds', **{'filter[app]': app, 'sort': '-uploadedDate', 'limit': '50'})['data']
    nums = [int(x['attributes']['version']) for x in b if x['attributes']['version'].isdigit()]
    print(max(nums, default=0) + 1)
else:
    sys.exit('unknown command: ' + cmd)
