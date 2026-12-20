import test from 'node:test';
import assert from 'node:assert/strict';
import {auditPage,captions,pack} from './core.mjs';
import worker from './worker.mjs';
test('static review checks tracks and their supplied captions',()=>{
 const r=auditPage({url:'https://example.com/',html:'<video><track kind="captions" src="en.vtt"></video>',tracks:{'en.vtt':'WEBVTT\n\n00:00.000 --> 00:00.500\nThis caption is too fast.'}});
 assert.deepEqual(r.issues.map(i=>i.code),['controls','track-language','track-label','reading-speed']);
 assert.equal(r.media[0].tracks[0].audit.cues,1);
});
test('caption overlap and invalid timing are reported',()=>{
 const r=captions('WEBVTT\n\n00:00.000 --> 00:02.000\nHello\n\n00:01.000 --> 00:03.000\nWorld\n\nbad --> time\nOops');
 assert.deepEqual(r.issues.map(i=>i.code),['cue-overlap','cue-timing']);
});
test('free export and limits',async()=>{
 const page={url:'https://example.com/',html:'<audio controls></audio>'};
 assert.ok(pack({pages:[page]},1).zipBase64);
 assert.throws(()=>pack({pages:[page,page]},1));
 const r=await worker.fetch(new Request('https://example.com/v1/preview',{method:'POST',body:JSON.stringify({pages:[page]})}));
 assert.equal(r.status,200);assert.ok((await r.json()).zipBase64);
});
test('comparison identifies resolved findings and MCP caption review',async()=>{
 const a={url:'https://example.com/',html:'<video></video>'},b={...a,html:'<video controls><track kind="captions" src="en.vtt" srclang="en" label="English"></video>'};
 const {comparePages}=await import('./core.mjs');assert.equal(comparePages(a,b).resolved.length,2);
 const r=await worker.fetch(new Request('https://example.com/mcp',{method:'POST',body:JSON.stringify({jsonrpc:'2.0',id:1,method:'tools/call',params:{name:'review_captions',arguments:{text:'WEBVTT\n\n00:00.000 --> 00:01.000\nHello'}}})}));
 assert.equal(JSON.parse((await r.json()).result.content[0].text).cues,1);
});
