import { Cat, SIAMESE_WAYS, Stage, TABBY_WAYS } from "./cat-actions.ts";
import { drawCat } from "./cat.ts";
import { Pixels, rng } from "./core.ts";

export function dawnCats() {
  const frame=new Pixels(100,40), stage=new Stage();
  const cats=[SIAMESE_WAYS,TABBY_WAYS].map((ways,i)=>new Cat({...ways,weights:{"ear flick":5,"tail flick":3,"watch a bird":.4},rest:[6500,15000],pace:1.5},stage,rng(41+i)));
  return (time:number)=>{
    frame.clear();
    cats.forEach((cat,i)=>drawCat(frame,cat.ways.coat,{...cat.pose(time),turn:0,tilt:-.12,paw:0,mouth:0},i*49,2,true));
    return frame;
  };
}
