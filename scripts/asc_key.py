# Reads the App Store Connect key and repairs common paste problems (missing line breaks, literal \n, extra spaces).
import os, re, textwrap
def load(kid):
    raw = open(os.path.expanduser(f'~/.appstoreconnect/private_keys/AuthKey_{kid}.p8')).read()
    raw = raw.replace('\\n', '\n').replace('\r', '')
    body = re.sub(r'-----(BEGIN|END)[A-Z ]*-----', '', raw)
    body = re.sub(r'[^A-Za-z0-9+/=]', '', body)
    if not body or not kid:
        raise SystemExit('No App Store Connect key in this repo yet. Add ASC_KEY, ASC_KEY_ID and ASC_ISSUER_ID in Settings > Secrets and variables > Actions.')
    return '-----BEGIN PRIVATE KEY-----\n' + '\n'.join(textwrap.wrap(body, 64)) + '\n-----END PRIVATE KEY-----\n'
