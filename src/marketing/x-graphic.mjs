import sharp from 'sharp';
import {createHash} from 'node:crypto';
import {brandVersion,composeXGraphicSvg} from '../../vendor/emradar-v3-authoritative/clean/x-graphic.js';

export async function renderXGraphic(brief){
  const bytes=await sharp(Buffer.from(composeXGraphicSvg(brief))).png().toBuffer();
  if(bytes.length>5*1024*1024)throw Error('X_GRAPHIC_TOO_LARGE');
  return {visual_base64:bytes.toString('base64'),visual_sha256:createHash('sha256').update(bytes).digest('hex'),
    visual_mime:'image/png',visual_brand_version:brandVersion};
}
