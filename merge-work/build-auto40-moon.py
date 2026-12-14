from argparse import ArgumentParser
from hashlib import sha256
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZipFile, ZIP_DEFLATED
import re
from shutil import copyfile, copytree
import subprocess
import xml.etree.ElementTree as ET


ROOT = Path(__file__).resolve().parent
WEB = ROOT / 'merged'
NATIVE = ROOT.parent / 'auto40-inspect/android'
SDK = Path('D:/whalenest/android-build')
JDK = SDK / 'jdk-17.0.20.1+1/bin'
TOOLS = SDK / 'bt/android-14'
PLATFORM = SDK / 'pf/android-34/android.jar'
SIGNING = Path('D:/whalenest/dungeon-standalone/build/android-signing')
APP_ID = 'com.whalenest.autoadventure.moon'
VERSION = '1.5.8-auto40-moon.1'
CODE = '55'
OUTPUT = ROOT.parent / 'output' / f'鲸巢地穴-{VERSION}-Android.apk'
ANDROID = '{http://schemas.android.com/apk/res/android}'


ENDPOINTS = ROOT / 'release-endpoints.json'


def load_endpoints():
    """发行版端点：只在本地 release-endpoints.json 存在时注入，源码树里没有任何服务器地址。"""
    if not ENDPOINTS.exists():
        return None
    import json
    data = json.loads(ENDPOINTS.read_text(encoding='utf-8'))
    broker = str(data.get('broker') or '').strip()
    cloud = str(data.get('cloud') or '').strip()
    stun = str(data.get('stun') or '').strip() or 'stun:stun.miwifi.com:3478'
    if not broker and not cloud:
        return None
    return {'broker': broker, 'cloud': cloud, 'stun': stun}


def defaults_script(endpoints):
    import json
    return ('/* 发行版默认端点（打包注入）。玩家在游戏内「联机服务器设置」里填写的地址优先。 */\n'
            'window.WHALE_NET_DEFAULTS = ' + json.dumps(endpoints, ensure_ascii=False) + ';\n').encode('utf-8')


def run(*command, cwd=None):
    subprocess.run([str(part) for part in command], cwd=cwd, check=True)


def get(*command):
    return subprocess.check_output([str(part) for part in command], encoding='utf-8')


