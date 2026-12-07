/* CUDA C++17, external only. No browser CUDA, no CPU fallback on error.
 * nvcc -std=c++17 algorithms.cu -o algorithms
 * CLI matches scalar.c; stdout is raw JSON readback, checked separately.
 */
#include <cuda_runtime.h>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <cerrno>
#include <cinttypes>
constexpr unsigned CAP = 257, W = 8, MAXGROUPS = (CAP+W-1)/W;

__global__ void neighbor(const uint32_t *a, uint32_t *out, unsigned n) {
    __shared__ uint32_t tile[W];
    unsigned lane=threadIdx.x, i=blockIdx.x*W+lane;
    tile[lane] = i<n ? a[i] : 0u;
    __syncthreads();
    if (i<n) out[i] = lane ? tile[lane-1] : 0u;
}
__global__ void reduce(const uint32_t *a, uint32_t *totals, unsigned n) {
    __shared__ uint32_t tile[W];
    unsigned lane=threadIdx.x, i=blockIdx.x*W+lane;
    tile[lane] = i<n ? a[i] : 0u;
    __syncthreads();
    for (unsigned stride=W/2; stride; stride/=2) {
        if (lane<stride) tile[lane] += tile[lane+stride];
        __syncthreads();
    }
    if (!lane) totals[blockIdx.x] = tile[0];
}
// Used at WIDTH=8 for data, WIDTH=64 for the at-most-33 group totals.
// Both arrays are distinct; every lane reaches every synchronization.
template<unsigned WIDTH>
__global__ void scan_local(const uint32_t *a, uint32_t *prefix,
                            uint32_t *totals, unsigned n) {
    __shared__ uint32_t x[WIDTH], y[WIDTH];
    unsigned lane=threadIdx.x, i=blockIdx.x*WIDTH+lane;
    x[lane] = i<n ? a[i] : 0u;
    __syncthreads();
    for (unsigned stride=1; stride<WIDTH; stride*=2) {
        y[lane] = x[lane] + (lane>=stride ? x[lane-stride] : 0u);
        __syncthreads();
        x[lane] = y[lane];
        __syncthreads();
    }
    if (i<n) prefix[i] = lane ? x[lane-1] : 0u;
    if (lane==WIDTH-1) totals[blockIdx.x] = x[lane];
}
__global__ void add_offset(const uint32_t *prefix, const uint32_t *offsets,
                           uint32_t *out, unsigned n) {
    unsigned i=blockIdx.x*W+threadIdx.x;
    if (i<n) out[i] = prefix[i] + offsets[i/W];
}
__global__ void mask_even(const uint32_t *a, uint32_t *mask, unsigned n) {
    unsigned i=blockIdx.x*W+threadIdx.x;
    if (i<n) mask[i] = (a[i]&1u)==0u;
}
__global__ void compact(const uint32_t *mask, const uint32_t *scan,
                        uint32_t *out, unsigned n) {
    unsigned i=blockIdx.x*W+threadIdx.x;
    if (i<n) {
        if (mask[i]) out[1u+scan[i]]=i;
        if (i==n-1) out[0]=scan[i]+mask[i];
    }
}
__global__ void reverse_gather(const uint32_t *a, uint32_t *out, unsigned n) {
    unsigned i=blockIdx.x*W+threadIdx.x;
    if (i<n) out[i] = a[n-1-i];
}
__global__ void reverse_scatter(const uint32_t *a, uint32_t *out, unsigned n) {
    unsigned i=blockIdx.x*W+threadIdx.x;
    if (i<n) out[n-1-i] = a[i];
}
__global__ void transpose(const uint32_t *a, uint32_t *out,
                          unsigned rows, unsigned cols) {
    unsigned x=blockIdx.x*W+threadIdx.x, y=blockIdx.y*W+threadIdx.y;
    if (x<cols && y<rows) out[x*rows+y] = a[y*cols+x];
}
__global__ void tiled_transpose(const uint32_t *a, uint32_t *out,
                                unsigned rows, unsigned cols) {
    __shared__ uint32_t tile[W][W];
    unsigned x=blockIdx.x*W+threadIdx.x, y=blockIdx.y*W+threadIdx.y;
    tile[threadIdx.y][threadIdx.x] = x<cols && y<rows ? a[y*cols+x] : 0u;
    __syncthreads();
    unsigned ox=blockIdx.y*W+threadIdx.x, oy=blockIdx.x*W+threadIdx.y;
    if (ox<rows && oy<cols) out[oy*rows+ox] = tile[threadIdx.x][threadIdx.y];
}

