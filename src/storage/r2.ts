import {S3Client,GetObjectCommand,DeleteObjectCommand,PutObjectCommand,HeadObjectCommand} from '@aws-sdk/client-s3';
import {getSignedUrl} from '@aws-sdk/s3-request-presigner';
import sharp from 'sharp';
import {maxCropSide,type CropRegion} from './crop';

export const maxBytes=12*1024*1024;
export const maxPixels=28_000_000;
export const imageTypes={
  'image/jpeg':{extensions:['jpg','jpeg'],formats:['jpeg']},
  'image/png':{extensions:['png'],formats:['png']},
  'image/webp':{extensions:['webp'],formats:['webp']},
  'image/avif':{extensions:['avif'],formats:['heif','avif']},
} as const;

export type ImageType=keyof typeof imageTypes;
export function allowedImage(filename:string,mime:string,size:number):mime is ImageType {
  const extension=filename.split('.').at(-1)?.toLowerCase() || '';
  const spec=imageTypes[mime as ImageType];
  return Boolean(spec && size>0 && size<=maxBytes && (spec.extensions as readonly string[]).includes(extension));
}

export function storage() {
  const {R2_ACCOUNT_ID,R2_BUCKET_NAME,R2_ACCESS_KEY_ID,R2_SECRET_ACCESS_KEY}=process.env;
  if(!R2_ACCOUNT_ID||!R2_BUCKET_NAME||!R2_ACCESS_KEY_ID||!R2_SECRET_ACCESS_KEY) throw new Error('R2 credentials are required for media');
  const client=new S3Client({region:'auto',endpoint:`https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,credentials:{accessKeyId:R2_ACCESS_KEY_ID,secretAccessKey:R2_SECRET_ACCESS_KEY},requestChecksumCalculation:'WHEN_REQUIRED',responseChecksumValidation:'WHEN_REQUIRED'});
  return {client,bucket:R2_BUCKET_NAME};
}

export const temporaryKey=(key:string)=>'pending/'+key;
export const mediaPrefix=()=>process.env.VERCEL_ENV==='production'?'production':'development';
export async function presign(key:string,type:ImageType,length:number) {
  const {client,bucket}=storage();
  return getSignedUrl(client,new PutObjectCommand({Bucket:bucket,Key:temporaryKey(key),ContentType:type,ContentLength:length}),{expiresIn:300,signableHeaders:new Set(['content-type','content-length'])});
}

export async function validateImage(bytes:Uint8Array,mime:ImageType) {
  const image=sharp(bytes,{limitInputPixels:maxPixels,failOn:'error'});
  const metadata=await image.metadata();
  if (!metadata.format || !(imageTypes[mime].formats as readonly string[]).includes(metadata.format) || !metadata.width || !metadata.height || metadata.width*metadata.height>maxPixels || (metadata.pages ?? 1)>1) throw new Error('Invalid image content');
  const {data,info}=await image.autoOrient().toBuffer({resolveWithObject:true});
  if(data.byteLength>maxBytes) throw new Error('Image exceeds size limit');
  return {data,width:info.width,height:info.height};
}

export async function finalizeObject(key:string,mime:ImageType,length:number) {
  const {client,bucket}=storage();
  const target={Bucket:bucket,Key:temporaryKey(key)};
  const header=await client.send(new HeadObjectCommand(target));
  if(header.ContentLength!==length || header.ContentType!==mime) throw new Error('Invalid object metadata');
  const result=await client.send(new GetObjectCommand({...target,IfMatch:header.ETag}));
  if(!result.Body) throw new Error('Missing object');
  const validated=await validateImage(await result.Body.transformToByteArray(),mime);
  await client.send(new PutObjectCommand({Bucket:bucket,Key:key,ContentType:mime,Body:validated.data}));
  return validated;
}

export async function cropObject(key:string,region:CropRegion) {
  const {client,bucket}=storage();
  const result=await client.send(new GetObjectCommand({Bucket:bucket,Key:key}));
  if (!result.Body || !result.ContentLength || result.ContentLength>maxBytes) throw new Error('Invalid crop source');
  const image=sharp(await result.Body.transformToByteArray(),{limitInputPixels:maxPixels,failOn:'error'});
  const {width,height}=await image.metadata();
  if (!width || !height || region.left+region.width>width || region.top+region.height>height
    || region.width>maxCropSide || region.height>maxCropSide) return null;
  const data=await image.extract(region).webp({quality:90}).toBuffer();
  return data.byteLength<=maxBytes?data:null;
}

export async function storeCroppedObject(key:string,data:Buffer) {
  const {client,bucket}=storage();
  await client.send(new PutObjectCommand({Bucket:bucket,Key:key,ContentType:'image/webp',Body:data}));
}

export async function deleteObject(key:string) {
  const {client,bucket}=storage();
  await client.send(new DeleteObjectCommand({Bucket:bucket,Key:key}));
}
