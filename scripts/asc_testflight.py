# Sets up TestFlight for the account holder: an internal tester group with every build, the account holder in it,
# and a list of builds and whether TestFlight can show them. It never submits anything for review.
import json, os, sys, time, urllib.error, urllib.parse, urllib.request, jwt
KID, ISS = ''.join(os.environ['ASC_KEY_ID'].split()), ''.join(os.environ['ASC_ISSUER_ID'].split())
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import asc_key; KEY = asc_key.load(KID)
BUNDLE, GROUP = os.environ.get('BUNDLE_ID', 'com.shotgunsitter.app'), 'Shotgun Sitter testers'
def call(method, path, body=None, ok_fail=False, **q):
    tok = jwt.encode({'iss': ISS, 'iat': int(time.time()), 'exp': int(time.time()) + 600, 'aud': 'appstoreconnect-v1'},
                     KEY, algorithm='ES256', headers={'kid': KID, 'typ': 'JWT'})
    url = 'https://api.appstoreconnect.apple.com' + path + ('?' + urllib.parse.urlencode(q) if q else '')
    req = urllib.request.Request(url, method=method, data=json.dumps(body).encode() if body else None,
                                 headers={'Authorization': 'Bearer ' + tok, 'Content-Type': 'application/json'})
    try:
        with urllib.request.urlopen(req) as r:
            t = r.read(); return json.loads(t) if t else {}
    except urllib.error.HTTPError as e:
        msg = e.read().decode()[:800]
        if ok_fail: return {'_error': e.code, '_msg': msg}
        sys.exit(f'Apple said no ({e.code}) on {method} {path}: {msg}')
app = [a for a in call('GET', '/v1/apps', **{'filter[bundleId]': BUNDLE})['data'] if a['attributes']['bundleId'] == BUNDLE]
if not app: sys.exit('No App Store Connect app found for ' + BUNDLE)
app = app[0]['id']
# 1. Builds
print('== Builds')
builds = call('GET', '/v1/builds', **{'filter[app]': app, 'sort': '-uploadedDate', 'limit': '10', 'include': 'buildBetaDetail'})
det = {d['id']: d['attributes'] for d in builds.get('included', []) if d['type'] == 'buildBetaDetails'}
for b in builds['data']:
    a = b['attributes']; d = det.get((b['relationships'].get('buildBetaDetail', {}).get('data') or {}).get('id'), {})
    print(f"Build {a['version']}: processing {a.get('processingState')}, TestFlight {d.get('internalBuildState')}, "
          f"expired {a.get('expired')}, encryption question {'answered' if a.get('usesNonExemptEncryption') is not None else 'NOT answered'}")
if not builds['data']: print('No builds uploaded yet.')
# 1b. Trucker testing (outside testers): app info, what to test, and a group with a public invite link.
# Nothing here asks Apple to review anything; that is a separate step the owner takes.
SITE = 'https://shotgun-sitter.vercel.app'
def soft(method, path, body=None, **q):
    r = call(method, path, body, ok_fail=True, **q)
    if '_error' in r: print(f"  Apple said no ({r['_error']}) on {path}: {r['_msg'][:300]}")
    return r
print('== Trucker testing setup')
info = {'description': 'Shotgun Sitter helps truck drivers find a team partner and helps carriers hire teams. '
                       'Make a profile, set your deal breakers, browse matches and message each other.',
        'feedbackEmail': 'shotgunsitterapp@gmail.com', 'marketingUrl': SITE, 'privacyPolicyUrl': SITE + '/privacy.html'}
loc = soft('GET', f'/v1/apps/{app}/betaAppLocalizations', limit='20')
en = [x for x in loc.get('data', []) if x['attributes'].get('locale') == 'en-US']
if en:
    soft('PATCH', f"/v1/betaAppLocalizations/{en[0]['id']}", {'data': {'type': 'betaAppLocalizations', 'id': en[0]['id'], 'attributes': info}})
elif '_error' not in loc:
    soft('POST', '/v1/betaAppLocalizations', {'data': {'type': 'betaAppLocalizations', 'attributes': dict(info, locale='en-US'),
         'relationships': {'app': {'data': {'type': 'apps', 'id': app}}}}})
print('  App description, feedback email and privacy page set.')
rd = soft('GET', f'/v1/apps/{app}/betaAppReviewDetail')
if rd.get('data'):
    if rd['data']['attributes'].get('contactEmail'): soft('PATCH', f"/v1/betaAppReviewDetails/{rd['data']['id']}", {'data': {'type': 'betaAppReviewDetails', 'id': rd['data']['id'], 'attributes': {
        'notes': 'Sign up is free with any email address. Confirm the email link, then pick Driver or I am hiring to see the matching screens.'}}})
    a = rd['data']['attributes']
    left = [n for n, k in (('contact name', 'contactFirstName'), ('contact phone', 'contactPhone'), ('contact email', 'contactEmail')) if not a.get(k)]
    print('  Notes for Apple: ' + ('set.' if a.get('contactEmail') else 'waiting on contact info.') + (' Still needed in App Store Connect (TestFlight, Test Information): ' + ', '.join(left) + '.' if left else ''))