static bool ok(cudaError_t status, const char *label) {
    if (status==cudaSuccess) return true;
    std::fprintf(stderr,"%s: %s\n",label,cudaGetErrorString(status));
    return false;
}
static bool step(const char *name) {
    if (!ok(cudaGetLastError(),name)) return false;
    if (!ok(cudaDeviceSynchronize(), "synchronize")) return false;
    std::fprintf(stderr,"CUDA completed: %s\n",name);
    return true;
}
// Every successful allocation is owned exactly once and released on all paths.
// All cases use distinct scratch buffers; zero input is handled before allocation.
struct Buffers {
    uint32_t *p[8]={};
    bool alloc(unsigned i, unsigned words) {
        return ok(cudaMalloc(reinterpret_cast<void **>(&p[i]),
                             size_t(words)*sizeof(uint32_t)), "cudaMalloc");
    }
    bool cleanup() {
        bool success=true;
        for (auto ptr:p) if (ptr && !ok(cudaFree(ptr),"cudaFree")) success=false;
        return success;
    }
};
static bool scan_passes(Buffers &buf, const uint32_t *input,
                        uint32_t *result,unsigned n) {
    unsigned g=(n+W-1)/W;
    scan_local<W><<<g,W>>>(input,buf.p[2],buf.p[3],n);
    if (!step("scan-local")) return false;
    scan_local<64><<<1,64>>>(buf.p[3],buf.p[4],buf.p[5],g);
    if (!step("scan-group-totals")) return false;
    add_offset<<<g,W>>>(buf.p[2],buf.p[4],result,n);
    return step("add-offset");
}
enum Op {NEIGHBOR,GROUPS,REDUCE,LOCAL,SCAN,COMPACT,GATHER,SCATTER,TRANSPOSE,TILED};
static bool compute(Buffers &buf, Op op, const uint32_t *a,
                    uint32_t *actual,unsigned n,unsigned rows,unsigned cols,
                    unsigned length) {
    unsigned g=(n+W-1)/W;
    if (!buf.alloc(0,n) || !buf.alloc(1,length)) return false;
    uint32_t *in=buf.p[0], *out=buf.p[1];
    if (!ok(cudaMemcpy(in,a,n*sizeof(uint32_t),cudaMemcpyHostToDevice),"upload") ||
        !ok(cudaMemset(out,0xff,length*sizeof(uint32_t)),"initialize output")) return false;
    switch(op) {
    case NEIGHBOR:
        neighbor<<<g,W>>>(in,out,n);
        if (!step("neighbor")) return false;
        break;
    case GROUPS:
        reduce<<<g,W>>>(in,out,n);
        if (!step("group-sums")) return false;
        break;
    case REDUCE: {
        if (!buf.alloc(2,g) || !buf.alloc(3,g)) return false;
        const uint32_t *src=in;
        unsigned remaining=n, pass=0;
        // Always run once, even N=1. 257->33->5->1 at max N.
        do {
            unsigned next=(remaining+W-1)/W;
            uint32_t *dst=next==1 ? out : buf.p[2+pass%2];
            reduce<<<next,W>>>(src,dst,remaining);
            if (!step("reduce-pass")) return false;
            src=dst; remaining=next; ++pass;
        } while (remaining>1);
        break;
    }
    case LOCAL:
        if (!buf.alloc(3,g)) return false;
        scan_local<W><<<g,W>>>(in,out,buf.p[3],n);
        if (!step("local-scan")) return false;
        break;
    case SCAN:
    case COMPACT:
        if (!buf.alloc(2,n) || !buf.alloc(3,g) || !buf.alloc(4,g) ||
            !buf.alloc(5,1)) return false;
        if (op==SCAN) {
            if (!scan_passes(buf,in,out,n)) return false;
        } else {
            if (!buf.alloc(6,n) || !buf.alloc(7,n)) return false;
            mask_even<<<g,W>>>(in,buf.p[6],n);
            if (!step("mask-even") || !scan_passes(buf,buf.p[6],buf.p[7],n)) return false;
            compact<<<g,W>>>(buf.p[6],buf.p[7],out,n);
            if (!step("compact")) return false;
        }
        break;
    case GATHER:
        reverse_gather<<<g,W>>>(in,out,n);
        if (!step("reverse-gather")) return false;
        break;
    case SCATTER:
        reverse_scatter<<<g,W>>>(in,out,n);
        if (!step("reverse-scatter")) return false;
        break;
    case TRANSPOSE:
    case TILED: {
        dim3 grid((cols+W-1)/W,(rows+W-1)/W), block(W,W);
        if (op==TRANSPOSE) transpose<<<grid,block>>>(in,out,rows,cols);
        else tiled_transpose<<<grid,block>>>(in,out,rows,cols);
        if (!step("transpose")) return false;
        break;
    }
    }
    return ok(cudaMemcpy(actual,out,length*sizeof(uint32_t),cudaMemcpyDeviceToHost),"readback");
}
static bool word(const char *s,uint32_t &result) {
    if (*s<'0' || *s>'9') return false;
    char *end; errno=0;
    unsigned long long v=std::strtoull(s,&end,10);
    if (errno || *end || v>UINT32_MAX) return false;
    result=static_cast<uint32_t>(v); return true;
}
int main(int argc,char **argv) {
    const char *names[]={"neighbor","group-sums","reduce","local-scan","scan",
        "compact","gather","scatter","transpose","tiled-transpose"};
    if (argc<2) return 2;
    unsigned index=0;
    while (index<10 && std::strcmp(names[index],argv[1])) ++index;
    if (index==10) return 2;
    Op op=static_cast<Op>(index);
    uint32_t rows=0,cols=0, a[CAP], actual[CAP+1];
    int start=2;
    if (op==TRANSPOSE || op==TILED) {
        if (argc<4 || !word(argv[2],rows) || !word(argv[3],cols)) return 2;
        start=4;
    }
    if (argc-start>int(CAP)) return 2;
    unsigned n=unsigned(argc-start);
    if ((op==TRANSPOSE || op==TILED) && (rows>CAP || cols>CAP || rows*cols!=n)) return 2;
    for (unsigned i=0;i<n;++i) if (!word(argv[start+i],a[i])) return 2;
    unsigned length= op==REDUCE ? 1 : op==COMPACT ? n+1 : op==GROUPS ? (n+W-1)/W : n;
    if (n==0) {
        if (length) actual[0]=0;
        std::fputs("Host-only empty input: no CUDA calls or launches.\n",stderr);
    } else {
        Buffers buf;
        bool success=compute(buf,op,a,actual,n,rows,cols,length);
        bool freed=buf.cleanup();
        if (!success || !freed) return 1;
    }
    std::printf("[");
    for(unsigned i=0;i<length;++i) std::printf("%s%" PRIu32,i?",":"",actual[i]);
    std::puts("]");
    return 0;
}
