"""Replace the launcher icon of a staged Windows executable."""
import ctypes as c
from ctypes import wintypes as w
from struct import pack, unpack_from


def replace_icon(exe, icon):
    kernel = c.WinDLL('kernel32', use_last_error=True)

    def bind(name, result, *args):
        api = getattr(kernel, name)
        api.restype = result
        api.argtypes = args
        return api

    resource_name = c.c_void_p
    enum_name = c.WINFUNCTYPE(w.BOOL, w.HMODULE, resource_name, resource_name, w.LPARAM)
    enum_lang = c.WINFUNCTYPE(w.BOOL, w.HMODULE, resource_name, resource_name, w.WORD, w.LPARAM)
    load = bind('LoadLibraryExW', w.HMODULE, w.LPCWSTR, w.HANDLE, w.DWORD)
    free = bind('FreeLibrary', w.BOOL, w.HMODULE)
    names = bind('EnumResourceNamesW', w.BOOL, w.HMODULE, resource_name, enum_name, w.LPARAM)
    langs = bind('EnumResourceLanguagesW', w.BOOL, w.HMODULE, resource_name, resource_name, enum_lang, w.LPARAM)
    begin = bind('BeginUpdateResourceW', w.HANDLE, w.LPCWSTR, w.BOOL)
    update = bind('UpdateResourceW', w.BOOL, w.HANDLE, resource_name, resource_name, w.WORD, c.c_void_p, w.DWORD)
    end = bind('EndUpdateResourceW', w.BOOL, w.HANDLE, w.BOOL)

    def checked(value):
        if not value:
            raise c.WinError(c.get_last_error())
        return value

    def ids(module, kind):
        result = []

        @enum_name
        def add(_module, _kind, name, _arg):
            result.append(name if name <= 0xffff else c.wstring_at(name))
            return True

        checked(names(module, kind, add, 0))
        return result

    module = checked(load(str(exe), None, 2))
    languages = []

    @enum_lang
    def add_language(_module, _kind, _name, lang, _arg):
        languages.append(lang)
        return True

    try:
        groups = ids(module, 14)
        if len(groups) != 1 or not isinstance(groups[0], int):
            raise ValueError('Expected one numbered launcher icon group')
        group_id = groups[0]
        old_icons = set(ids(module, 3))
        checked(langs(module, 14, group_id, add_language, 0))
    finally:
        checked(free(module))

    data = icon.read_bytes()
    reserved, kind, count = unpack_from('<HHH', data)
    if reserved or kind != 1 or not count:
        raise ValueError('Invalid launcher ICO')
    group = data[:6]
    icon_id = 0x6000
    images = []
    for i in range(count):
        width, height, colors, marker, planes, depth, size, offset = unpack_from('<BBBBHHII', data, 6 + i * 16)
        if not size or offset < 6 + count * 16 or offset + size > len(data):
            raise ValueError('Invalid launcher ICO entry')
        while icon_id in old_icons:
            icon_id += 1
        group += pack('<BBBBHHIH', width, height, colors, marker, planes, depth, size, icon_id)
        images.append((icon_id, data[offset:offset+size]))
        icon_id += 1

    handle = checked(begin(str(exe), False))
    try:
        for language in languages:
            for name, image in images:
                checked(update(handle, 3, name, language, image, len(image)))
            checked(update(handle, 14, group_id, language, group, len(group)))
    except BaseException:
        end(handle, True)
        raise
    checked(end(handle, False))
