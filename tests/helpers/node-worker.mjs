// Execute the actual browser worker in an isolated Node thread for integration
// checks. Only browser transport and file fetching are adapted; no MCU behavior
// or worker commands are replaced.
import {parentPort,workerData} from 'node:worker_threads';
import {readFile} from 'node:fs/promises';
globalThis.self=globalThis;
globalThis.postMessage=message=>parentPort.postMessage(message);
globalThis.fetch=async url=>{
  const path=new URL(String(url));
  if(path.protocol!=='file:')throw Error('Integration tests allow local fixture files only.');
  try{return new Response(await readFile(path),{status:200})}
  catch{return new Response('Missing fixture',{status:404})}
};
await import(workerData.entry);
parentPort.on('message',data=>globalThis.onmessage({data}));
