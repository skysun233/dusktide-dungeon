from hashlib import sha256
from argparse import ArgumentParser
import json
from pathlib import Path
from shutil import copyfile
from tempfile import TemporaryDirectory
from zipfile import ZipFile, ZIP_DEFLATED


ROOT = Path(__file__).resolve().parent
WEB = ROOT / 'merged'
OUTPUT = ROOT.parent / 'output'
SHELL = ROOT.parent / 'dungeon-four-boss-merge/Windows/WhaleNest-Dungeon'
BRAND = '暮潮地穴'
VERSION = '2.1.12'
PREFIX = f'{BRAND}-{VERSION}'


STAGE = OUTPUT
ENDPOINTS = ROOT / 'release-endpoints.json'


def entries(directory):
    return sorted(path for path in directory.rglob('*') if path.is_file())


def load_endpoints():
    """发行版端点：只在本地 release-endpoints.json 存在时注入，源码树里没有任何服务器地址。"""
    if not ENDPOINTS.exists():
        return None
    data = json.loads(ENDPOINTS.read_text(encoding='utf8'))
    broker = str(data.get('broker') or '').strip()
    cloud = str(data.get('cloud') or '').strip()
    stun = str(data.get('stun') or '').strip() or 'stun:stun.miwifi.com:3478'
    if not broker and not cloud:
        return None
    # 网页版默认用 webCloud（同源时填 same-origin，和改前一样走相对路径）；没写就用 cloud。
    web_cloud = str(data.get('webCloud') or '').strip() or cloud
    return {'broker': broker, 'cloud': cloud, 'stun': stun,
            'web': {'broker': broker, 'cloud': web_cloud, 'stun': stun}}


def defaults_script(endpoints):
    return ('/* 发行版默认端点（打包注入）。玩家在游戏内「联机服务器设置」里填写的地址优先。 */\n'
            'window.WHALE_NET_DEFAULTS = ' + json.dumps(endpoints, ensure_ascii=False) + ';\n').encode('utf8')


def add_web(archive, prefix, overrides=None):
    pending = dict(overrides or {})
    for source in entries(WEB):
        relative = source.relative_to(WEB).as_posix()
        name = (prefix / relative).as_posix()
        if relative in pending:
            archive.writestr(name, pending.pop(relative))
        else:
            archive.write(source, name)
    for relative, data in pending.items():
        archive.writestr((prefix / relative).as_posix(), data)


def web_release(archive):
    endpoints = load_endpoints()
    overrides = {'js/net-config.defaults.js': defaults_script(endpoints['web'])} if endpoints else None
    add_web(archive, Path('www'), overrides)
    for name in ('cloud-server.cjs', 'client-network.cjs', 'cn-ip-ranges.json', 'import-cn-ip-ranges.py',
                 'Caddyfile', 'dusktide-cloud.service', 'README.md'):
        archive.write(ROOT / 'cloud' / name, f'server/{name}')


def windows_release(archive):
    # windows_icon 依赖 ctypes/wintypes，只能在 Windows 上导入；网页目标不需要它。
    from windows_icon import replace_icon
    title = Path(BRAND)
    for source in entries(SHELL):
        relative = source.relative_to(SHELL)
        if relative.parts[:2] == ('resources', 'app'):
            continue
        if relative.suffix == '.txt':
            continue
        if relative == Path('WhaleNest Dungeon.exe'):
            with TemporaryDirectory(prefix='dusktide-exe-', dir=STAGE) as folder:
                executable = Path(folder) / relative
                copyfile(source, executable)
                replace_icon(executable, WEB / 'icons/app.ico')
                archive.write(executable, (title / relative).as_posix())
        else:
            archive.write(source, (title / relative).as_posix())
    app = title / 'resources/app'
    add_web(archive, app / 'www')
    endpoints = load_endpoints()
    if endpoints:
        # Windows 壳只放行 net-config.json 里写着的地址；没有这个文件就一个外部地址都不放行。
        shipped = {key: endpoints[key] for key in ('broker', 'cloud', 'stun')}
        archive.writestr((app / 'net-config.json').as_posix(), json.dumps(shipped, ensure_ascii=False, indent=2))
    for name in ('ATTRIBUTION.md', 'LICENSE'):
        archive.write(SHELL / 'resources/app' / name, (app / name).as_posix())
    for name in ('main.cjs', 'preload.cjs'):
        archive.write(ROOT / 'windows' / name, (app / 'electron' / name).as_posix())
    config = {'name':'whalenest-dungeon', 'productName':BRAND, 'version':VERSION,
              'private':True, 'main':'electron/main.cjs'}
    archive.writestr((app / 'package.json').as_posix(), json.dumps(config, ensure_ascii=False))
    archive.writestr((title / '启动说明.txt').as_posix(),
                     '解压完整目录后，双击 WhaleNest Dungeon.exe 启动。\n账号与云存档位于游戏主界面和大厅。\n')


def package(suffix, build, output=OUTPUT):
    global STAGE
    STAGE = output
    output.mkdir(parents=True, exist_ok=True)
    target = output / f'{PREFIX}-{suffix}.zip'
    pending = target.with_suffix('.zip.partial')
    try:
        with ZipFile(pending,'w',ZIP_DEFLATED,compresslevel=5) as archive:
            build(archive)
        with ZipFile(pending) as archive:
            assert archive.testzip() is None
        digest = sha256()
        with pending.open('rb') as handle:
            for block in iter(lambda: handle.read(1024*1024), b''):
                digest.update(block)
        pending.replace(target)
        target.with_suffix('.zip.sha256').write_text(f'{digest.hexdigest()}  {target.name}\n',encoding='utf8')
        print(f'{target} ({target.stat().st_size:,} bytes)')
    finally:
        pending.unlink(missing_ok=True)


if __name__ == '__main__':
    parser = ArgumentParser()
    parser.add_argument('--web-only', action='store_true')
    parser.add_argument('--output-dir', type=Path, default=OUTPUT,
                        help='打包输出目录（验证注入时用临时目录，避免覆盖 output/ 里的既有基线包）')
    args = parser.parse_args()
    package('网页与账号服务', web_release, args.output_dir)
    if not args.web_only:
        package('Windows正式版', windows_release, args.output_dir)
