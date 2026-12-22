// Turns the built site into the sample: made-up data, no server, a label in the corner, kept out of search.
import { readFileSync, writeFileSync, rmSync, readdirSync } from 'node:fs';
const sample = readFileSync('sample.js', 'utf8');
const shim = `<script>${sample}</script><script>(function(){
var p=location.pathname;if(p==='/'||p==='/program')history.replaceState(null,'','/program#key='+'d'.repeat(43));
var real=window.fetch.bind(window);
window.fetch=function(input,init){var u=new URL(typeof input==='string'?input:input.url||input,location.href);
if(u.pathname!=='/api/classes')return real(input,init);
var b={};try{b=JSON.parse(init.body)}catch(e){}
var r=TWSample.answer(u,b);return Promise.resolve(new Response(JSON.stringify(r[1]),{status:r[0],headers:{'content-type':'application/json'}}))};
if(navigator.serviceWorker)navigator.serviceWorker.register=function(){return new Promise(function(){})};
})();</script>`;
const badge = '<div style="position:fixed;bottom:12px;left:12px;z-index:50;pointer-events:none;background:#1f1d3a;color:#fff;font:600 14px/1.3 system-ui,sans-serif;padding:8px 12px;border-radius:8px">Sample data for a demo. Not a real organisation.</div>';
let html = readFileSync('site/dist/app.html', 'utf8');
html = html.replace(/<head[^>]*>/, (m) => m + shim).replace('</body>', () => badge + '</body>');
if (!html.includes('TWSample.answer') || !html.includes(badge)) throw new Error('not added');
for (const f of readdirSync('site/dist')) if (f.endsWith('.html') || f === 'sw.js' || f === 'sitemap.xml') rmSync('site/dist/' + f);
writeFileSync('site/dist/index.html', html);
writeFileSync('site/dist/robots.txt', 'User-agent: *\nDisallow: /\n');
