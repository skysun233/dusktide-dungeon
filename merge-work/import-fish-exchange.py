"""Build the local market engine from the supplied standalone exchange APK."""
from argparse import ArgumentParser
from pathlib import Path
import re
from zipfile import ZipFile


MODULES = (
    'issuers', 'ipo-prospectus', 'market-expansion', 'sector-events',
    'market-content', 'engine',
)
IMPORT = re.compile(r"^import \{([^}]+)\} from '\./([\w-]+)\.mjs';\s*$", re.M)
DECLARATION = re.compile(r'^export (const|function) (\w+)', re.M)
REEXPORT = re.compile(r'^export \{([^}]+)\};$', re.M)


def compile_module(name, code):
    exports = [key for _, key in DECLARATION.findall(code)]
    code = DECLARATION.sub(r'\1 \2', code)
    for fields in REEXPORT.findall(code):
        exports.extend(key.strip() for key in fields.split(','))
    code = REEXPORT.sub('', code)
    code = IMPORT.sub(
        lambda m: f"const {{{m[1].replace(' as ', ': ')}}} = modules['{m[2]}'];",
        code,
    )
    assert not re.search(r'^\s*(?:export|import)\b', code, re.M), name
    return f"modules['{name}'] = (() => {{\n{code}\nreturn {{{', '.join(exports)}}};\n}})();\n"


def keep_deposits(code):
    # Match the original season rules while separating externally deposited principal.
    replacements = {
        ')-START):0': ')-START-(u.dungeonDeposits||0)):0',
        'fees:x.fees,value,pnl:value-x.baseline': 'fees:x.fees,value,dungeonDeposits:x.dungeonDeposits,pnl:value-x.baseline',
        "state.users[u.id]={...makeUser(u.id,u.name,u.kind,START+carry),token:u.token,":
            "const principal=u.dungeonDeposits||0;\n    state.users[u.id]={...makeUser(u.id,u.name,u.kind,START+principal+carry),dungeonDeposits:principal,token:u.token,",
        'state.grants+=START+carry;': 'state.grants+=START+principal+carry;',
    }
    for old, new in replacements.items():
        assert code.count(old) == 1, old
        code = code.replace(old, new)
    return code


if __name__ == '__main__':
    parser = ArgumentParser()
    parser.add_argument('apk', type=Path)
    args = parser.parse_args()
    target = Path(__file__).resolve().parent / 'merged/js/fish-market-engine.js'
    output = ["// Fish exchange engine imported from the supplied standalone APK.\n"
              "'use strict';\n(() => {\nconst modules = Object.create(null);\n"
              "let draft;\n"
              "modules['browser-storage'] = {\n"
              "  readFileSync() {\n"
              "    if (draft) return draft;\n"
              "    throw Object.assign(Error('尚无账本'), {code:'ENOENT'});\n"
              "  },\n"
              "  randomBytes(n) {\n"
              "    const bytes = crypto.getRandomValues(new Uint8Array(n));\n"
              "    return {toString: () => Array.from(bytes, n => n.toString(16).padStart(2,'0')).join('')};\n"
              "  },\n"
              "  randomUUID() { return crypto.randomUUID?.() ?? modules['browser-storage'].randomBytes(16).toString(); },\n"
              "};\n"]
    with ZipFile(args.apk) as apk:
        assert apk.testzip() is None
        for name in MODULES:
            code = apk.read(f'assets/game/{name}.mjs').decode()
            if name == 'engine':
                code = keep_deposits(code)
                code = code.replace('const before=structuredClone(state);',
                                    'const before=typeof structuredClone==="function" ? structuredClone(state) : JSON.parse(JSON.stringify(state));')
            output.append(compile_module(name, code))
    output.append("G.createFishMarket = (record, persist) => {\n"
                  "  draft = record;\n"
                  "  try {\n"
                  "    return modules.engine.createMarket({file:'dungeon-market', realm:'dungeon-local',\n"
                  "      commissionBps:3, sellTaxBps:5, positionLimit:Infinity, persist});\n"
                  "  } finally { draft = undefined; }\n"
                  "};\n})();\n")
    target.write_bytes(''.join(output).encode('utf-8'))
