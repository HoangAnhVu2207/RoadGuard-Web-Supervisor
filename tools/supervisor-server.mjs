import {preview} from 'vite';
import {readFileSync} from 'node:fs';
import {Agent} from 'node:https';
import {fileURLToPath} from 'node:url';

const docker = process.argv[2] === 'docker';
if (!docker && process.argv[2] !== 'ubuntu') throw Error('Chọn docker hoặc ubuntu');
const port = docker ? 4177 : 4178;
const host = docker ? '127.0.0.1' : 'localhost';
const origin = 'http://' + host + ':' + port;
const target = docker ? 'https://localhost:38443' : 'https://roadguardsystem.tail79aea8.ts.net';
const agent = new Agent(docker ? {
  ca:readFileSync(process.env.RG_SUP_DOCKER_CA || 'E:/RoadGuardTestsTemp/gps-proof-20261204/local-tls.crt'),
  family:4, keepAlive:true
} : {keepAlive:true});
const allowedPost = new Set(['login','logout','renew'].map(name => '/api/v1/auth/web/' + name));
const routeDecision = /^\/api\/v1\/projects\/[a-f0-9-]{36}\/road-geometry-drafts\/[a-f0-9-]{36}\/(confirm|reject)$/i;
const repairDecision=/^\/api\/v1\/projects\/[a-f0-9-]{36}\/repair-packages\/[a-f0-9-]{36}\/items\/[a-f0-9-]{36}\/(approve|final-confirmation)$/i;
const projectCreate = new Set(['/api/v1/projects','/api/v1/projects/handover-upload-intents']);
const handoverUpload = /^\/api\/v1\/uploads\/[a-f0-9-]{36}\/(part-urls|complete)$/i;
const notificationRead = /^\/api\/v1\/notifications\/[a-f0-9-]{36}\/read$/i;
const droneUpdate = /^\/api\/v1\/drones\/[a-f0-9-]{36}$/i;
const exportCreate = /^\/api\/v1\/projects\/[a-f0-9-]{36}\/exports$/i;
// Cookies use a hostname scope. The separate Studio on localhost uses the backend names.
const cookieNames = new Map(['Session', 'Renewal', 'Csrf'].map(suffix =>
  ['__Host-RoadGuardSup' + suffix, '__Host-RoadGuard' + suffix]));
const previewNames = new Map(Array.from(cookieNames, ([local, backend]) => [backend, local]));
function renameCookies(values, names) {
  return values.flatMap(value => {
    const separator = value.indexOf('=');
    const name = names.get(value.slice(0, separator));
    return separator > 0 && name ? [name + value.slice(separator)] : [];
  });
}
const server = await preview({
 root:fileURLToPath(new URL('../',import.meta.url)),
 preview:{host,port,strictPort:true,cors:false,proxy:{'/api/v1/':{target,agent,secure:true,changeOrigin:true,
   configure(proxy){proxy.on('proxyReq',(upstream,req)=>{
     const selected=renameCookies((req.headers.cookie||'').split(';').map(value=>value.trim()),cookieNames);
     upstream.removeHeader('cookie'); upstream.removeHeader('authorization');
     if(selected.length) upstream.setHeader('cookie',selected.join('; '));
   });proxy.on('proxyRes', upstream=>{
     if (!upstream.headers['set-cookie']) return;
     const selected=renameCookies(upstream.headers['set-cookie'],previewNames);
     if (selected.length) upstream.headers['set-cookie']=selected;
     else delete upstream.headers['set-cookie'];
   });}
 }}},
 plugins:[{name:'supervisor-local',configurePreviewServer(server){server.middlewares.use((req,res,next)=>{
   if(req.headers.host!==host+':'+port){res.writeHead(403).end();return;}
   if(req.url.split('?')[0]==='/'){req.url='/live.html';}
   if(req.url.startsWith('/api/')){
     res.setHeader('Cache-Control','no-store');
     const path=req.url.split('?')[0];
     const localPost=docker && (routeDecision.test(path)||repairDecision.test(path)||projectCreate.has(path)
       ||handoverUpload.test(path)||notificationRead.test(path)||path==='/api/v1/drones'||exportCreate.test(path));
     const allowedWrite=req.headers.origin===origin && ((req.method==='POST' && (allowedPost.has(path)||localPost))
       || (docker && req.method==='PATCH' && droneUpdate.test(path)));
     if(req.headers['sec-fetch-site']==='cross-site' || (req.headers.origin && req.headers.origin!==origin) ||
       (req.method!=='GET' && !allowedWrite)){
       res.writeHead(403).end();return;
     }
   }
   next();
 });}}]
});
server.printUrls();
