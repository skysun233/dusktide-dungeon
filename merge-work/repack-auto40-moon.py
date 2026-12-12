from argparse import ArgumentParser
from hashlib import sha256
from difflib import unified_diff
from pathlib import Path
from shutil import copyfileobj
from tempfile import TemporaryDirectory
from zipfile import ZipFile
import re
import subprocess
import xml.etree.ElementTree as ET


ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / 'output'
MOON_ONE = OUTPUT / '鲸巢地穴-1.5.8-auto40-moon.1-Android.apk'
OFFICIAL = ROOT / 'dungeon-four-boss-merge/鲸巢地穴-1.5.8-Android.apk'
MOON_TWO = OUTPUT / '鲸巢地穴-1.5.9-auto40-moon.2-Android.apk'
MOON_THREE = OUTPUT / '鲸巢地穴-1.5.9-auto40-moon.3-Android.apk'
AUTO40_ANDROID = ROOT / 'auto40-inspect/android'
SDK = Path('D:/whalenest/android-build')
TOOLS = SDK / 'bt/android-14'
AAPT = TOOLS / 'aapt2.exe'
ZIPALIGN = TOOLS / 'zipalign.exe'
SIGNER = (SDK / 'jdk-17.0.20.1+1/bin/java.exe', '-jar', TOOLS / 'lib/apksigner.jar')
SIGNING = Path('D:/whalenest/dungeon-standalone/build/android-signing')
ANDROID = '{http://schemas.android.com/apk/res/android}'
APP = 'com.whalenest.dungeon'
VERSION = '1.5.9-auto40-moon.2'
VERSION_CODE = 56
METADATA = {'AndroidManifest.xml', 'resources.arsc'}
BALANCE_ASSETS = {
    'index.html', 'four-player.html', 'sw.js', 'js/engine.js', 'js/party-engine.js',
    'js/main.js', 'js/party-main.js', 'js/party-room.js', 'js/party-space.js', 'js/moon-ascension.js',
}


def run(*args, cwd=None):
    subprocess.run([str(arg) for arg in args], cwd=cwd, check=True)


def get(*args):
    return subprocess.check_output([str(arg) for arg in args], encoding='utf-8')


def signature(path):
    report = get(*SIGNER, 'verify', '--verbose', '--print-certs', path)
    assert 'Verified using v2 scheme (APK Signature Scheme v2): true' in report
    return re.search(r'Signer #1 certificate SHA-256 digest: ([0-9a-f]+)', report)[1]


def identity(path):
    report = get(AAPT, 'dump', 'badging', path)
    app, code, name = re.search(r"^package: name='([^']+)' versionCode='(\d+)' versionName='([^']+)'", report, re.M).groups()
    return app, int(code), name


def files(archive):
    return {entry.filename for entry in archive.infolist() if not entry.is_dir() and not entry.filename.startswith('META-INF/')}


def manifest_tree(path):
    return get(AAPT, 'dump', 'xmltree', path, '--file', 'AndroidManifest.xml')