def build(work, lobby_update=False, cloud_update=False, maintenance_update=False, party_update=False,
          stock_update=False, gameplay_update=False, room_ui_update=False, moon_balance_update=False,
          six_star_update=False, community_weapons_update=False, solo_talent_fix=False, balance_update=False,
          room_nickname_update=False, party_rebalance=False, art_update=False, character_refinement=False,
          mage_uniform_update=False, spring_balance=False, half_star_update=False):
    app_id, version, version_code = APP_ID, VERSION, CODE
    if lobby_update:
        app_id, version, version_code = 'com.whalenest.dungeon', '1.5.9-auto40-moon.4', '58'
    if cloud_update:
        app_id, version, version_code = 'com.whalenest.dungeon', '2.0.0', '59'
    if maintenance_update:
        app_id, version, version_code = 'com.whalenest.dungeon', '2.0.1', '60'
    if party_update:
        app_id, version, version_code = 'com.whalenest.dungeon', '2.0.2', '61'
    if stock_update:
        app_id, version, version_code = 'com.whalenest.dungeon', '2.0.3', '62'
    if gameplay_update:
        app_id, version, version_code = 'com.whalenest.dungeon', '2.1.0', '63'
    if room_ui_update:
        app_id, version, version_code = 'com.whalenest.dungeon', '2.1.1', '64'
    if moon_balance_update:
        app_id, version, version_code = 'com.whalenest.dungeon', '2.1.2', '65'
    if six_star_update:
        app_id, version, version_code = 'com.whalenest.dungeon', '2.1.3', '66'
    if community_weapons_update:
        app_id, version, version_code = 'com.whalenest.dungeon', '2.1.4', '67'
    if solo_talent_fix:
        app_id, version, version_code = 'com.whalenest.dungeon', '2.1.5', '68'
    if balance_update:
        app_id, version, version_code = 'com.whalenest.dungeon', '2.1.6', '69'
    if room_nickname_update:
        app_id, version, version_code = 'com.whalenest.dungeon', '2.1.7', '70'
    if party_rebalance:
        app_id, version, version_code = 'com.whalenest.dungeon', '2.1.8', '71'
    if art_update:
        app_id, version, version_code = 'com.whalenest.dungeon', '2.1.9', '72'
    if character_refinement:
        app_id, version, version_code = 'com.whalenest.dungeon', '2.1.10', '73'
    if mage_uniform_update:
        app_id, version, version_code = 'com.whalenest.dungeon', '2.1.11', '74'
    if spring_balance:
        app_id, version, version_code = 'com.whalenest.dungeon', '2.1.12', '75'
    if half_star_update:
        app_id, version, version_code = 'com.whalenest.dungeon', '2.1.13', '76'
    official = any((cloud_update, maintenance_update, party_update, stock_update, gameplay_update,
                    room_ui_update, moon_balance_update, six_star_update, community_weapons_update, solo_talent_fix,
                    balance_update, room_nickname_update, party_rebalance, art_update, character_refinement,
                    mage_uniform_update, spring_balance, half_star_update))
    adaptive_icon = official and int(version_code) >= 68
    brand = '暮潮地穴' if official else '鲸巢地穴'
    output = OUTPUT.with_name(f'{brand}-{version}-Android.apk')
    if output.exists() and not official:
        raise FileExistsError(output)
    ET.register_namespace('android', ANDROID[1:-1])
    manifest = ET.parse(NATIVE / 'AndroidManifest.xml')
    node = manifest.getroot()
    node.set('package', app_id)
    node.set(ANDROID + 'versionCode', version_code)
    node.set(ANDROID + 'versionName', version)
    application = node.find('application')
    application.set(ANDROID + 'label', brand if official else '鲸巢地穴·月升联机测试')
    if adaptive_icon:
        application.set(ANDROID + 'icon', '@drawable/whalenest_launcher')
        application.set(ANDROID + 'roundIcon', '@drawable/whalenest_launcher')
    manifest.write(work / 'AndroidManifest.xml', encoding='utf-8', xml_declaration=True)

    java = JDK / 'java.exe'
    classes, dex = work / 'classes', work / 'dex'
    classes.mkdir()
    dex.mkdir()
    sources = []
    for source in sorted((NATIVE / 'src').rglob('*.java')):
        code = source.read_text(encoding='utf-8-sig')
        old = 'setJavaScriptEnabled(true);'
        if source.name == 'MainActivity.java':
            assert code.count(old) == 1
            settings = re.search(r'\b(\w+)\.setJavaScriptEnabled\(true\);', code)[1]
            code = code.replace(old, old + f'\n        {settings}.setMediaPlaybackRequiresUserGesture(false);')
        mark = 'mime==null?"application/octet-stream":mime,"utf-8",getAssets().open(asset)'
        if 'cooptest' in source.parts and mark in code:
            code = code.replace(mark, 'asset.endsWith(".webm")?"video/webm":mime==null?"application/octet-stream":mime,asset.endsWith(".webm")?null:"utf-8",getAssets().open(asset)')
        local = work / source.relative_to(NATIVE)
        local.parent.mkdir(parents=True, exist_ok=True)
        local.write_text(code, encoding='utf-8')
        sources.append(local)
    run(JDK / 'javac.exe', '-encoding', 'UTF-8', '--release', '8', '-classpath', PLATFORM, '-d', classes, *sources)
    run(java, '-cp', TOOLS / 'lib/d8.jar', 'com.android.tools.r8.D8', '--release', '--lib', PLATFORM,
        '--min-api', '23', '--output', dex, *sorted(classes.rglob('*.class')))
    res = NATIVE/'res'
    if room_ui_update or moon_balance_update or six_star_update or community_weapons_update or adaptive_icon:
        res = copytree(res, work/'res')
        copyfile(WEB/'icons/icon-512.png', res/'drawable-nodpi/whalenest.png')
    if adaptive_icon:
        copytree(ROOT/'android-icons', res, dirs_exist_ok=True)
    run(TOOLS/'aapt2.exe', 'compile', '--dir', res, '-o', 'resources.zip', cwd=work)
    run(TOOLS/'aapt2.exe', 'link', '-o', 'base.apk', '-I', PLATFORM, '--manifest', 'AndroidManifest.xml', 'resources.zip', cwd=work)
    assets = {f'assets/{p.relative_to(WEB).as_posix()}': p for p in WEB.rglob('*') if p.is_file()}
    assert not any(p.name == 'moon-ascension-source.js' for p in assets.values())
    endpoints = load_endpoints()
    overrides = {'assets/js/net-config.defaults.js': defaults_script(endpoints)} if endpoints else {}
    with ZipFile(work/'base.apk', 'a', ZIP_DEFLATED) as archive:
        for item in dex.glob('classes*.dex'):
            archive.write(item, item.name)
        for name, item in sorted(assets.items()):
            if name in overrides:
                archive.writestr(name, overrides[name])
            else:
                archive.write(item, name)
    run(TOOLS/'zipalign.exe', '-f', '4', 'base.apk', 'aligned.apk', cwd=work)
    signer = (java, '-jar', TOOLS/'lib/apksigner.jar')
    pending = work/'signed.apk'
    run(*signer, 'sign', '--ks', SIGNING/'dungeon-release.p12', '--ks-key-alias', 'dungeon',
        '--ks-pass', 'file:' + str(SIGNING/'password.secret'), '--out', pending, work/'aligned.apk')
    run(TOOLS/'zipalign.exe', '-c', '4', pending)
    signature = get(*signer, 'verify', '--verbose', '--print-certs', pending)
    assert re.search('Verified using v2 scheme .*: true', signature)
    info = get(TOOLS/'aapt2.exe', 'dump', 'badging', pending)
    assert f"package: name='{app_id}' versionCode='{version_code}' versionName='{version}'" in info
    with ZipFile(pending) as archive:
        assert archive.testzip() is None
        assert all(archive.read(name) == (overrides[name] if name in overrides else p.read_bytes())
                   for name, p in assets.items())
    if lobby_update or official:
        prior_revision = 4 if cloud_update else 3
        prior = OUTPUT.with_name(f'鲸巢地穴-1.5.9-auto40-moon.{prior_revision}-Android.apk')
        if maintenance_update:
            prior = OUTPUT.with_name('暮潮地穴-2.0.0-Android.apk')
        if party_update:
            prior = OUTPUT.with_name('暮潮地穴-2.0.1-Android.apk')
        if stock_update:
            prior = OUTPUT.with_name('暮潮地穴-2.0.2-Android.apk')
        if gameplay_update:
            prior = OUTPUT.with_name('暮潮地穴-2.0.3-Android.apk')
        if room_ui_update:
            prior = OUTPUT.with_name('暮潮地穴-2.1.0-Android.apk')
        if moon_balance_update:
            prior = OUTPUT.with_name('暮潮地穴-2.1.1-Android.apk')
        if six_star_update:
            prior = OUTPUT.with_name('暮潮地穴-2.1.2-Android.apk')
        if community_weapons_update:
            prior = OUTPUT.with_name('暮潮地穴-2.1.3-Android.apk')
        if solo_talent_fix:
            prior = OUTPUT.with_name('暮潮地穴-2.1.4-Android.apk')
        if balance_update:
            prior = OUTPUT.with_name('暮潮地穴-2.1.5-Android.apk')
        if room_nickname_update:
            prior = OUTPUT.with_name('暮潮地穴-2.1.6-Android.apk')
        if party_rebalance:
            prior = OUTPUT.with_name('暮潮地穴-2.1.7-Android.apk')
        if art_update:
            prior = OUTPUT.with_name('暮潮地穴-2.1.8-Android.apk')
        if character_refinement:
            prior = OUTPUT.with_name('暮潮地穴-2.1.9-Android.apk')
        if mage_uniform_update:
            prior = OUTPUT.with_name('暮潮地穴-2.1.10-Android.apk')
        if spring_balance:
            prior = OUTPUT.with_name('暮潮地穴-2.1.11-Android.apk')
        if half_star_update:
            prior = OUTPUT.with_name('暮潮地穴-2.1.12-Android.apk')
        cert = r'Signer #1 certificate SHA-256 digest: ([0-9a-f]+)'
        assert re.search(cert, signature)[1] == re.search(cert, get(*signer, 'verify', '--print-certs', prior))[1]
        changed = {
            'four-player.html', 'index.html', 'js/main.js', 'js/party-main.js',
            'js/party-space.js', 'party-ui.css', 'sw.js',
        }
        added = {'fish-exchange.css', 'js/fish-exchange.js', 'js/fish-market-engine.js', 'js/title-screen.js'}
        if cloud_update:
            changed.update({'js/title-screen.js','js/core.js','js/party-core.js','js/arena-save.js','standalone.js','manifest.webmanifest'})
            changed.remove('party-ui.css')
            added = {'cloud-save.css','js/cloud-save.js'}
        if maintenance_update:
            changed = {'fish-exchange.css','four-player.html','index.html','js/adventure-controls.js',
                       'js/expedition.js','js/fish-exchange.js','js/main.js','js/party-main.js','standalone.js','sw.js'}
            added = {'js/lobby-stations.js'}
        if party_update:
            changed = {'four-player.html','index.html','js/codex-skill-index.js','js/content_bosses.js',
                       'js/dungeon.js','js/expedition.js','js/native-boss-guide.js','js/party-boss-challenge.js',
                       'js/party-engine.js','js/party-main.js','js/party-room.js','js/party-space.js','party-ui.css','sw.js'}
            added = set()
        if stock_update:
            changed = {'fish-exchange.css','four-player.html','index.html','js/content_bosses.js','js/dungeon.js',
                       'js/engine.js','js/fish-exchange.js','js/main.js','js/party-engine.js','sw.js'}
            added = {'FISH-EXCHANGE-LICENSE.txt','js/stock-frame.js','js/stock-view.js','js/wander-room.js'}
        if gameplay_update:
            changed = {'four-player.html','index.html','sw.js','js/dungeon.js','js/engine.js','js/expedition.js',
                       'js/floor-services.js','js/main.js','js/party-engine.js','js/party-main.js','js/party-room.js',
                       'js/party-space.js','js/wander-room.js','js/weapon-crimson-scythe.js','js/yubai-companion.js',
                       'js/yubai-weapon.js'}
            added = {'js/abyss-contracts.js','js/element-reactions.js','js/mage-motion.js','js/wander-event-text.js',
                     'js/wander-event-effects.js'}
        if room_ui_update:
            changed = {'four-player.html','index.html','codex-preview.html','manifest.webmanifest','sw.js',
                       'js/party-space.js','js/weapon-dream-staff.js'}
            changed.update(p.relative_to(WEB).as_posix() for p in (WEB/'icons').iterdir() if p.is_file())
            added = set()
        if moon_balance_update:
            changed = {'four-player.html','index.html','sw.js','js/engine.js','js/party-engine.js','js/moon-ascension.js',
                       'js/expedition.js','js/main.js','js/party-main.js'}
            added = set()
        if six_star_update:
            changed = {'four-player.html','index.html','codex-preview.html','sw.js','js/engine.js','js/party-engine.js',
                       'js/expedition.js'}
            added = set()
        if community_weapons_update:
            changed = {'four-player.html','index.html','codex-preview.html','sw.js','js/engine.js','js/party-engine.js',
                       'js/main.js','js/party-main.js','js/party-space.js','js/weapon-guide.js'}
            added = {'js/weapon-cat-paw.js','js/weapon-lanyu-whalesong.js','js/weapon-lanyu-whalesong-visuals.js'}
        if solo_talent_fix:
            changed = {'four-player.html','index.html','codex-preview.html','sw.js',
                       'js/main.js','js/pixel-world.js','js/moon-ascension.js'}
            added = set()
        if balance_update:
            changed = {'codex-preview.html','four-player.html','index.html','sw.js','js/biome-hazards.js',
                       'js/cloud-save.js','js/content_buffs.js','js/dungeon.js','js/element-reactions.js','js/engine.js',
                       'js/expedition.js','js/main.js','js/party-engine.js','js/party-main.js','js/party-space.js',
                       'js/weapon-spring-parasol.js'}
            added = {'js/combat-status.js','js/element-rooms.js'}
        if room_nickname_update:
            changed = {'codex-preview.html','four-player.html','index.html','sw.js','party-ui.css','js/cloud-save.js','js/main.js','js/party-main.js',
                       'js/party-space.js','js/party-room.js','js/party-engine.js','js/hidden-boss-codex.js','js/dungeon-catalog.js'}
            added = set()
        if party_rebalance:
            changed = {'four-player.html','index.html','sw.js','party-ui.css','js/dungeon.js','js/expedition.js',
                       'js/main.js','js/party-main.js','js/party-space.js','js/party-engine.js','js/title-screen.js',
                       'js/wander-room.js'}
            added = set()
        if art_update:
            changed = {'index.html','four-player.html','codex-preview.html','party-ui.css','sw.js'}
            updated_scripts = (
                'arena-view','atlas-renderer','boss-facing','boss-visual-polish','core','dungeon','engine',
                'floor-services','lanyu-visuals','lobby-stations','mage-motion','main','party-core','party-engine',
                'party-main','party-space','pixel-world','skin-registry','suzu-visuals',
                'terrain-art','title-screen','wunai-visuals',
            )
            changed.update(f'js/{name}.js' for name in updated_scripts)
            changed.update(p.relative_to(WEB).as_posix()
                           for p in (WEB/'assets/characters').glob('*/cast-v2/*.png'))
            added = {'js/pixel-art.js','assets/terrain/masonry.webp'}
        if character_refinement:
            changed = {'index.html','four-player.html','codex-preview.html','sw.js'}
            changed.update(f'js/{name}.js' for name in ('content_heroes','core','party-core',
                           'engine','party-engine','main','party-main','mage-motion','skin-registry'))
            changed.update(p.relative_to(WEB).as_posix() for p in (WEB/'assets/characters').glob('*/cast-v2/*.png'))
            added = {'assets/moon-ascension/mage-atlas.png','assets/moon-ascension/mage-portrait.png'}
        if mage_uniform_update:
            changed = {'index.html','four-player.html','codex-preview.html','sw.js','js/mage-motion.js',
                       'js/main.js','js/party-main.js','js/engine.js','js/party-engine.js',
                       'assets/moon-ascension/mage-atlas.png','assets/moon-ascension/mage-portrait.png'}
            added = set()
        if spring_balance:
            changed = {'index.html','four-player.html','codex-preview.html','sw.js','js/arsenal.js','js/content_weapons.js',
                       'js/engine.js','js/main.js','js/party-engine.js','js/party-main.js','js/party-space.js',
                       'js/weapon-guide.js','js/weapon-spring-parasol.js'}
            added = set()
        if half_star_update:
            changed = {
                'ASSET-NOTES.md',
                'ATTRIBUTION.md',
                'FISH-EXCHANGE-LICENSE.txt',
                'HOST-INTEGRATION.md',
                'JK-ATTRIBUTION.md',
                'JK-LICENSE',
                'about.html',
                'assets/weapons/yubai/ATTRIBUTION.md',
                'assets/weapons/yubai/LICENSE',
                'codex-preview.html',
                'coop-notices/ATTRIBUTION.md',
                'coop-notices/JK-ATTRIBUTION.md',
                'coop-notices/JK-LICENSE',
                'dungeon-catalog.css',
                'four-player.html',
                'index.html',
                'js/auto-policy.js',
                'js/cloud-save.js',
                'js/content_weapons.js',
                'js/core.js',
                'js/dungeon-catalog.js',
                'js/dungeon.js',
                'js/element-reactions.js',
                'js/engine.js',
                'js/floor-services.js',
                'js/main.js',
                'js/meta.js',
                'js/party-core.js',
                'js/party-direct.js',
                'js/party-engine.js',
                'js/party-main.js',
                'js/party-mqtt.js',
                'js/party-room.js',
                'js/party-space.js',
                'js/upgrades.js',
                'js/weapon-guide.js',
                'js/whale-skin.js',
                'js/xc-echo-controller.js',
                'sw.js',
            }
            added = {
                'SELF-HOST.md',
                'js/net-config.defaults.js',
                'js/net-config.js',
                'js/net-setup.js',
                'js/weapon-blazing-wok-ladle.js',
                'js/weapon-discord-dragon-guitar.js',
                'js/weapon-frost-pear-bell.js',
                'js/weapon-gale-chatter-bow.js',
                'js/weapon-hero6-common.js',
                'js/weapon-hero6-lab.js',
                'js/weapon-hero6-visuals.js',
                'js/weapon-hive-workshop-rifle.js',
                'js/weapon-pressure-chainsaw.js',
                'js/weapon-tier-half.js',
                'js/weapon-weld-bulwark.js',
                'js/weapon-zero-hour-pistols.js',
            }
        with ZipFile(prior) as old, ZipFile(pending) as new:
            old_assets = {n for n in old.namelist() if n.startswith('assets/') and not n.endswith('/')}
            assert assets.keys() - old_assets == {f'assets/{n}' for n in added}
            assert old_assets <= assets.keys()
            assert {n.removeprefix('assets/') for n in old_assets if old.read(n) != new.read(n)} == changed
            if maintenance_update or party_update or stock_update or gameplay_update or room_ui_update or moon_balance_update or six_star_update or community_weapons_update or solo_talent_fix or party_rebalance or art_update or character_refinement or mage_uniform_update or spring_balance:
                assert new.read('classes.dex') == old.read('classes.dex')
            else:
                assert new.read('classes.dex') != old.read('classes.dex')
            assert b'copyRoomCode' in new.read('classes.dex')
            if balance_update:
                assert b'welcome-gift' in new.read('classes.dex')
            if cloud_update:
                assert b'cloudResult' in new.read('classes.dex')
    digest = sha256(pending.read_bytes()).hexdigest()
    pending.replace(output)
    output.with_suffix('.apk.sha256').write_text(f'{digest}  {output.name}\n', encoding='utf-8')
    print(f'{output}\n{len(assets)} assets; APK v2 signature verified; {app_id}\nSHA-256 {digest}')


