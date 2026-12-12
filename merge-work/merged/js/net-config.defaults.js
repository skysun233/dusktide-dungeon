'use strict';
/* 发行版默认端点占位。
 *
 * 源码树里这个文件是空的：游戏不内置任何服务器地址，未配置时不会发出任何对外请求。
 * 发行版打包时会被同路径的注入文件覆盖（见 package-dusktide.py / build-auto40-moon.py），
 * 注入内容形如：
 *   window.WHALE_NET_DEFAULTS = { broker: 'wss://…', cloud: 'https://…', stun: 'stun:…' };
 * 玩家在游戏内「联机服务器设置」里填写的地址优先于这里。
 */
