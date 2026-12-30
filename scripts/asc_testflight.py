# Gets TestFlight ready for outside testers (truckers): makes the "Truckers" group with a public join link,
# fills the beta test information, copies the contact and demo sign-in from the App Store review page
# (inside Apple; nothing secret is printed), and adds the newest finished build to the group.
# It sends the build to Apple's beta review ONLY when SEND_TO_BETA_REVIEW is "yes". It never submits for App Store review.
import json, os, re, sys, time, urllib.error, urllib.parse, urllib.request, jwt
KID, ISS = ''.join(os.environ['ASC_KEY_ID'].split()), ''.join(os.environ['ASC_ISSUER_ID'].split())
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import asc_key; KEY = asc_key.load(KID)
BUNDLE = os.environ.get('BUNDLE_ID', 'com.shotgunsitter.app')
WANT_BUILD = (os.environ.get('BUILD') or 'newest').strip()
SEND = (os.environ.get('SEND_TO_BETA_REVIEW') or 'no').strip().lower().startswith('yes')
GROUP = 'Truckers'

def call(method, path, body=None, ok404=False, ok409=False, **q):
    tok = jwt.encode({'iss': ISS, 'iat': int(time.time()), 'exp': int(time.time()) + 600, 'aud': 'appstoreconnect-v1'},
                     KEY, algorithm='ES256', headers={'kid': KID, 'typ': 'JWT'})
    url = 'https://api.appstoreconnect.apple.com' + path + ('?' + urllib.parse.urlencode(q) if q else '')
    req = urllib.request.Request(url, method=method, data=json.dumps(body).encode() if body else None,
                                 headers={'Authorization': 'Bearer ' + tok, 'Content-Type': 'application/json'})
    try:
        with urllib.request.urlopen(req) as r:
            t = r.read(); return json.loads(t) if t else {}
    except urllib.error.HTTPError as e:
        if ok404 and e.code == 404: return None
        if ok409 and e.code == 409: return {}
        msg = e.read().decode()[:800]
        msg = re.sub(r'("demoAccount(Name|Password)"\s*:\s*)"[^"]*"', r'\1"(hidden)"', msg)
        sys.exit(f'Apple said no ({e.code}) on {method} {path}: {msg}')

s = open('appstore/listing.md', encoding='utf-8').read()
def section(head):
    if head not in s: sys.exit('listing.md has no section ' + head)
    return s.split(head, 1)[1].split('\n## ', 1)[0].strip()
DESC = section('## TestFlight description')
WHAT = section('## TestFlight what to test')
m = re.search(r'\*\*Support and review contact email:\*\*\s*(\S+)', s)
FEEDBACK = m.group(1) if m else ''
m = re.search(r'\*\*Privacy policy URL[^*]*:\*\*\s*(\S+)', s)
PRIVACY = m.group(1) if m else 'https://shotgunsitter.com/privacy.html'
if len(DESC) > 4000 or len(WHAT) > 4000: sys.exit('TestFlight text is too long (4000 max). Nothing was changed.')

app = [a for a in call('GET', '/v1/apps', **{'filter[bundleId]': BUNDLE})['data'] if a['attributes']['bundleId'] == BUNDLE]
if not app: sys.exit('No App Store Connect app found for ' + BUNDLE)
app = app[0]['id']

# ---- beta test information (description, feedback email, privacy address) ----
locs = call('GET', f'/v1/apps/{app}/betaAppLocalizations')['data']
loc = next((l for l in locs if l['attributes']['locale'].startswith('en')), None)
attrs = {'description': DESC, 'feedbackEmail': FEEDBACK, 'privacyPolicyUrl': PRIVACY}
if loc:
    call('PATCH', f"/v1/betaAppLocalizations/{loc['id']}", {'data': {'type': 'betaAppLocalizations', 'id': loc['id'], 'attributes': attrs}})
else:
    call('POST', '/v1/betaAppLocalizations', {'data': {'type': 'betaAppLocalizations', 'attributes': dict(attrs, locale='en-US'),
         'relationships': {'app': {'data': {'type': 'apps', 'id': app}}}}})
print('Beta test information: filled (feedback email', FEEDBACK + ')')

# ---- contact and demo sign-in for the beta reviewer, copied from the App Store review page ----
vers = call('GET', f'/v1/apps/{app}/appStoreVersions', **{'filter[platform]': 'IOS', 'limit': '5'})['data']
src = None
for v in vers:
    r = call('GET', f"/v1/appStoreVersions/{v['id']}/appStoreReviewDetail", ok404=True)
    if r and r.get('data'): src = r['data']['attributes']; break
if not src: sys.exit('The App Store review page has no contact or sign-in yet. Fill it first.')
keep = ('contactFirstName', 'contactLastName', 'contactPhone', 'contactEmail', 'demoAccountName', 'demoAccountPassword', 'demoAccountRequired', 'notes')
copy = {k: src.get(k) for k in keep if src.get(k) not in (None, '')}
copy['demoAccountRequired'] = bool(src.get('demoAccountRequired', True))
det = call('GET', f'/v1/apps/{app}/betaAppReviewDetail')['data']
call('PATCH', f"/v1/betaAppReviewDetails/{det['id']}", {'data': {'type': 'betaAppReviewDetails', 'id': det['id'], 'attributes': copy}})
print('Beta reviewer contact:', 'copied' if copy.get('contactEmail') else 'MISSING',
      '| demo sign-in:', 'copied (not shown)' if copy.get('demoAccountName') and copy.get('demoAccountPassword') else 'MISSING',
      '| notes:', 'copied' if copy.get('notes') else 'none')

