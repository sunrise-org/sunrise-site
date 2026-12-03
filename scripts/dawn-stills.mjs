import sharp from 'sharp';
import { fileURLToPath } from 'node:url';
import { dawnLayers } from '../art/dawn-landscape.ts';
import { dawnCats } from '../art/dawn-cats.ts';
const save=async(name,px,blur=2.4)=>{
  let image=sharp(px.data,{raw:{width:px.w,height:px.h,channels:4}});
  if(name.includes('grass')) image=image.resize({width:Math.round(px.w*.65)});
  return image.blur(blur).webp({quality:83}).toFile(fileURLToPath(new URL(`../public/art/${name}.webp`,import.meta.url)));
};
for (const [name,w,h] of [['desktop',1152,648],['phone',576,960]]) {
  for(const [layer,px] of Object.entries(dawnLayers(w,h))) await save(`dawn-${layer}-${name}`,px);
}
await save('dawn-cats',dawnCats()(0),.4);
