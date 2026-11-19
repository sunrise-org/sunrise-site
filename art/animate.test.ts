import assert from "node:assert/strict";
import { test } from "node:test";
import { animatePixels } from "./animate.ts";

test("canvas clocks stop scheduling work while paused, offscreen, in a hidden tab or without the GPU", () => {
  const originals = new Map<string, PropertyDescriptor | undefined>();
  const set = (name: string, value: unknown) => { originals.set(name, Object.getOwnPropertyDescriptor(globalThis,name)); Object.defineProperty(globalThis,name,{value,configurable:true}); };
  let slow = false;
  const browser = new EventTarget(), document = Object.assign(new EventTarget(), {hidden:false, documentElement:{classList:{contains:(name:string)=>slow && name==="slow-renderer"}}});
  const frames = new Map<number, FrameRequestCallback>();
  let id = 0, paused = false, paints = 0, seen!: IntersectionObserverCallback;
  set("window",browser); set("document",document);
  set("matchMedia",()=>Object.assign(new EventTarget(),{matches:false}));
  set("requestAnimationFrame",(callback:FrameRequestCallback)=>{frames.set(++id,callback);return id;});
  set("cancelAnimationFrame",(key:number)=>frames.delete(key));
  set("IntersectionObserver",class {constructor(callback:IntersectionObserverCallback){seen=callback;} observe(){} disconnect(){}});
  const visibility = (value:boolean)=>seen([{isIntersecting:value} as IntersectionObserverEntry],{} as IntersectionObserver);
  try {
    const clock = animatePixels({} as HTMLCanvasElement,()=>paints++,()=>paused,12);
    assert.equal(paints,1); assert.equal(frames.size,0);
    visibility(true); assert.equal(frames.size,1);
    const tick=(time:number)=>{const callbacks=[...frames.values()];frames.clear();callbacks.forEach(callback=>callback(time));};
    tick(1000); assert.equal(paints,2);
    tick(1040); assert.equal(paints,2,"background art is capped at 12fps");
    tick(1084); assert.equal(paints,3);
    paused=true; browser.dispatchEvent(new Event("sunrise:motion")); assert.equal(frames.size,0);
    paused=false; browser.dispatchEvent(new Event("sunrise:motion")); assert.equal(frames.size,1);
    document.hidden=true; document.dispatchEvent(new Event("visibilitychange")); assert.equal(frames.size,0);
    document.hidden=false; document.dispatchEvent(new Event("visibilitychange")); assert.equal(frames.size,1);
    slow=true; browser.dispatchEvent(new Event("sunrise:motion")); assert.equal(frames.size,0,"a page drawn without the GPU keeps its still frame");
    slow=false; browser.dispatchEvent(new Event("sunrise:motion")); assert.equal(frames.size,1);
    visibility(false); assert.equal(frames.size,0);
    clock.stop(); assert.equal(frames.size,0);
  } finally {for(const [name,value] of originals) { if(value)Object.defineProperty(globalThis,name,value);else Reflect.deleteProperty(globalThis,name); }}
});
