"""Fetch a pre-tested, privately signed APK without sending signing keys to CI."""
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import urllib.request

manifest = json.loads(Path('releases/current.json').read_text())
tag, filename, digest = (manifest[key] for key in ('tag', 'filename', 'sha256'))
assert re.fullmatch(r'v\d+\.\d+\.\d+-local-preview', tag)
assert filename == 'Whiteboard-TV-' + tag[1:] + '.apk'
assert re.fullmatch(r'[a-f0-9]{64}', digest)
assert re.fullmatch(r'[a-f0-9]{64}', manifest['signer_sha256'])
assert manifest['url'].startswith('https://')
out = Path('release-artifacts')
out.mkdir(exist_ok=True)
apk = out / filename
sha = hashlib.sha256()
with urllib.request.urlopen(manifest['url'], timeout=60) as response, apk.open('wb') as dest:
    total = 0
    while chunk := response.read(1024 * 1024):
        total += len(chunk)
        assert total <= 100 * 1024 * 1024, 'Unexpected APK size'
        sha.update(chunk)
        dest.write(chunk)
assert sha.hexdigest() == digest, 'APK checksum differs from the tested artifact'
sdk = Path(os.environ['ANDROID_HOME']) / 'build-tools' / '35.0.0'
certificate = subprocess.check_output([str(sdk / 'apksigner'), 'verify', '--print-certs', str(apk)], text=True)
assert 'Signer #1 certificate SHA-256 digest: ' + manifest['signer_sha256'] in certificate, 'Unexpected signing certificate'
badging = subprocess.check_output([str(sdk / 'aapt'), 'dump', 'badging', str(apk)], text=True)
assert "package: name='com.whiteboardtv.app'" in badging
assert "versionName='" + tag[1:] + "'" in badging
assert "versionCode='" + str(manifest['version_code']) + "'" in badging
(out / 'SHA256SUMS.txt').write_text(digest + '  ' + filename + '\n')
print('Verified APK bytes, package, version and upgrade-compatible signing certificate')
