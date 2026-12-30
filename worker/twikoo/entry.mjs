// 先載入並跑一次送出留言會用到的套件，算在啟動時間，不佔請求的 CPU 時間
import { compile } from 'html-to-text';
import sanitizer from './sanitize.mjs';
compile()(sanitizer().sanitize('<p>warm <b>up</b></p>'));
export { D1Database, createCloudflareFunc } from './index';
