const http=require('http'),fs=require('fs'),path=require('path');
const ROOT=__dirname,PORT=process.env.PORT||8080;
const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.json':'application/json','.webp':'image/webp','.jpg':'image/jpeg','.png':'image/png','.glb':'model/gltf-binary','.svg':'image/svg+xml'};
http.createServer((req,res)=>{
  let urlPath=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
  if(urlPath==='/')urlPath='/index.html';
  const file=path.resolve(ROOT,'.'+urlPath);
  if(!file.startsWith(ROOT+path.sep)){res.writeHead(403);return res.end('Forbidden')}
  fs.stat(file,(err,st)=>{
    if(err||!st.isFile()){res.writeHead(404,{'Content-Type':'text/plain'});return res.end('Not found')}
    const ext=path.extname(file).toLowerCase();
    res.writeHead(200,{'Content-Type':types[ext]||'application/octet-stream','Content-Length':st.size,
      'Cache-Control':ext==='.html'?'no-cache':'public, max-age=86400',
      'X-Content-Type-Options':'nosniff','Referrer-Policy':'strict-origin-when-cross-origin'});
    fs.createReadStream(file).pipe(res);
  });
}).listen(PORT,()=>console.log(`Portfolio 3D: http://localhost:${PORT}`));