# ---- the Truckers group with a public link ----
groups = call('GET', f'/v1/apps/{app}/betaGroups', limit='50')['data']
grp = next((g for g in groups if g['attributes']['name'] == GROUP and not g['attributes'].get('isInternalGroup')), None)
gattrs = {'publicLinkEnabled': True, 'publicLinkLimitEnabled': True, 'publicLinkLimit': 200, 'feedbackEnabled': True}
if not grp:
    grp = call('POST', '/v1/betaGroups', {'data': {'type': 'betaGroups', 'attributes': dict(gattrs, name=GROUP),
               'relationships': {'app': {'data': {'type': 'apps', 'id': app}}}}})['data']
    print('Group made:', GROUP)
else:
    call('PATCH', f"/v1/betaGroups/{grp['id']}", {'data': {'type': 'betaGroups', 'id': grp['id'], 'attributes': gattrs}})
    print('Group already there:', GROUP)

# ---- newest finished build (waits up to 15 minutes for Apple to finish processing) ----
pick = None
for i in range(30):
    builds = call('GET', '/v1/builds', **{'filter[app]': app, 'sort': '-uploadedDate', 'limit': '10'})['data']
    if WANT_BUILD == 'newest':
        newest = builds[0] if builds else None
        if newest and newest['attributes'].get('processingState') == 'PROCESSING':
            print('Build', newest['attributes']['version'], 'is still processing at Apple, waiting...'); time.sleep(30); continue
        ready = [b for b in builds if b['attributes'].get('processingState') == 'VALID' and not b['attributes'].get('expired')]
        pick = ready[0] if ready else None
    else:
        pick = next((b for b in builds if b['attributes']['version'] == WANT_BUILD and b['attributes'].get('processingState') == 'VALID'), None)
    break
if not pick: sys.exit('No finished build yet. Press this button again in a few minutes. Group and test information are saved.')
bid, bnum = pick['id'], pick['attributes']['version']
print('Build:', bnum)

# What to Test for this build
bl = call('GET', f'/v1/builds/{bid}/betaBuildLocalizations')['data']
b0 = next((l for l in bl if l['attributes']['locale'].startswith('en')), None)
if b0:
    call('PATCH', f"/v1/betaBuildLocalizations/{b0['id']}", {'data': {'type': 'betaBuildLocalizations', 'id': b0['id'], 'attributes': {'whatsNew': WHAT}}})
else:
    call('POST', '/v1/betaBuildLocalizations', {'data': {'type': 'betaBuildLocalizations', 'attributes': {'locale': 'en-US', 'whatsNew': WHAT},
         'relationships': {'build': {'data': {'type': 'builds', 'id': bid}}}}})
call('POST', f"/v1/betaGroups/{grp['id']}/relationships/builds", {'data': [{'type': 'builds', 'id': bid}]}, ok409=True)
print('Build', bnum, 'added to', GROUP)

# ---- beta review state, and the optional send ----
bbd = call('GET', f'/v1/builds/{bid}/buildBetaDetail')['data']
if SEND and not bbd['attributes'].get('autoNotifyEnabled'):
    # so the build reaches testers by itself the moment Apple approves it (no Notify Testers press)
    call('PATCH', f"/v1/buildBetaDetails/{bbd['id']}", {'data': {'type': 'buildBetaDetails', 'id': bbd['id'], 'attributes': {'autoNotifyEnabled': True}}})
    print('Testers get it by themselves once Apple approves it: on')
st = call('GET', f'/v1/builds/{bid}/buildBetaDetail')['data']['attributes']
state = st.get('externalBuildState')
print('Beta review state for build', bnum + ':', state)
if SEND:
    if state == 'READY_FOR_BETA_SUBMISSION':
        call('POST', '/v1/betaAppReviewSubmissions', {'data': {'type': 'betaAppReviewSubmissions',
             'relationships': {'build': {'data': {'type': 'builds', 'id': bid}}}}})
        print('SENT build', bnum, "to Apple's beta review. Truckers can join once Apple approves it.")
    elif state == 'BETA_APPROVED':
        call('POST', '/v1/buildBetaNotifications', {'data': {'type': 'buildBetaNotifications',
             'relationships': {'build': {'data': {'type': 'builds', 'id': bid}}}}}, ok409=True)
        print('Build', bnum, 'was already approved: released it to testers now.')
    else:
        print('Not sent: this build is', state, '(already sent, approved, or not ready).')
else:
    print("NOT sent to Apple's beta review (that choice was left on no).")

g = call('GET', f"/v1/betaGroups/{grp['id']}")['data']['attributes']
print('\nPublic join link for truckers:', g.get('publicLink') or '(Apple shows it after the first approval)')
print('It works once Apple approves the build for testing. Nothing was submitted for App Store review.')
