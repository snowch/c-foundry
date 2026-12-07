#ifndef SAMPLE_H
#define SAMPLE_H
#include <stddef.h>
typedef struct Sample Sample;
int sample_create(size_t n,Sample **out);
int sample_set(Sample *s,size_t i,unsigned char v);
int sample_get(const Sample *s,size_t i,unsigned char *out);
void sample_free(Sample *s);
#endif
