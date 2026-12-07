#include "version.h"
#ifndef IMPLEMENTED_ABI
#define IMPLEMENTED_ABI SAMPLE_ABI
#endif
unsigned sample_abi_version(void) { return IMPLEMENTED_ABI; }
