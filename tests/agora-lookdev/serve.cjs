const http=require('node:http'),path=require('node:path'),fs=require('node:fs'),{spawn}=require('node:child_process');
const root=__dirname,host='127.0.0.1',port=Number(process.env.AGORA_PORT||4175),open=process.argv.includes('--open');
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.json':'application/json','.jpg':'image/jpeg','.png':'image/png','.webp':'image/webp','.gltf':'model/gltf+json','.glb':'model/gltf-binary','.hdr':'application/octet-stream','.bin':'application/octet-stream'};
const server=http.createServer((req,res)=>{try{
 const url=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);
 res.setHeader('Cache-Control','no-store, max-age=0');
 if(url==='/__agora_version'){res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify({version:'ortho',camera:'orthographic'}));return;}
 let f=path.resolve(root,'.'+url);if(f!==root&&!f.startsWith(root+path.sep)){res.writeHead(403).end();return}
 if(fs.existsSync(f)&&fs.statSync(f).isDirectory())f=path.join(f,'index.html');
 const stream=fs.createReadStream(f);stream.on('error',()=>{if(!res.headersSent)res.writeHead(404);res.end()});stream.once('open',()=>{res.writeHead(200,{'Content-Type':types[path.extname(f)]||'application/octet-stream'});stream.pipe(res)})
}catch{res.writeHead(400).end()}});
let fallback=false;
server.on('error',e=>{if(e.code==='EADDRINUSE'&&open&&!fallback){fallback=true;console.log('Porta occupata. Scelgo una porta libera.');server.listen(0,host);return;}console.error('Avvio non riuscito:',e.message);process.exitCode=1;});
server.on('listening',()=>{const url='http://'+host+':'+server.address().port+'/?version=ortho';console.log('AGORA ORTHO: '+url);if(open&&process.platform==='win32'){const child=spawn('rundll32.exe',['url.dll,FileProtocolHandler',url],{detached:true,stdio:'ignore'});child.on('error',()=>console.log('Apri manualmente '+url));child.unref();}});
server.listen(port,host);
