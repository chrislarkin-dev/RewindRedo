// RewindRedo • offscreen Metal renderer. Sends 1080p RGBA to stdout.
#import <Foundation/Foundation.h>
#import <Metal/Metal.h>
#import <ImageIO/ImageIO.h>
#import <CoreGraphics/CoreGraphics.h>
#include <map>
#include <string>
#include <cmath>
using namespace std;
static const int W=1920,H=1080;
struct Params { float t; int stage; float pos[6]; };
int main(int argc,char** argv){ @autoreleasepool {
  if(argc!=4){fprintf(stderr,"Usage: ./render asset-dir first-frame last-frame-inclusive\n");return 1;}
  if(atoi(argv[2]) < -1 || atoi(argv[3]) >= 720 || atoi(argv[3]) < atoi(argv[2]))return 1;
  string path=argv[1];
  id<MTLDevice> dev=MTLCreateSystemDefaultDevice();
  if(!dev){fprintf(stderr,"No Metal device available\n");return 1;}
  auto queue=[dev newCommandQueue];
  NSError* err=nil;
  NSString* src=[NSString stringWithContentsOfFile:@"geometry.metal" encoding:NSUTF8StringEncoding error:&err];
  auto lib=[dev newLibraryWithSource:src options:nil error:&err];
  if(!lib){NSLog(@"%@",err);return 2;}
  auto pipe=[&](NSString* vs, NSString* fs,bool depth){
    auto d=[MTLRenderPipelineDescriptor new];
    d.vertexFunction=[lib newFunctionWithName:vs]; d.fragmentFunction=[lib newFunctionWithName:fs];
    d.colorAttachments[0].pixelFormat=depth?MTLPixelFormatRGBA16Float:MTLPixelFormatRGBA8Unorm;
    if(depth){d.depthAttachmentPixelFormat=MTLPixelFormatDepth32Float; d.rasterSampleCount=4;}
    NSError* error=nil; auto result=[dev newRenderPipelineStateWithDescriptor:d error:&error];
    if(!result){NSLog(@"%@",error);exit(2);}return result;
  };
  auto knot=pipe(@"geometry",@"surface",true), base=pipe(@"screen",@"studio",true), fx=pipe(@"screen",@"compose",false);
  auto tex=[&](MTLPixelFormat f, bool ms){
    auto d=[MTLTextureDescriptor texture2DDescriptorWithPixelFormat:f width:W height:H mipmapped:NO];
    d.usage=MTLTextureUsageRenderTarget | MTLTextureUsageShaderRead;
    if(ms){d.storageMode=MTLStorageModePrivate;d.sampleCount=4;d.textureType=MTLTextureType2DMultisample;}
    return [dev newTextureWithDescriptor:d];
  };
  auto ms=tex(MTLPixelFormatRGBA16Float,true),color=tex(MTLPixelFormatRGBA16Float,false),depth=tex(MTLPixelFormatDepth32Float,true),finish=tex(MTLPixelFormatRGBA8Unorm,false);
  auto dd=[MTLDepthStencilDescriptor new];dd.depthWriteEnabled=true;dd.depthCompareFunction=MTLCompareFunctionLessEqual;
  auto z=[dev newDepthStencilStateWithDescriptor:dd];
  map<int,id<MTLTexture>> cache;
  auto asset=[&](int n) {
    if(cache.count(n))return cache.at(n);
    auto name=[NSString stringWithFormat:@"%s/%d.png",path.c_str(),n];
    auto url=[NSURL fileURLWithPath:name];
    auto file=CGImageSourceCreateWithURL((__bridge CFURLRef)url,nullptr);
    if(!file){NSLog(@"missing %@",name);exit(3);}
    CGImageRef img=CGImageSourceCreateImageAtIndex(file,0,nullptr);
    int w=CGImageGetWidth(img),h=CGImageGetHeight(img);
    void* bytes=calloc(w*h,4);
    auto rgb=CGColorSpaceCreateWithName(kCGColorSpaceSRGB);
    auto ctx=CGBitmapContextCreate(bytes,w,h,8,w*4,rgb,kCGImageAlphaPremultipliedLast | kCGBitmapByteOrder32Big);
    CGContextDrawImage(ctx,CGRectMake(0,0,w,h),img);
    auto d=[MTLTextureDescriptor texture2DDescriptorWithPixelFormat:MTLPixelFormatRGBA8Unorm width:w height:h mipmapped:NO];
    auto a=[dev newTextureWithDescriptor:d];
    [a replaceRegion:MTLRegionMake2D(0,0,w,h) mipmapLevel:0 withBytes:bytes bytesPerRow:w*4];
    cache[n]=a;
    CFRelease(file);CGImageRelease(img);CGContextRelease(ctx);CGColorSpaceRelease(rgb);free(bytes);
    return a;
  };
  float marks[720][6]={}; FILE *f=fopen((path+"/camera").c_str(),"r");
  if(f){ for(auto &a:marks)for(auto &b:a) if(fscanf(f,"%f",&b)!=1) return 4; fclose(f); }
  auto buf=(unsigned char*)malloc(W*H*4);
  int samples = getenv("SHUTTER") ? 2 : 1;
  for(int i=atoi(argv[2]);i<=atoi(argv[3]);i++)
   for(int sample=0;sample<samples;sample++) @autoreleasepool {
    float t=i/24.f;
    Params p={t+sample/48.f,i};if(i>=0)memcpy(p.pos,marks[i],24);
    auto cmd=[queue commandBuffer];
    auto pass=[MTLRenderPassDescriptor renderPassDescriptor];
    auto c=pass.colorAttachments[0];c.texture=ms;c.resolveTexture=color;c.loadAction=MTLLoadActionDontCare;c.storeAction=MTLStoreActionMultisampleResolve;
    pass.depthAttachment.texture=depth;pass.depthAttachment.loadAction=MTLLoadActionClear;pass.depthAttachment.storeAction=MTLStoreActionDontCare;
    auto geom=[cmd renderCommandEncoderWithDescriptor:pass];
    [geom setDepthStencilState:z];[geom setVertexBytes:&p length:sizeof(p) atIndex:0];[geom setFragmentBytes:&p length:sizeof(p) atIndex:0];
    [geom setRenderPipelineState:base];[geom drawPrimitives:MTLPrimitiveTypeTriangle vertexStart:0 vertexCount:3];
    [geom setRenderPipelineState:knot];[geom drawPrimitives:MTLPrimitiveTypeTriangle vertexStart:0 vertexCount:3*4 instanceCount:120*12*2+560];
    [geom endEncoding];
    auto post=[MTLRenderPassDescriptor renderPassDescriptor];
    auto out=post.colorAttachments[0];out.texture=finish;out.loadAction=MTLLoadActionDontCare;out.storeAction=MTLStoreActionStore;
    auto render=[cmd renderCommandEncoderWithDescriptor:post];
    [render setRenderPipelineState:fx];[render setFragmentBytes:&p length:sizeof(p) atIndex:0];
    [render setFragmentTexture:color atIndex:0];
    int tit=t<4?0:t<6.56?1:t<11?2:t<15?3:t<19.5?4:t<24?5:6;
    [render setFragmentTexture:asset(tit) atIndex:1];[render setFragmentTexture:asset((int)p.pos[0]) atIndex:2];
    [render setFragmentTexture:asset(7) atIndex:3];
    [render drawPrimitives:MTLPrimitiveTypeTriangle vertexStart:0 vertexCount:3];[render endEncoding];
    [cmd commit];[cmd waitUntilCompleted];if(cmd.error){NSLog(@"%@",cmd.error);return 5;}
    [finish getBytes:buf bytesPerRow:W*4 fromRegion:MTLRegionMake2D(0,0,W,H) mipmapLevel:0];
    if(fwrite(buf,W*H*4,1,stdout)!=1)return 6;
  }
  free(buf);return 0;
}}
