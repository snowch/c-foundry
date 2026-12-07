/* Host-only injected failures, never linked with CUDA executable. */
#include "gpu-join.h"
#include "gpu-join-device.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#define CHECK(c) do { if (!(c)) { fprintf(stderr,"JOIN FAULT FAIL:%d: %s\n",__LINE__,#c); exit(EXIT_FAILURE); } } while (0)
static unsigned scenario,calls;
DbGpuDeviceStatus db_gpu_cuda_join_masks(const int32_t *left,uint32_t l_count,
                                        const int32_t *right,uint32_t r_count,uint32_t *masks) {
    ++calls;
    CHECK(l_count==2 && r_count==2);
    /* The bridge receives sorted ID order, not the source insertion order. */
    CHECK(left[0]==50 && left[1]==100 && right[0]==100 && right[1]==50);
    masks[0]=2; masks[1]=1;
    switch (scenario) {
        case 0: return DB_GPU_DEVICE_FAILURE; // partial write before failure
        case 1: return DB_GPU_DEVICE_UNAVAILABLE;
        case 2: masks[1]=4; break; // tail bit
        case 3: masks[1]=2; break; // false match
        case 4: return (DbGpuDeviceStatus)99;
    }
    return DB_GPU_DEVICE_OK;
}
int main(void) {
    DbColumnSnapshot l={.count=2,.ids={9,1},.scores={100,50}},
                     r={.count=2,.ids={8,2},.scores={50,100}};
    DbGpuJoinResult out={0};
    unsigned char before[sizeof out]; memcpy(before,&out,sizeof out);
    for (scenario=0;scenario<5;++scenario) {
        CHECK(db_gpu_join(&l,&r,DB_GPU_CUDA,&out)==(scenario==1 ? DB_GPU_UNAVAILABLE : DB_GPU_FAILURE));
        CHECK(!memcmp(before,&out,sizeof out));
    }
    CHECK(calls==5);
    CHECK(db_gpu_join(&l,&r,(DbGpuBackend)8,&out)==DB_GPU_INVALID && calls==5);
    CHECK(!memcmp(before,&out,sizeof out));
    CHECK(db_gpu_join(&l,&r,DB_GPU_CUDA,&out)==DB_GPU_OK && calls==6);
    CHECK(out.dispatched && out.backend==DB_GPU_CUDA && out.count==2);
    CHECK(out.pairs[0].left_id==1 && out.pairs[0].right_id==8 && out.pairs[0].score==50);
    CHECK(out.pairs[1].left_id==9 && out.pairs[1].right_id==2 && out.pairs[1].score==100);
    l.count=0;
    CHECK(db_gpu_join(&l,&r,DB_GPU_CUDA,&out)==DB_GPU_OK && calls==6);
    CHECK(!out.dispatched && out.count==0 && out.left_count==0 && out.right_count==2);
    puts("PASS TinyDB GPU join host-only injected device controls (no CUDA execution)");
    return EXIT_SUCCESS;
}
