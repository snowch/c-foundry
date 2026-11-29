#ifndef JOIN_H
#define JOIN_H
#include <stdbool.h>
#include <stddef.h>
enum { PEOPLE_MAX=8,ORDERS_MAX=16,JOIN_MAX=PEOPLE_MAX*ORDERS_MAX };
typedef struct { int id; const char *name; } Person;
typedef struct { int person,total; } Order;
typedef struct { size_t person,order; } Match;
typedef struct { Match rows[JOIN_MAX];size_t count,probes,build_comparisons; } Join;
bool nested(const Person *people,size_t n,const Order *orders,size_t m,Join *out);
bool indexed_join(const Person *people,size_t n,const Order *orders,size_t m,Join *out);
bool same_join(const Join *a,const Join *b);
#endif