def build(work, balance_update):
    previous, output = (MOON_TWO, MOON_THREE) if balance_update else (MOON_ONE, MOON_TWO)
    old_app, old_code, old_version = (APP, VERSION_CODE, VERSION) if balance_update else (
        'com.whalenest.autoadventure.moon', 55, '1.5.8-auto40-moon.1')
    version, version_code = ('1.5.9-auto40-moon.3', 57) if balance_update else (VERSION, VERSION_CODE)
    replacements = {f'assets/{name}': Path(__file__).resolve().parent / 'merged' / name
                    for name in BALANCE_ASSETS} if balance_update else {}
    assert not output.exists(), f'Output already exists: {output.name}'
    assert identity(previous) == (old_app, old_code, old_version)
    installed_app, installed_code, _ = identity(OFFICIAL)
    assert installed_app == APP and installed_code < version_code
    expected_signature = signature(OFFICIAL)
    assert signature(previous) == expected_signature

    ET.register_namespace('android', ANDROID[1:-1])
    manifest = ET.parse(AUTO40_ANDROID / 'AndroidManifest.xml')
    package = manifest.getroot()
    package.set('package', APP)
    package.set(ANDROID + 'versionName', version)
    package.set(ANDROID + 'versionCode', str(version_code))
    package.find('application').set(ANDROID + 'label', '鲸巢地穴·月升联机测试')
    manifest.write(work / 'AndroidManifest.xml', encoding='utf-8', xml_declaration=True)
    run(AAPT, 'compile', '--dir', AUTO40_ANDROID / 'res', '-o', 'resources.zip', cwd=work)
    run(AAPT, 'link', '-o', 'base.apk', '-I', SDK / 'pf/android-34/android.jar',
        '--manifest', 'AndroidManifest.xml', 'resources.zip', cwd=work)

    # Keep the shipped DEX, game and native resources from moon.1.
    # AAPT re-links the manifest and package name in the resource table.
    with ZipFile(previous) as source, ZipFile(work / 'base.apk', 'a') as dest:
        original_files = files(source)
        linked = files(dest)
        assert linked == METADATA | {name for name in original_files if name.startswith('res/')}
        assert replacements.keys() <= original_files - linked
        for name in linked - METADATA:
            assert dest.read(name) == source.read(name), name
        for name in sorted(original_files - linked):
            info = source.getinfo(name)
            if name in replacements:
                dest.writestr(info, replacements[name].read_bytes())
                continue
            with source.open(info) as data, dest.open(info, 'w') as outfile:
                copyfileobj(data, outfile)

    run(ZIPALIGN, '-f', '4', 'base.apk', 'aligned.apk', cwd=work)
    pending = work / 'signed.apk'
    run(*SIGNER, 'sign', '--ks', SIGNING / 'dungeon-release.p12', '--ks-key-alias', 'dungeon',
        '--ks-pass', 'file:' + str(SIGNING / 'password.secret'), '--out', pending, work / 'aligned.apk')
    run(ZIPALIGN, '-c', '4', pending)
    assert identity(pending) == (APP, version_code, version)
    assert signature(pending) == expected_signature

    old_manifest = manifest_tree(previous)
    new_manifest = manifest_tree(pending)
    for old, new in ((old_app, APP), (old_version, version),
                     (f'versionCode(0x0101021b)={old_code}', f'versionCode(0x0101021b)={version_code}')):
        old_manifest = old_manifest.replace(old, new)
    assert old_manifest == new_manifest, '\n'.join(unified_diff(old_manifest.splitlines(), new_manifest.splitlines(), fromfile='moon.1', tofile='moon.2'))
    old_resources = get(AAPT, 'dump', 'resources', previous).replace(old_app, APP)
    assert old_resources == get(AAPT, 'dump', 'resources', pending), 'Resource table changed beyond the app ID'
    with ZipFile(previous) as source, ZipFile(pending) as signed:
        assert signed.testzip() is None
        assert files(source) == files(signed)
        payload = files(source) - METADATA - replacements.keys()
        for name in payload:
            assert signed.read(name) == source.read(name), name
        for name, path in replacements.items():
            assert signed.read(name) == path.read_bytes(), name
        protected = signed.read('assets/js/moon-ascension.js')
        assert '月夜晚星升格'.encode() not in protected and '银纱天坠'.encode() not in protected
        assert not any('moon-ascension-source' in name for name in signed.namelist())

    digest = sha256(pending.read_bytes()).hexdigest()
    pending.replace(output)
    output.with_suffix('.apk.sha256').write_text(f'{digest}  {output.name}\n', encoding='utf-8')
    print(f'{output}\nSHA-256 {digest}\nSigner SHA-256 {expected_signature}\nVerified {len(payload)} unchanged APK payload files')


if __name__ == '__main__':
    parser = ArgumentParser()
    parser.add_argument('--balance-update', action='store_true')
    args = parser.parse_args()
    with TemporaryDirectory(prefix='moon-repack-', dir=OUTPUT) as temp:
        build(Path(temp), args.balance_update)