if __name__ == '__main__':
    parser = ArgumentParser()
    updates = parser.add_mutually_exclusive_group()
    updates.add_argument('--lobby-update', action='store_true')
    updates.add_argument('--cloud-update', action='store_true')
    updates.add_argument('--maintenance-update', action='store_true')
    updates.add_argument('--party-update', action='store_true')
    updates.add_argument('--stock-update', action='store_true')
    updates.add_argument('--gameplay-update', action='store_true')
    updates.add_argument('--room-ui-update', action='store_true')
    updates.add_argument('--moon-balance-update', action='store_true')
    updates.add_argument('--six-star-update', action='store_true')
    updates.add_argument('--community-weapons-update', action='store_true')
    updates.add_argument('--solo-talent-fix', action='store_true')
    updates.add_argument('--balance-update', action='store_true')
    updates.add_argument('--room-nickname-update', action='store_true')
    updates.add_argument('--party-rebalance', action='store_true')
    updates.add_argument('--art-update', action='store_true')
    updates.add_argument('--character-refinement', action='store_true')
    updates.add_argument('--mage-uniform-update', action='store_true')
    updates.add_argument('--spring-balance', action='store_true')
    updates.add_argument('--half-star-update', action='store_true')
    args = parser.parse_args()
    OUTPUT.parent.mkdir(exist_ok=True)
    with TemporaryDirectory(prefix='auto40-build-', dir=OUTPUT.parent) as stage:
        build(Path(stage), args.lobby_update, args.cloud_update, args.maintenance_update, args.party_update,
              args.stock_update, args.gameplay_update, args.room_ui_update, args.moon_balance_update,
              args.six_star_update, args.community_weapons_update, args.solo_talent_fix, args.balance_update,
              args.room_nickname_update, args.party_rebalance, args.art_update, args.character_refinement,
              args.mage_uniform_update, args.spring_balance, args.half_star_update)
