// Twikoo 的繁體中文語言檔，直接用套件裡的那一份，升級時不用另外換
import text from '../../../../node_modules/twikoo/dist/locales/zh-TW.js?raw';
export const GET = () => new Response(text.replaceAll('郵箱', '信箱'), { headers: { 'content-type': 'text/javascript' } });
