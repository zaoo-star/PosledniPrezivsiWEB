// Plynule opakovatelná animace pro Canvas. Souřadnice proudění se po dvou sekundách uzavírají.
// g++ -O3 -std=c++17 plamen.cpp -o /tmp/plamen
// /tmp/plamen | convert -size 1024x960 -depth 8 rgba:- -quality 92 les-plamen.webp
#include <cstdio>
#include <cmath>
#include <algorithm>
#include <cstdint>
using namespace std;
constexpr int W=128,H=160,N=48;
uint8_t pixels[H*6][W*8][4];
double rnd(int i,int j,int k){
    uint32_t v=uint32_t(i)*1597334677u^uint32_t(j)*3812015801u^uint32_t(k)*2654435761u;
    v^=v>>16;v*=0x7feb352du;v^=v>>15;v*=0x846ca68bu;v^=v>>16;
    return v*2.3283064365386963e-10;
}
double unit(double x){return clamp(x,0.,1.);}
double fade(double x){return x*x*(3-2*x);}
double blend(double a,double b,double t){return a+(b-a)*t;}
double noise(double x,double y,double t,int wrap=12){
    int i=floor(x),j=floor(y),k=floor(t);
    double u=fade(x-i),v=fade(y-j),w=fade(t-k);
    auto slice=[&](int a){
        auto row=[&](int b){return blend(rnd(i,(b%wrap+wrap)%wrap,a%6),rnd(i+1,(b%wrap+wrap)%wrap,a%6),u);};
        return blend(row(j),row(j+1),v);
    };
    return blend(slice(k),slice(k+1),w)-.5;
}
int main(){
    for(int f=0;f<N;f++)for(int j=0;j<H;j++)for(int i=0;i<W;i++){
        double t=double(f)/N,x=(i+.5)/W-.5,y=1-(j+.5)/H;
        double drift=noise(x*3,4*y-t*12,6*t);
        double xx=x+drift*(.18+.45*y)+sin(15*y-12.566370614*t)*.08*y;
        double yy=y+.125*noise(7*x+1,y*6-t*12,t*6);
        double n=0;
        for(int b=1;b<=16;b*=2)n+=noise(9*b*xx+27,b*(5*yy-12*t),6*t,12*b)/pow(b,.93);
        double heat=.94-.99*y-abs(xx)*(1.79+.83*y)+n*.75+drift*.25;
        heat-=max(0.,(.109-y)*12+abs(x)*.39);
        double alpha=unit((heat-.016)*5.35)*fade(unit((1-y)*9))*fade(unit((.5-abs(x))*14));
        double temp=unit(heat*(1.46-.18*y)+n*.24);
        auto p=pixels[f/8*H+j][f%8*W+i];
        p[0]=255*unit(.77+temp*1.72);
        p[1]=255*unit(.07+1.16*temp);
        p[2]=255*unit(.025+pow(temp,3)*.95);
        p[3]=255*alpha;
    }
    fwrite(pixels,sizeof pixels,1,stdout);
}
