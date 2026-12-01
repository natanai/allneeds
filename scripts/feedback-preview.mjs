// Isolated static feedback preview. No proxy, writes, or production deployment.
import { createServer } from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { resolve, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { networkInterfaces } from 'node:os';
const root = fileURLToPath(new URL('./site/', import.meta.url));
const port = 4173, lan = process.argv.includes('--lan');
const mime = {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.webmanifest':'application/manifest+json','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.ico':'image/x-icon','.woff':'font/woff','.woff2':'font/woff2','.txt':'text/plain; charset=utf-8'};
if (!existsSync(resolve(root,'index.html'))) throw Error('Extract the entire preview archive before launching.');
const server=createServer((req,res)=>{
  if (!['GET','HEAD'].includes(req.method)) {res.writeHead(405).end();return;}
  let pathname; try {pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);} catch {res.writeHead(400).end();return;}
  const path=resolve(root,'.'+pathname);
  if(path!==resolve(root)&&!path.startsWith(resolve(root)+sep)){res.writeHead(403).end();return;}
  const file=existsSync(path)&&statSync(path).isFile()?path:(!extname(pathname)?resolve(root,'index.html'):null);
  if(!file){res.writeHead(404).end();return;}
  res.writeHead(200,{'Content-Type':mime[extname(file)]??'application/octet-stream','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
  if(req.method==='HEAD')res.end();else createReadStream(file).pipe(res);
});
server.listen(port,lan?'0.0.0.0':'127.0.0.1',()=>{
  console.log('allneeds.app isolated feedback preview: http://localhost:'+port);
  if(lan)for(const list of Object.values(networkInterfaces()))for(const address of list??[])if(address.family==='IPv4'&&!address.internal)console.log('Phone on trusted local Wi-Fi: http://'+address.address+':'+port);
  console.log('Use disposable sample data only. Ctrl+C to stop.');
});