if builds['data']:
    b0 = builds['data'][0]
    wt = ('Please try: sign up with your email, confirm it, make your profile and deal breakers, browse matches, '
          'send a message, and turn on alerts. Tell us anything confusing or broken using the feedback button or shotgunsitterapp@gmail.com.')
    bl = soft('GET', f"/v1/builds/{b0['id']}/betaBuildLocalizations", limit='20')
    ben = [x for x in bl.get('data', []) if x['attributes'].get('locale') == 'en-US']
    if ben:
        soft('PATCH', f"/v1/betaBuildLocalizations/{ben[0]['id']}", {'data': {'type': 'betaBuildLocalizations', 'id': ben[0]['id'], 'attributes': {'whatsNew': wt}}})
    elif '_error' not in bl:
        soft('POST', '/v1/betaBuildLocalizations', {'data': {'type': 'betaBuildLocalizations', 'attributes': {'locale': 'en-US', 'whatsNew': wt},
             'relationships': {'build': {'data': {'type': 'builds', 'id': b0['id']}}}}})
    print(f"  What to test sent for build {b0['attributes']['version']} (see any Apple message above).")
EXT = 'Truckers'
eg = call('GET', f'/v1/apps/{app}/betaGroups', limit='50')['data']
x = next((g for g in eg if not g['attributes'].get('isInternalGroup') and g['attributes']['name'] == EXT), None)
if not x:
    r = soft('POST', '/v1/betaGroups', {'data': {'type': 'betaGroups', 'attributes': {'name': EXT, 'publicLinkEnabled': True},
             'relationships': {'app': {'data': {'type': 'apps', 'id': app}}}}})
    x = r.get('data')
elif not x['attributes'].get('publicLinkEnabled'):
    x = soft('PATCH', f"/v1/betaGroups/{x['id']}", {'data': {'type': 'betaGroups', 'id': x['id'], 'attributes': {'publicLinkEnabled': True}}}).get('data') or x
if x:
    print(f"  Outside tester group '{EXT}' ready. Public invite link: {x['attributes'].get('publicLink') or 'shows after the first build is added'}")
    print('  The link starts working once Apple approves a build for this group (that step is yours, in App Store Connect).')
# 2. Who to add
email, first, last = os.environ.get('TESTER_EMAIL', '').strip(), 'App', 'Owner'
users = call('GET', '/v1/users', ok_fail=True, limit='50')
if '_error' not in users:
    holder = [u for u in users['data'] if 'ACCOUNT_HOLDER' in (u['attributes'].get('roles') or [])]
    pick = [u for u in users['data'] if email and u['attributes'].get('username', '').lower() == email.lower()] or holder
    if pick:
        u = pick[0]['attributes']; email = email or u.get('username'); first, last = u.get('firstName') or first, u.get('lastName') or last
elif not email:
    sys.exit('This App Store Connect key cannot read your team list. Run again and type your Apple ID email in the box.')
if not email: sys.exit('Could not find the account holder. Run again and type your Apple ID email in the box.')
print('== Tester:', email[:2] + '***' + email[email.find('@'):])
# 3. Group
groups = call('GET', f'/v1/apps/{app}/betaGroups', limit='50')['data']
g = next((x for x in groups if x['attributes'].get('isInternalGroup') and x['attributes']['name'] == GROUP), None) \
    or next((x for x in groups if x['attributes'].get('isInternalGroup')), None)
if g:
    print('Using internal group', g['attributes']['name'])
    if not g['attributes'].get('hasAccessToAllBuilds'):
        call('PATCH', f"/v1/betaGroups/{g['id']}", {'data': {'type': 'betaGroups', 'id': g['id'], 'attributes': {'hasAccessToAllBuilds': True}}})
        print('Turned on access to all builds')
else:
    g = call('POST', '/v1/betaGroups', {'data': {'type': 'betaGroups', 'attributes': {'name': GROUP, 'isInternalGroup': True, 'hasAccessToAllBuilds': True},
             'relationships': {'app': {'data': {'type': 'apps', 'id': app}}}}})['data']
    print('Made internal group', GROUP)
# 4. Tester in group
have = call('GET', f"/v1/betaGroups/{g['id']}/betaTesters", limit='200')['data']
if any((t['attributes'].get('email') or '').lower() == email.lower() for t in have):
    print('You are already in the group.')
else:
    found = call('GET', '/v1/betaTesters', **{'filter[email]': email, 'limit': '5'})['data']
    if found:
        r = call('POST', f"/v1/betaGroups/{g['id']}/relationships/betaTesters", {'data': [{'type': 'betaTesters', 'id': found[0]['id']}]}, ok_fail=True)
        if '_error' in r:
            print('Apple would not add you yet (' + str(r['_error']) + '). This usually clears once Apple finishes processing the first build. Run this again in about 20 minutes.')
            sys.exit(0)
    else:
        call('POST', '/v1/betaTesters', {'data': {'type': 'betaTesters', 'attributes': {'email': email, 'firstName': first, 'lastName': last},
             'relationships': {'betaGroups': {'data': [{'type': 'betaGroups', 'id': g['id']}]}}}})
    print('Added you to the group. Apple emails a TestFlight invite to that address.')
print('Done. Nothing was submitted for review.')
