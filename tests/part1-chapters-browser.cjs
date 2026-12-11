const assert = require('node:assert/strict');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { start } = require('./server.cjs');

const reportRowLayout = ['    return 0;', '    printf("size=%zu offset=%zu alignment=%zu\\n", sizeof(Row), offsetof(Row, count), _Alignof(int));\n    return 0;'];
const originalRow = 'typedef struct { char flag; int count; } Row;';
const reportPosition = ['  return 0;', '  if (position < n) printf("at=%d\\n", a[position]); else puts("at=end");\n  return 0;'];
const insertionFixture = String.raw`static int insert(Row *rows, size_t *count, size_t capacity, Row row) {
  size_t position = find_id(rows, *count, row.id);
  if (position < *count && rows[position].id == row.id) return 0;
  if (*count == capacity) return 0;
  for (size_t i = *count; i > position; --i) rows[i] = rows[i - 1];
  rows[position] = row;
  ++*count;
  return 1;
}

static void print_ids(const Row *rows, size_t count) {
  for (size_t i = 0; i < count; ++i) printf("%s%d", i ? " " : "", rows[i].id);
  puts("");
}

int main(void) {
  Row rows[4] = {{2, "Ada"}, {5, "Grace"}, {9, "Linus"}};
  size_t count = 3;
  printf("duplicate=%d\n", insert(rows, &count, 4, (Row){5, "Duplicate"}));
  print_ids(rows, count);
  printf("inserted=%d\n", insert(rows, &count, 4, (Row){7, "Sam"}));
  print_ids(rows, count);
  printf("full=%d\n", insert(rows, &count, 4, (Row){10, "Extra"}));
  print_ids(rows, count);
  return 0;
}
`;


const recursionFixture = String.raw`static unsigned recursive_peak(const Node *node, unsigned depth) {
  if (!node) return 0;
  unsigned peak = depth + 1;
  for (size_t i = 0; i < node->count; ++i) {
    unsigned child_peak = recursive_peak(&node->children[i], depth + 1);
    if (child_peak > peak) peak = child_peak;
  }
  return peak;
}

typedef struct { const Node *node; unsigned depth; } Entry;

static int iterative(const Node *root, size_t *peak) {
  Entry stack[16];
  size_t count = 0;
  *peak = 0;
  if (root) stack[count++] = (Entry){root, 0};
  while (count) {
    if (count > *peak) *peak = count;
    Entry e = stack[--count];
    for (unsigned i = 0; i < e.depth; ++i) printf("  ");
    puts(e.node->name);
    if (e.node->count > 16 - count) return 0;
    for (size_t i = e.node->count; i > 0; --i)
      stack[count++] = (Entry){&e.node->children[i - 1], e.depth + 1};
  }
  return 1;
}

static void compare(const Node *root) {
  size_t pending;
  puts("recursive:");
  if (root) walk(root, 0);
  puts("explicit:");
  int ok = iterative(root, &pending);
  printf("frames=%u pending=%zu ok=%d\n", recursive_peak(root, 0), pending, ok);
}

int main(void) {
  Node nested[] = {{"util.c", NULL, 0}};
  Node children[] = {{"main.c", NULL, 0}, {"db.c", NULL, 0}, {"include", nested, 1}};
  Node root = {"src", children, 3};
  Node wide[17];
  for (size_t i = 0; i < 17; ++i) wide[i] = (Node){"leaf", NULL, 0};
  Node oversized = {"wide", wide, 17};
  compare(NULL);
  compare(&nested[0]);
  compare(&root);
  size_t pending;
  int ok = iterative(&oversized, &pending);
  printf("wide ok=%d pending=%zu\n", ok, pending);
  return 0;
}
`;


const strategyFixture = String.raw`#include <stdio.h>

static void compare(const int weight[3], const int value[3], int capacity) {
  int table[4][6] = {{0}};
  for (int i = 1; i <= 3; ++i)
    for (int w = 0; w <= capacity; ++w) {
      table[i][w] = table[i - 1][w];
      if (weight[i - 1] <= w) {
        int candidate = table[i - 1][w - weight[i - 1]] + value[i - 1];
        if (candidate > table[i][w]) table[i][w] = candidate;
      }
    }
  int w = capacity, total_weight = 0, total_value = 0;
  printf("picked:");
  for (int i = 3; i > 0; --i) {
    if (table[i][w] > table[i - 1][w]) {
      printf(" %d", i - 1);
      w -= weight[i - 1];
      total_weight += weight[i - 1];
      total_value += value[i - 1];
    }
  }
  int oracle = 0;
  for (unsigned mask = 0; mask < 8; ++mask) {
    int sum_weight = 0, sum_value = 0;
    for (unsigned i = 0; i < 3; ++i) {
      if (mask & (1u << i)) {
        sum_weight += weight[i];
        sum_value += value[i];
      }
    }
    if (sum_weight <= capacity && sum_value > oracle) oracle = sum_value;
  }
  printf(" weight=%d value=%d oracle=%d\n", total_weight, total_value, oracle);
}

int main(void) {
  int weight[] = {2, 3, 4}, value[] = {3, 4, 5};
  compare(weight, value, 5);
  compare(weight, value, 0);
  value[2] = 9;
  compare(weight, value, 5);
  int equal_weights[] = {2, 2, 2}, equal_values[] = {3, 3, 3};
  compare(equal_weights, equal_values, 4);
  int heavy[] = {6, 7, 8};
  compare(heavy, value, 5);
  return 0;
}
`;


const listWorkshopFixture = String.raw`typedef struct DNode {
  int value;
  struct DNode *next, *previous;
} DNode;

static void detach(DNode **head, DNode **tail, DNode *node) {
  if (node->previous) node->previous->next = node->next;
  else *head = node->next;
  if (node->next) node->next->previous = node->previous;
  else *tail = node->previous;
  node->next = NULL;
  node->previous = NULL;
}

static void check(DNode *head, DNode *tail) {
  DNode *previous = NULL, *next = NULL;
  int valid = 1;
  size_t forward = 0, backward = 0;
  printf("forward:");
  for (DNode *p = head; p; p = p->next) {
    if (p->previous != previous || ++forward > 3) { valid = 0; break; }
    printf(" %d", p->value);
    previous = p;
  }
  printf(" backward:");
  for (DNode *p = tail; p; p = p->previous) {
    if (p->next != next || ++backward > 3) { valid = 0; break; }
    printf(" %d", p->value);
    next = p;
  }
  valid &= previous == tail && next == head && forward == backward;
  printf(" valid=%d\n", valid);
}

int main(void) {
  Node *head = NULL;
  for (int i = 3; i > 0; --i) {
    Node *n = malloc(sizeof *n);
    if (!n) {
      while (head) remove_value(&head, head->value);
      return 1;
    }
    *n = (Node){i == 3 ? 2 : i, head};
    head = n;
  }
  int removed = remove_value(&head, 2);
  printf("removed=%d remaining:", removed);
  for (Node *n = head; n; n = n->next) printf(" %d", n->value);
  puts("");
  removed = remove_value(&head, 9);
  printf("absent=%d\n", removed);
  while (head) remove_value(&head, head->value);
  printf("empty=%d\n", head == NULL);
  DNode a = {1, NULL, NULL}, b = {2, NULL, &a}, middle = {9, &b, &a};
  a.next = &middle;
  b.previous = &middle;
  DNode *first = &a, *last = &b;
  check(first, last);
  detach(&first, &last, &middle);
  check(first, last);
  detach(&first, &last, &a);
  check(first, last);
  detach(&first, &last, &b);
  check(first, last);
  printf("detached=%d\n", !a.next && !a.previous && !b.next && !b.previous && !middle.next && !middle.previous);
  return 0;
}
`;


const queueWorkshopFixture = String.raw`int main(void) {
  Queue q = {0};
  int x = 99;
  bool empty = pop(&q, &x);
  printf("empty=%d kept=%d\n", empty, x == 99);
  for (int i = 1; i <= 4; ++i) if (!push(&q, i)) return 1;
  bool full = push(&q, 99);
  printf("full=%d head=%zu count=%zu\n", full, q.head, q.count);
  if (!pop(&q, &x) || x != 1 || !push(&q, 5)) return 1;
  printf("head=%zu count=%zu slots=%d,%d,%d,%d\n", q.head, q.count, q.data[0], q.data[1], q.data[2], q.data[3]);
  while (pop(&q, &x)) printf("%d%s", x, q.count ? " " : "\n");
  x = 42;
  empty = pop(&q, &x);
  printf("empty=%d kept=%d head=%zu count=%zu\n", empty, x == 42, q.head, q.count);
  return 0;
}
`;


const hashWorkshopFixture = String.raw`int main(void) {
  Index index = {0};
  char red[] = "red", green[] = "green", again[] = "red";
  if (!resize(&index, 8) || !increment(&index, red) || !increment(&index, green) ||
      !increment(&index, again)) return 1;
  red[0] = 'b'; green[0] = 'b';
  printf("copied=%u,%u distinct=%zu collision=%d\n",
         frequency(&index,"red"),frequency(&index,"green"),index.length,
         hash_text("red") % 8 == hash_text("green") % 8);
  if (!erase(&index,"red")) return 1;
  printf("deleted=%u survivor=%u\n",frequency(&index,"red"),frequency(&index,"green"));
  if (!increment(&index,"red") || !increment(&index,"black") || !erase(&index,"black")) return 1;
  size_t dead_before = 0, dead_after = 0;
  for (size_t i = 0; i < index.capacity; ++i) dead_before += index.slots[i].state == DEAD;
  if (!resize(&index,16)) return 1;
  for (size_t i = 0; i < index.capacity; ++i) dead_after += index.slots[i].state == DEAD;
  printf("dead-before=%zu dead-after=%zu\n",dead_before,dead_after);
  printf("rehash=%u,%u distinct=%zu cap=%zu\n",frequency(&index,"red"),
         frequency(&index,"green"),index.length,index.capacity);
  Word *saved = index.slots;
  fail_copy = true;
  bool added = increment(&index,"blue");
  printf("copy-failure=%d unchanged=%d counts=%u,%u,%u length=%zu\n",
         !added, saved == index.slots, frequency(&index,"red"),frequency(&index,"green"),
         frequency(&index,"blue"),index.length);
  fail_copy = false;
  fail_slots = true;
  bool grown = resize(&index,32);
  printf("resize-failure=%d unchanged=%d cap=%zu counts=%u,%u\n", !grown,
         saved == index.slots, index.capacity, frequency(&index,"red"),frequency(&index,"green"));
  fail_slots = false;
  destroy(&index);
  printf("destroyed=%d\n",index.slots == NULL && index.capacity == 0 && index.length == 0);
  Index full = {0};
  if (!resize(&full,2) || !increment(&full,"red") || !increment(&full,"green")) return 1;
  bool rejected = !increment(&full,"blue");
  bool updated = increment(&full,"red");
  printf("full=%d update=%d red=%u green=%u distinct=%zu\n",rejected,updated,
         frequency(&full,"red"),frequency(&full,"green"),full.length);
  size_t at = find(&full,"red");
  full.slots[at].count = UINT_MAX;
  bool overflow = !increment(&full,"red");
  printf("overflow=%d kept=%d\n",overflow,frequency(&full,"red") == UINT_MAX);
  destroy(&full);
  return 0;
}
`;


const avlWorkshopFixture = String.raw`static int check(const Node *n, const Node *lower, const Node *upper, size_t *count, size_t depth) {
  if (!n) return 0;
  if (depth > 9 || (lower && n->key <= lower->key) || (upper && n->key >= upper->key)) return -1;
  ++*count;
  int left = check(n->left, lower, n, count, depth + 1);
  int right = check(n->right, n, upper, count, depth + 1);
  if (left < 0 || right < 0 || left - right > 1 || right - left > 1) return -1;
  int computed = 1 + (left > right ? left : right);
  return computed == n->height ? computed : -1;
}
static const Node *lookup_node(const Node *n, int key) {
  while (n && n->key != key) n = key < n->key ? n->left : n->right;
  return n;
}
static int check_insertions(void) {
  Node nodes[] = {{9,0,0,1},{5,0,0,1},{10,0,0,1},{0,0,0,1},{6,0,0,1},{11,0,0,1},{-1,0,0,1},{1,0,0,1},{2,0,0,1}};
  Node *root = NULL;
  size_t count = 0;
  int valid = 1;
  for (size_t i = 0; i < 9; ++i) {
    root = avl_insert(root,&nodes[i]);
    count = 0;
    if (check(root,NULL,NULL,&count,0) < 0 || count != i + 1) { valid = 0; break; }
    for (size_t j = 0; j <= i; ++j)
      if (lookup_node(root,nodes[j].key) != &nodes[j]) valid = 0;
  }
  Node duplicate={9,NULL,NULL,1};
  root=avl_insert(root,&duplicate);
  count=0;
  int kept=check(root,NULL,NULL,&count,0)>=0 && count==9 && lookup_node(root,9)==&nodes[0];
  printf("independent AVL fixture valid=%d count=%zu duplicate=%d\n",valid,count,kept);
  return 0;
}
int original_main(void);
int main(void) {
  int result=original_main();
  if (result) return result;
  return check_insertions();
}
int original_main(void) {`;

const heapWorkshopFixture = String.raw`static int valid_heap(const Heap *h) {
  for (size_t i=1;i<h->n;++i) if (h->data[(i-1)/2] > h->data[i]) return 0;
  return 1;
}
static int check_heap(void) {
  Heap h={0};
  int values[]={7,2,5,2,9,0,4,-1,8,3,6,6,10,11,-2,1};
  int valid=1;
  for(size_t i=0;i<16;++i) {
    if(!heap_push(&h,values[i]))return 1;
    valid &= valid_heap(&h);
  }
  Heap before=h;
  int full=!heap_push(&h,99), unchanged=h.n==before.n;
  for(size_t i=0;i<h.n;++i)unchanged &= h.data[i]==before.data[i];
  int sorted[16], out; size_t n=0;
  while(heap_pop(&h,&out)) {
    if(n>=16)return 1;
    sorted[n++]=out;valid &= valid_heap(&h);
  }
  printf("heap invariant=%d full=%d unchanged=%d sorted:",valid,full,unchanged);
  for(size_t i=0;i<n;++i)printf(" %d",sorted[i]);
  puts("");
  out=99;bool empty=!heap_pop(&h,&out);
  printf("empty=%d kept=%d\n",empty,out==99);
  return 0;
}
int original_main(void);
int main(void) {
  int result=original_main();
  if(result)return result;
  return check_heap();
}
int original_main(void) {`;

const schedulerWorkshopFixture = String.raw`int main(void) {
  Scheduler h={0};
  for (int i=0;i<16;++i) if(!submit(&h,i%3,100+i))return 1;
  bool full=!submit(&h,0,999);
  printf("full=%d count=%zu next=%zu\n",full,h.n,h.next_sequence);
  Task t;
  printf("order:");
  while(take(&h,&t))printf(" %d",t.id);
  puts("");
  t=(Task){9,99,42};
  bool empty=!take(&h,&t);
  printf("empty=%d kept=%d\n",empty,t.priority==9&&t.id==99&&t.sequence==42);
  h.next_sequence=SIZE_MAX-1;
  bool last=submit(&h,1,7), rejected=!submit(&h,1,8);
  printf("last=%d rejected=%d count=%zu saturated=%d\n",last,rejected,h.n,h.next_sequence==SIZE_MAX);
  if(!take(&h,&t))return 1;
  printf("last-key=%d sequence=%d\n",t.id,t.sequence==SIZE_MAX-1);
  return 0;
}
`;


const graphWorkshopFixture = String.raw`static void reference(const Edge edges[V][V], int source, int *dist) {
  for(int v=0;v<V;++v)dist[v]=INF;
  dist[source]=0;
  for(int pass=0;pass<V-1;++pass)
    for(int u=0;u<V;++u)
      for(int v=0;v<V;++v)
        if(edges[u][v].present && dist[u]!=INF && dist[u]+edges[u][v].weight<dist[v])
          dist[v]=dist[u]+edges[u][v].weight;
}

static int path_valid(const Edge edges[V][V], int start, int target,
                      const int *dist,const int *parent) {
  if(dist[target]==INF)return parent[target]==-1;
  int current=target,total=0;
  for(int step=0;step<V;++step) {
    if(current==start)return total==dist[target];
    int previous=parent[current];
    if(previous<0 || previous>=V || !edges[previous][current].present)return 0;
    total+=edges[previous][current].weight;
    current=previous;
  }
  return 0;
}

int main(void) {
  unsigned checked=0;
  for(unsigned mask=0;mask<4096;++mask) {
    Edge edges[V][V]={{{false,0}}};
    unsigned bit=0;
    for(int u=0;u<V;++u)for(int v=0;v<V;++v)if(u!=v) {
      if(mask&(1u<<bit))edges[u][v]=(Edge){true,(int)((mask+u+2*v)%7)};
      ++bit;
    }
    const Edge (*graph)[V]=(const Edge (*)[V])edges;
    for(int start=0;start<V;++start) {
      int dist[V],expected[V],parent[V];Work work;
      if(!routes(graph,start,dist,parent,&work))return 1;
      reference(graph,start,expected);
      for(int target=0;target<V;++target) {
        if(dist[target]!=expected[target]||!path_valid(graph,start,target,dist,parent))return 1;
        ++checked;
      }
    }
  }
  printf("verified=%u\n",checked);
  const Edge invalid[V][V]={{{0},{true,-1},{0},{0}}};
  int d[V]={99},p[V]={88};Work work={7,8,9};
  int rejected=!routes(invalid,0,d,p,&work);
  printf("negative=%d kept=%d\n",rejected,d[0]==99&&p[0]==88&&work.processed==7);
  const Edge valid_graph[V][V]={{{false,0}}};
  printf("bad-start=%d\n",!routes(valid_graph,-1,d,p,&work));
  return 0;
}
`;


const databaseWorkshopFixture = String.raw`static int same(const Table *a, const Table *b) {
  if(a->count!=b->count || a->count>TABLE_CAP)return 0;
  for(size_t i=0;i<a->count;++i) {
    const Row *x=&a->rows[i],*y=&b->rows[i];
    if(x->id!=y->id || x->score!=y->score || !memchr(x->name,0,sizeof x->name) || !memchr(y->name,0,sizeof y->name) || strcmp(x->name,y->name)!=0)return 0;
  }
  return 1;
}

int main(void) {
  Table t={.count=0};
  int empty=find_row(&t,1)==-1 && t.count==0;
  Table before=t;
  int invalid=insert_row(&t,(Row){0,"Zero",0})==INVALID && same(&t,&before);
  invalid &= insert_row(&t,(Row){2,"",5})==INVALID && same(&t,&before);
  Row long_name={3,"",6};memset(long_name.name,'x',sizeof long_name.name);
  invalid &= insert_row(&t,long_name)==INVALID && same(&t,&before);
  Row source={1,"",UINT32_MAX};memset(source.name,'a',31);source.name[31]=0;
  if(insert_row(&t,source)!=OK)return 1;
  source.name[0]='z';
  int copied=t.rows[0].name[0]=='a'&&memchr(t.rows[0].name,0,sizeof t.rows[0].name)==&t.rows[0].name[31]&&t.rows[0].score==UINT32_MAX;
  for(uint32_t id=2;id<=TABLE_CAP;++id)if(insert_row(&t,(Row){id,"Name",id})!=OK)return 1;
  before=t;
  int full=insert_row(&t,(Row){9,"Extra",0})==FULL;
  int preserved=same(&t,&before);
  int duplicate=insert_row(&t,(Row){1,"Different",0})==DUPLICATE;
  preserved &= same(&t,&before);
  int invalid_full=insert_row(&t,(Row){1,"",0})==INVALID;
  preserved &= same(&t,&before);
  printf("empty=%d invalid=%d copied=%d full=%d duplicate=%d invalid_full=%d preserved=%d count=%zu\n",
         empty,invalid,copied,full,duplicate,invalid_full,preserved,t.count);
  return 0;
}
`;


const tablesWorkshopFixture = String.raw`enum { KEYS=12 };
typedef struct {
  Row by_id[KEYS];
  int present[KEYS];
  uint32_t order[TABLE_CAP];
  size_t n;
} Reference;

static Status reference_step(Reference *r, int op, Row row) {
  uint32_t id=row.id;
  if(op==0) {
    if(!id || !row.name[0])return INVALID;
    if(r->present[id])return DUPLICATE;
    if(r->n==TABLE_CAP)return FULL;
    r->by_id[id]=row;
    r->present[id]=1;
    r->order[r->n++]=id;
    return OK;
  }
  if(!r->present[id])return MISSING;
  if(op==1)r->by_id[id].score=row.score;
  else {
    size_t at=0;
    while(at<r->n && r->order[at]!=id)++at;
    if(at==r->n)return MISSING;
    for(size_t j=at+1;j<r->n;++j)r->order[j-1]=r->order[j];
    --r->n;r->present[id]=0;
  }
  return OK;
}

static int agrees(const Table *t,const Reference *r) {
  if(t->count!=r->n || t->count>TABLE_CAP)return 0;
  for(size_t i=0;i<r->n;++i) {
    uint32_t id=r->order[i];
    const Row *actual=&t->rows[i],*expected=&r->by_id[id];
    if(actual->id!=id || actual->score!=expected->score ||
       !memchr(actual->name,0,sizeof actual->name) ||
       strcmp(actual->name,expected->name)!=0 || find_row(t,id)!=(int)i)return 0;
  }
  for(uint32_t id=0;id<KEYS;++id)if(!r->present[id] && find_row(t,id)!=-1)return 0;
  return 1;
}

int main(void) {
  unsigned verified=0;
  for(uint32_t seed=1;seed<=32;++seed) {
    Table t={.count=0};Reference r={.n=0};uint32_t rng=seed;
    for(unsigned step=0;step<256;++step) {
      rng=rng*UINT32_C(1664525)+UINT32_C(1013904223);
      int op=(int)((rng>>16)%3);uint32_t id=(rng>>20)%KEYS;
      Row row={id,"",rng%1000};
      strcpy(row.name,(rng&7)==0?"":(rng&1)?"Ada":"Grace");
      Status expected=reference_step(&r,op,row);
      Status actual=op==0?insert_row(&t,row):op==1?update_score(&t,id,row.score):delete_row(&t,id);
      if(actual!=expected||!agrees(&t,&r)) {
        printf("FAIL seed=%" PRIu32 " step=%u\n",seed,step);
        return 1;
      }
      ++verified;
    }
  }
  printf("verified=%u\n",verified);
  return 0;
}
`;

// Use independent expected results rather than the authored output fixtures.
const chapters = {
  values: {
    practices: ['numbers'],
    variants: {
      1: [
        { edits: [['true', 'false']], output: '7 2.5 A 0\nrounded: 0.1\nmore digits: 0.10000000000000001' },
        { edits: [['true', 'false'], ['tenth = 0.1', 'tenth = 0.5']], output: '7 2.5 A 0\nrounded: 0.5\nmore digits: 0.50000000000000000' },
        { edits: [['true', 'false'], ['count = 7', 'count = 9'], ['distance = 2.5', 'distance = 4.0'],
          ["letter = 'A'", "letter = 'B'"]], output: '9 4.0 B 0\nrounded: 0.1\nmore digits: 0.10000000000000001' }
      ],
      2: [
        { edits: [['quantity = 4;', 'quantity = 4;\n    total = unit_price * quantity;']], output: '28 4' },
        { edits: [['quantity = 4;', 'quantity = 4;\n    unit_price = 8;']], error: /cannot assign|read-only/ }
      ],
      3: [
        { edits: [['7 / 2', '9 / 4'], ['7 % 2', '9 % 4']], output: '2 1\n14 20' },
        { edits: [['7 / 2', '-9 / 4'], ['7 % 2', '-9 % 4']], output: '-2 -1\n14 20' }
      ],
      4: [
        { edits: [['(double)7 / 2', '(double)(7 / 2)']], output: '3.0 3.0' },
        { edits: [['(double)7 / 2', '7.0 / 2']], output: '3.5 3.0' },
        { edits: [['    printf', '    int a = 3;\n    int b = 4;\n    fractional = ((double)a + b) / 2;\n    printf']], output: '3.5 3.0' }
      ],
      5: [
        { edits: [['value -= 1;', 'value -= 2;']], output: '0' },
        { edits: [['value -= 1;', 'value -= 2;'], ['== UINT_MAX', '== UINT_MAX - 1']], output: '1' }
      ]
    },
    starters: ['7 2.5 A 1\nrounded: 0.1\nmore digits: 0.10000000000000001', '21 4', '3 1\n14 20', '3.5 3.0', '1'],
    // 2.2 shows stored values as a table instead of a stepped source trace.
    tables: {
      1: ['int count = 7', 'double distance = 2.5', "char letter = 'A'", 'bool ready = true'],
      2: ['const int unit_price = 7;', 'int quantity = 3;', 'int total = unit_price * quantity;', 'quantity = 4;'],
      4: ['(double)7 / 2', '(double)(7 / 2)', '7 / 2'],
      5: ['0']
    }
  },
  'control-flow': {
    practices: ['guess'],
    starters: ['pass\nstop', 'not evaluated or too small', '0\n1\n2\nremaining=0', '0\n1\n3\n4', 'correct'],
    variants: {
      1: [
        { edits: [['score = 72', 'score = 49']], output: 'retry\nstop' },
        { edits: [['score = 72', 'score = 49'], ['command = 2', 'command = 9']], output: 'retry\nunknown' },
        { edits: [['score = 72', 'score = 50']], output: 'pass\nstop' },
        { edits: [['score = 72', 'score = 51']], output: 'pass\nstop' }
      ],
      2: [
        { edits: [['divisor = 0', 'divisor = 2']], output: 'large quotient' },
        { edits: [['divisor = 0', 'divisor = 5']], output: 'not evaluated or too small' },
        { edits: [['divisor != 0 &&', 'divisor == 0 ||']], output: 'large quotient' }
      ],
      3: [
        { edits: [['while (remaining > 0) {\n        remaining--;\n    }', 'for (; remaining > 0; remaining--) { }']], output: '0\n1\n2\nremaining=0' },
        { edits: [['remaining = 2', 'remaining = 0'],
          ['while (remaining > 0) {\n        remaining--;\n    }', 'do { remaining--; } while (remaining > 0);']], output: '0\n1\n2\nremaining=-1' }
      ],
      4: [{ edits: [['i == 5', 'i == 4']], output: '0\n1\n3' }],
      5: [
        { input: '11', output: 'out of range' },
        { input: 'abc', output: 'invalid input' },
        { input: '', output: 'invalid input' },
        { input: '5', output: 'try again' }
      ]
    },
    models: {
      1: [[5, [], ''], [6, [], 'pass'], [11, [], 'pass'], [13, [], 'pass\nstop']],
      3: [
        [5, ['0', ''], '0'],
        [5, ['1', ''], '0\n1'],
        [5, ['2', ''], '0\n1\n2'],
        [4, ['3', ''], '0\n1\n2'],
        [9, ['', '1'], '0\n1\n2'],
        [9, ['', '0'], '0\n1\n2'],
        [11, ['', '0'], '0\n1\n2\nremaining=0']
      ]
    },
    tables: { 2: ['0', '2', '5'] },
    afterPredictionFigures: { 2: 'short-circuit' }
  },
  functions: {
    practices: ['functions', 'loops'],
    starters: ['42', '10 11', '1\n2', 'area=12 perimeter=14', 'checks passed\ntotal=10\nzero=0\nlimit=400\nrejected=-1\nbad value=-1'],
    variants: {
      1: [
        { edits: [['int twice(int value) {\n    return value * 2;\n}', 'int twice(int value);'],
          ['    return 0;\n}\n', '    return 0;\n}\n\nint twice(int value) {\n    return value * 2;\n}\n']], output: '42' },
        { edits: [['int main(void)', 'int triple(int value) { return value * 3; }\n\nint main(void)'],
          ['twice(21)', 'triple(21)']], output: '63' }
      ],
      2: [
        { edits: [['    printf', '    original = result;\n    printf']], output: '11 11' },
        { edits: [['add_one(original)', 'add_one(20)']], output: '10 21' },
        { edits: [['add_one', 'add_two'], ['add_one(original)', 'add_two(original)'],
          ['value++;', 'value += 2;']], output: '10 12' }
      ],
      3: [
        { edits: [['static int count', 'int count']], output: '1\n1' },
        { edits: [['    return 0;', '    printf("%d\\n", next_count());\n    return 0;']], output: '1\n2\n3', repeat: true }
      ],
      4: [{ edits: [['width = 3', 'width = 5']], output: 'area=20 perimeter=18' }],
      5: [
        { edits: [['small = 3', 'small = 8'], ['medium = 7', 'medium = 4']], output: 'checks passed\ntotal=12\nzero=0\nlimit=400\nrejected=-1\nbad value=-1' },
        { edits: [['small = 3', 'small = 8'], ['medium = 7', 'medium = 4'], ['bounded_total(2, small, medium)', 'bounded_total(4, small, 0, medium, 9)']], output: 'checks passed\ntotal=21\nzero=0\nlimit=400\nrejected=-1\nbad value=-1' },
        { edits: [['a > b', 'a < b']], error: /assertion.*failed/i },
        { edits: [['    puts', '    assert(maximum(-5, -2) == -2);\n    puts']], output: 'checks passed\ntotal=10\nzero=0\nlimit=400\nrejected=-1\nbad value=-1' },
        { edits: [['    puts', '    assert(maximum(-5, -2) == -5);\n    puts']], error: /assertion.*failed/i },
        { edits: [['#include <assert.h>', '#include <assert.h>\n#include <limits.h>'],
          ['    puts', '    assert(maximum(INT_MIN, INT_MAX) == INT_MAX);\n    assert(maximum(INT_MAX, INT_MIN) == INT_MAX);\n    puts']], output: 'checks passed\ntotal=10\nzero=0\nlimit=400\nrejected=-1\nbad value=-1' }
      ]
    },
    models: {
      1: [[8, ['21', ''], ''], [3, ['21', ''], ''], [4, ['21', '42'], ''], [8, ['21', '42'], '42']],
      3: [
        [4, ['Before main', '0'], ''],
        [5, ['First', '1'], ''],
        [10, ['First', '1'], '1'],
        [5, ['Second', '2'], '1'],
        [11, ['Second', '2'], '1\n2']
      ]
    },
    tables: {
      1: ['Return type', 'Function name', 'Parameter', 'Argument at the call'],
      3: ['static int count = 0', 'int count = 0']
    },
    afterPredictionFigures: { 2: 'by-value' }
  },
  'arrays-strings': {
    practices: ['textstats'],
    starters: ['15', 'length=3 capacity=4', 'Read: Ada Lovelace', 'same=1 copy=Ada\nnumber=42', 'words=3'],
    variants: {
      1: [
        { edits: [['{1, 2, 3, 4, 5}', '{2, 4, 6}'], ['    printf', '    printf("count=%zu\\n", count);\n    printf']], output: 'count=3\n12' },
        { edits: [['    for', '    count = 0;\n    for']], output: '0' }
      ],
      2: [
        { edits: [['    printf', "    word[1] = '\\0';\n    printf"]], output: 'length=1 capacity=4' },
        { edits: [['    printf', "    word[0] = '\\0';\n    printf"]], output: 'length=0 capacity=4' }
      ],
      3: [
        { edits: [['line[32]', 'line[8]']], output: 'Read: Ada Lov',
          buffer: { length: 14, terminator: 13, newline: 12, unread: '', edited: true } },
        { input: '', output: 'no line', buffer: { length: 0, terminator: null, unread: '' } },
        { input: '012345678901234567890123456789012345', output: 'Read: 0123456789012345678901234567890', buffer: { length: 32, terminator: 31, unread: '12345' } },
        { input: '012345678901234567890123456789\n', output: 'Read: 012345678901234567890123456789', buffer: { length: 32, terminator: 31, newline: 30, unread: '' } },
        { input: '0123456789012345678901234567890\n', output: 'Read: 0123456789012345678901234567890', buffer: { length: 32, terminator: 31, unread: '\\n' } },
        { input: '0123456789012345678901234567890', output: 'Read: 0123456789012345678901234567890', buffer: { length: 32, terminator: 31, unread: '' } }
      ],
      4: [
        ...[[5, 'written=5 capacity=8\nsame=0 copy=  Ada\nnumber=42'],
          [2, 'written=3 capacity=8\nsame=1 copy=Ada\nnumber=42'],
          [8, 'written=8 capacity=8\ncopy did not fit']].map(([width, output]) => ({
          edits: [['int written = snprintf(copy, sizeof copy, "%s", "Ada");',
            'char format[] = "%' + width + '.3s";\n    int written = snprintf(copy, sizeof copy, format, "Ada Lovelace");'],
            ['    if (written < 0', '    printf("written=%d capacity=%zu\\n", written, sizeof copy);\n    if (written < 0']],
          output
        })),
        { edits: [['printf("number=%d\\n", (int)parsed);', 'printf("number=%ld\\n", parsed);']], output: 'same=1 copy=Ada\nnumber=42' },
        { edits: [['text[] = "42"', 'text[] = "42x"']], output: 'same=1 copy=Ada\ninvalid integer' },
        { edits: [['text[] = "42"', 'text[] = ""']], output: 'same=1 copy=Ada\ninvalid integer' },
        { edits: [['"%s", "Ada"', '"%s", "1234567"']], output: 'same=0 copy=1234567\nnumber=42' },
        { edits: [['"%s", "Ada"', '"%s", "12345678"']], output: 'copy did not fit' }
      ],
      5: [
        { input: 'one   two', output: 'words=2' },
        { input: '   ', output: 'words=0' },
        { input: '', output: 'words=0' },
        { input: 'one\ttwo\n', output: 'words=2' },
        { input: 'x'.repeat(127) + '\n', output: 'words=1' }
      ]
    },
    models: {
      1: [
        [8, ['0', '1', '1'], ''], [8, ['1', '2', '3'], ''], [8, ['2', '3', '6'], ''],
        [8, ['3', '4', '10'], ''], [8, ['4', '5', '15'], ''], [7, ['5', '', '15'], ''],
        [10, ['', '', '15'], '15']
      ],
      5: [
        [14, ['0', 'C', 'true', '1'], ''], [12, ['1', 'Space', 'false', '1'], ''],
        [14, ['2', 'i', 'true', '2'], ''], [13, ['3', 's', 'true', '2'], ''],
        [12, ['4', 'Space', 'false', '2'], ''], [14, ['5', 'f', 'true', '3'], ''],
        [13, ['6', 'u', 'true', '3'], ''], [13, ['7', 'n', 'true', '3'], ''],
        [10, ['8', 'Newline', 'true', '3'], ''], [19, ['', '', 'true', '3'], 'words=3']
      ]
    },
    tables: { 2: ['0', '1', '2', '3'], 4: ['strcmp', 'snprintf', 'strtol'] },
    afterPredictionFigures: { 1: 'array-bounds' }
  },
  pointers: {
    practices: ['pointers'],
    starters: ['value=42\nnull=1', '42 10 10', '4 6 3', '11 20', '42 10 7'],
    variants: {
      1: [
        { edits: [['*p = 42;', '*p = 21;']], output: 'value=21\nnull=1' },
        { edits: [['*p = 42;', '*p = 21;'], ['p = NULL;', 'p = NULL;\n    printf("after=%d\\n", value);']],
          output: 'value=21\nafter=21\nnull=1' }
      ],
      2: [
        { edits: [['point_to(&p, &b);', 'point_to(&p, &a);']], output: '42 10 42' },
        { edits: [['point_to(&p, &b);', 'point_to(&p, &a);\n    *p = 99;']], output: '99 10 99' },
        { edits: [['point_to(&p, &b);', 'point_to(&p, &b);\n    *p = 99;']], output: '42 99 99' }
      ],
      3: [
        { edits: [['p = values + 1;', 'p = values;']], output: '2 4 3' },
        { edits: [['    return 0;', '    printf("remaining=%td\\n", end - p);\n    return 0;']],
          output: '4 6 3\nremaining=2' },
        { edits: [['p = values + 1;', 'p = values;'],
          ['    return 0;', '    printf("remaining=%td\\n", end - p);\n    return 0;']],
          output: '2 4 3\nremaining=3' }
      ],
      4: [
        { edits: [['read = &b;', '*read = 20;']], error: /read-only|cannot assign|const-qualified/i },
        { edits: [['*fixed = 11;', '*fixed = 11;\n    fixed = &b;']], error: /read-only|cannot assign|const-qualified/i },
        { edits: [['*fixed = 11;', '*fixed = 11;\n    printf("through read=%d\\n", *read);']],
          output: 'through read=11\n11 20' }
      ],
      5: [
        { edits: [['x = 10, y = 42', 'x = 3, y = 8']], output: '8 3 7' },
        { edits: [['*b = saved;', '(void)saved;\n    *b = *a;']], output: '42 42 7' }
      ]
    },
    models: {
      1: [
        [4, ['', '10'], '', false],
        [5, ['A', '10'], '', true],
        [6, ['A', '42'], '', true],
        [7, ['A', '42'], 'value=42', true],
        [8, ['NULL', '42'], 'value=42', false],
        [9, ['NULL', '42'], 'value=42\nnull=1', false]
      ],
      5: [
        [10, ['10', '42', '', ''], ''],
        [4, ['10', '42', '', '10'], ''],
        [5, ['42', '42', '', '10'], ''],
        [6, ['42', '10', '', '10'], ''],
        [12, ['42', '10', '7', ''], ''],
        [4, ['42', '10', '7', '7'], ''],
        [5, ['42', '10', '7', '7'], ''],
        [6, ['42', '10', '7', '7'], ''],
        [14, ['42', '10', '7', ''], '42 10 7']
      ]
    },
    afterPredictionFigures: { 2: 'pointer-arguments', 3: 'pointer-endpoint', 4: 'pointer-const' }
  },
  allocation: {
    practices: ['heap', 'grow'],
    starters: ['15', 'first=0\nlast=6', 'overflow rejected\nsimulated failure handled', 'Hi Bi', 'hello C\nlength=7 fits=1'],
    variants: {
      1: [
        { edits: [['printf("%d\\n", total);\n    free(values);', 'free(values);\n    printf("%d\\n", total);']],
          output: '15' },
        { edits: [['printf("%d\\n", total);\n    free(values);', 'free(values);\n    printf("%d\\n", total);'],
          ['count = 5', 'count = 3']], output: '6' }
      ],
      2: [
        { edits: [['    int *grown', '    values[0] = 12;\n    int *grown'],
          ['values = grown;', 'values = grown;\n    printf("preserved_first=%d\\n", values[0]);']],
          output: 'first=0\npreserved_first=12\nlast=6' },
        { edits: [['int *grown = realloc(values, 6 * sizeof *values);', 'values[0] = 12;\n    int *grown = NULL;'],
          ['if (!grown) { free(values); return 1; }',
            'if (!grown) { printf("still_owned=%d\\n", values[0]); free(values); return 0; }']],
          output: 'first=0\nstill_owned=12' }
      ],
      3: [
        { edits: [['sizeof *values, true', 'sizeof *values, false'],
          ['if (!values) puts("simulated failure handled");',
            'if (!values) puts("allocation failed"); else { values[0] = 5; printf("allocated=%d\\n", values[0]); }']],
          output: 'overflow rejected\nallocated=5' },
        { edits: [['count = SIZE_MAX;', 'count = SIZE_MAX / sizeof(int);']],
          output: 'simulated failure handled' },
        { edits: [['count = SIZE_MAX;', 'count = SIZE_MAX / sizeof(int) + 1;']],
          output: 'overflow rejected\nsimulated failure handled' }
      ],
      4: [
        { edits: [["copy[0] = 'B';", "copy[0] = 'P';"]], output: 'Hi Pi' },
        { edits: [["copy[0] = 'B';", "char *alias = copy;\n    alias[0] = 'P';"]], output: 'Hi Pi' }
      ],
      5: [
        ...[['', 'hello', 5, 8], [' C', 'hello C', 7, 8], [' C!', 'hello C!', 8, 16], [' C17', 'hello C17', 9, 16]]
          .map(([suffix, text, length, capacity]) => ({
            edits: [['&capacity, " C"', '&capacity, "' + suffix + '"'],
              ['printf("%s\\nlength=%zu fits=%d\\n", text, length, capacity >= length + 1);',
                'printf("%s\\nlength=%zu capacity=%zu\\n", text, length, capacity);']],
            output: text + '\nlength=' + length + ' capacity=' + capacity
          })),
        { edits: [['&capacity, " C"', '&capacity, " C17"'],
          ['        char *grown = realloc', '        if (*capacity) return false;\n        char *grown = realloc'],
          ['        free(text);\n        return 1;',
            '        if (text) printf("preserved=%s length=%zu capacity=%zu\\n", text, length, capacity);\n        free(text);\n        return 0;']],
          output: 'preserved=hello length=5 capacity=8' }
      ]
    },
    models: {
      5: [
        [29, ['', '0', '0'], ''],
        [17, ['', '0', '0'], ''],
        [20, ['', '0', '8'], ''],
        [23, ['hello\\0', '5', '8'], ''],
        [10, ['hello\\0', '5', '8'], ''],
        [23, ['hello C\\0', '7', '8'], ''],
        [35, ['hello C\\0', '7', '8'], 'hello C\nlength=7 fits=1'],
        [36, ['', '7', '8'], 'hello C\nlength=7 fits=1']
      ]
    },
    tables: { 3: ['63', '64'] },
    afterPredictionFigures: { 2: 'realloc', 4: 'model-allocation-4', 5: 'builder' }
  },
  'structured-data': {
    practices: ['rows', 'records'],
    starters: ['1 | Ada\n2 | Ada', 'number=7\ntext=Ada', 'fields fit=1\ncount aligned=1', 'sum=3', 'Grace 99'],
    variants: {
      1: [
        { edits: [['copy.id = 2;', "copy.id = 2;\n    copy.name[0] = 'E';"]], output: '1 | Ada\n2 | Eda' },
        { edits: [['copy.id = 2;', "copy.id = 2;\n    copy.name[0] = 'E';\n    row.name[1] = 'l';"]],
          output: '1 | Ala\n2 | Eda' }
      ],
      2: [
        { edits: [['value.data.text = "Ada";', 'value.data.text = "Grace";']], output: 'number=7\ntext=Grace' },
        { edits: [['value.data.text = "Ada";', 'value.data.text = "Grace";'],
          ['show(value);\n    return 0;', 'show(value);\n    value.kind = NUMBER;\n    value.data.number = 9;\n    show(value);\n    return 0;']],
          output: 'number=7\ntext=Grace\nnumber=9' }
      ],
      3: [
        { edits: [reportRowLayout], output: 'fields fit=1\ncount aligned=1\nsize=8 offset=4 alignment=4' },
        { edits: [reportRowLayout, [originalRow, 'typedef struct { int count; char flag; } Row;']],
          output: 'fields fit=1\ncount aligned=1\nsize=8 offset=0 alignment=4' },
        { edits: [reportRowLayout, [originalRow, 'typedef struct { char flag; int count; char state; } Row;']],
          output: 'fields fit=1\ncount aligned=1\nsize=12 offset=4 alignment=4' },
        { edits: [reportRowLayout, [originalRow, 'typedef struct { int count; char flag; char state; } Row;']],
          output: 'fields fit=1\ncount aligned=1\nsize=8 offset=0 alignment=4' }
      ],
      4: [
        { edits: [['.value = 2,', '.value = 20,']], output: 'sum=21' },
        { edits: [['Node *second = malloc(sizeof *second);', 'Node *second = NULL;'],
          ['{ free(first); free(second); return 1; }', '{ puts("allocation failed"); free(first); free(second); return 0; }']],
          output: 'allocation failed' }
      ],
      5: [
        { edits: [['find(rows, 2, 2)', 'find(rows, 2, 3)']], output: 'Grace 90' },
        ...[[2, 2, 'found=1\nGrace 99'], [2, 1, 'found=1\nGrace 90'], [0, 2, 'found=0\nGrace 90']]
          .map(([count, id, output]) => ({
            edits: [['find(rows, 2, 2)', 'find(rows, ' + count + ', ' + id + ')'],
              ['    printf', '    printf("found=%d\\n", found != NULL);\n    printf']],
            output
          }))
      ]
    },
    models: {
      2: [
        [17, ['NUMBER', 'number = 7'], ''],
        [18, ['NUMBER', 'number = 7'], 'number=7'],
        [19, ['TEXT', 'Text pointer pending'], 'number=7'],
        [20, ['TEXT', 'text points to Ada'], 'number=7'],
        [21, ['TEXT', 'text points to Ada'], 'number=7\ntext=Ada']
      ],
      4: [
        [11, ['Node 1', '', '1 and 2'], ''],
        [12, ['Node 1', '', '1 and 2'], 'sum=3'],
        [14, ['Node 1', 'Node 2', '1 and 2'], 'sum=3'],
        [15, ['', 'Node 2', '2'], 'sum=3'],
        [16, ['Node 2', 'Node 2', '2'], 'sum=3'],
        [14, ['Node 2', 'NULL', '2'], 'sum=3'],
        [15, ['', 'NULL', ''], 'sum=3'],
        [16, ['NULL', 'NULL', ''], 'sum=3']
      ]
    },
    tables: { 1: ['row', 'copy'] },
    afterPredictionFigures: { 3: 'padding', 5: 'model-structured-data-5' }
  },
  'larger-programs': {
    practices: [],
    nativeProject: 'record-store',
    starters: ['42', 'calls=2 private=2', '21', '-3 0 7 7', 'Ada\nbad input=1'],
    variants: {
      1: [{ file: 'operations.c', edits: [['value * 2', 'value * 3']], output: '63' }],
      2: [
        { edits: [['    printf', '    tick();\n    printf']], output: 'calls=3 private=3' },
        { edits: [['int main', 'extern int private_count;\n\nint main'],
          ['operations, read_private()', 'operations, private_count']],
          error: /undefined.*private_count/i }
      ],
      3: [{ file: 'scale.h', edits: [['#define FACTOR 3', '#define FACTOR 4']], output: '28' }],
      4: [
        { edits: [['(a > b) - (a < b)', '(a < b) - (a > b)']], output: '7 7 0 -3' },
        { edits: [['#include <stdlib.h>', '#include <stdlib.h>\n#include <limits.h>'],
          ['{7, -3, 0, 7}', '{INT_MAX, INT_MIN, 0, INT_MAX}']],
          output: '-2147483648 0 2147483647 2147483647' },
        { edits: [['#include <stdlib.h>', '#include <stdlib.h>\n#include <limits.h>'],
          ['{7, -3, 0, 7}', '{INT_MAX, INT_MIN, 0, INT_MAX}'],
          ['(a > b) - (a < b)', '(a < b) - (a > b)']],
          output: '2147483647 2147483647 0 -2147483648' }
      ],
      5: [
        { edits: [['copy_name("Ada", &name)', 'copy_name("Grace", &name)']], output: 'Grace\nbad input=1' },
        { edits: [['copy_name("Ada", &name)', 'copy_name("Grace", &name)'],
          ['    return 0;', '    printf("output_null=%d\\n", name == NULL);\n    printf("slot_missing=%d\\n", copy_name("Ada", NULL) == BAD_INPUT);\n    return 0;']],
          output: 'Grace\nbad input=1\noutput_null=1\nslot_missing=1' },
        { edits: [['char *copy = malloc(bytes);', 'char *copy = NULL;'],
          ['    if (result != OK)', '    if (result == NO_MEMORY) { printf("no_memory=1 output_null=%d\\n", name == NULL); return 0; }\n    if (result != OK)']],
          output: 'no_memory=1 output_null=1' }
      ]
    },
    tables: { 4: ['a < b', 'a == b', 'a > b'], 5: ['OK', 'BAD_INPUT', 'NO_MEMORY'] },
    afterPredictionFigures: { 1: 'module-build', 2: 'module-state' }
  },
  'files-bytes': {
    practices: [],
    nativeProject: 'binary-record',
    starters: [null, 'hex=20 bit2=0 bit5=1', '78 56 34 12\nround trip=1', '12',
      'short=ok\ntoo-long=rejected', 'id=513 score=90\nbad version=1', null],
    variants: {
      2: [
        { edits: [['    flags &= ~(UINT32_C(1) << 2);\n', '']], output: 'hex=24 bit2=1 bit5=1' },
        { edits: [['    printf', '    flags ^= UINT32_C(1) << 5;\n    printf']], output: 'hex=0 bit2=0 bit5=0' }
      ],
      3: [
        { edits: [['0x12345678', '0x00000102']], output: '02 01 00 00\nround trip=1' },
        { edits: [['0x12345678', '0x00001234'], ['unsigned char bytes[4];', 'unsigned char bytes[4] = {0x34, 0x12, 0, 0};'],
          ['    for (unsigned i = 0; i < 4; i++) bytes[i] = (unsigned char)(value >> (8 * i));\n', ''],
          ['round trip=', 'fixture=']], output: '34 12 00 00\nfixture=1' }
      ],
      4: [
        { edits: [['index = 2', 'index = 1']], output: '8' },
        { edits: [['index = 2', 'index = 3']], error: /exited with code 1/i },
        { edits: [['index = 2', 'index = 3'],
          ['if (index >= 3) return 1;', 'if (index >= 3) { puts("index rejected"); return 0; }']],
          output: 'index rejected' }
      ],
      5: [
        { edits: [['small[4]', 'small[6]']], output: 'short=ok\ntoo-long=ok' },
        { edits: [['small[4]', 'small[5]']], output: 'short=ok\ntoo-long=rejected' },
        { edits: [['printf("short=%s\\n", copy_checked(small, sizeof small, "Ada") ? "ok" : "rejected");',
          'bool short_ok = copy_checked(small, sizeof small, "Ada");\n    printf("short=%s\\n", short_ok ? "ok" : "rejected");'],
        ['    return 0;', '    if (short_ok) printf("stored=%s\\n", small);\n    return 0;']],
        output: 'short=ok\ntoo-long=rejected\nstored=Ada' }
      ],
      6: [
        { edits: [['{513, 90}', '{514, 95}']], output: 'id=514 score=95\nbad version=1' },
        { edits: [['{513, 90}', '{514, 95}'],
          ['    encode(bytes, original);',
            '    encode(bytes, original);\n    for (size_t i = 0; i < sizeof bytes; i++) {\n        printf("%02x%s", (unsigned)bytes[i], i + 1 == sizeof bytes ? "\\n" : " ");\n    }'],
          ['    return 0;', '    printf("id=%" PRIu32 " score=%" PRIu16 "\\n", restored.id, restored.score);\n    return 0;']],
          output: '43 46 01 00 02 02 00 00 5f 00\nid=514 score=95\nbad version=1\nid=514 score=95' }
      ]
    },
    afterPredictionFigures: { 2: 'flag-bits', 3: 'little-endian-array', 6: 'record-fields' }
  },
  'big-o': {
    practices: [],
    searchExplorer: true,
    starters: [
      'comparisons=4',
      'n=1 count=5 upper=5\nn=2 count=8 upper=10\nn=4 count=14 upper=20',
      'n=4 constant=1 log=2 linear=4 nlog=8 square=16\nn=8 constant=1 log=3 linear=8 nlog=24 square=64',
      'first=1 last=4 absent=4', 'appends=8 copied=7 capacity=8',
      'before i=0 sum=0\nbefore i=1 sum=3\nbefore i=2 sum=4\ntotal=8', 'small=4 large=8 ratio=2'
    ],
    variants: {
      1: [
        { edits: [['{2, 4, 6, 8}', '{2, 4, 6, 8, 10, 12, 14, 16}'], ['scan(a, 4, 7)', 'scan(a, 8, 7)']],
          output: 'comparisons=8' },
        { edits: [['{2, 4, 6, 8}', '{2, 4, 6, 8, 10, 12, 14, 16}'], ['scan(a, 4, 7)', 'scan(a, 8, 2)']],
          output: 'comparisons=1' },
        { edits: [['scan(a, 4, 7)', 'scan(a, 0, 2)']], output: 'comparisons=0' }
      ],
      2: [
        { edits: [['n <= 4', 'n <= 8']], output: 'n=1 count=5 upper=5\nn=2 count=8 upper=10\nn=4 count=14 upper=20\nn=8 count=26 upper=40' },
        { edits: [['n <= 4', 'n <= 8'], ['count=%zu upper=', 'count=%zu lower=%zu upper='],
          ['3 * n + 2, 5 * n', '3 * n + 2, 3 * n, 5 * n']],
          output: 'n=1 count=5 lower=3 upper=5\nn=2 count=8 lower=6 upper=10\nn=4 count=14 lower=12 upper=20\nn=8 count=26 lower=24 upper=40' }
      ],
      3: [
        { edits: [['n <= 8', 'n <= 16']],
          output: 'n=4 constant=1 log=2 linear=4 nlog=8 square=16\nn=8 constant=1 log=3 linear=8 nlog=24 square=64\nn=16 constant=1 log=4 linear=16 nlog=64 square=256' }
      ],
      4: [
        { edits: [['scan(a, 4, 2)', 'scan(a, 4, 4)'], ['first=', 'target4=']], output: 'target4=2 last=4 absent=4' },
        { edits: [['scan(a, 4, 2)', 'scan(a, 4, 6)'], ['first=', 'target6=']], output: 'target6=3 last=4 absent=4' }
      ],
      5: [
        { edits: [['appends = 8', 'appends = 9']], output: 'appends=9 copied=15 capacity=16' },
        { edits: [['appends = 8', 'appends = 0']], output: 'appends=0 copied=0 capacity=0' },
        { edits: [['cap = cap ? cap * 2 : 1;', 'cap += 1;']], output: 'appends=8 copied=28 capacity=8' }
      ],
      6: [
        { edits: [['{3, 1, 4}', '{3, 7, 4}']], output: 'before i=0 sum=0\nbefore i=1 sum=3\nbefore i=2 sum=10\ntotal=14' },
        { edits: [['sum = 0', 'sum = 1']], output: 'before i=0 sum=1\nbefore i=1 sum=4\nbefore i=2 sum=5\ntotal=9' },
        { edits: [['n = sizeof a / sizeof a[0]', 'n = 0']], output: 'total=0' }
      ],
      7: [
        { edits: [['scan(a, 4, 99), large = scan(a, 8, 99)', 'scan(a, 2, 99), large = scan(a, 4, 99)']],
          output: 'small=2 large=4 ratio=2' },
        { edits: [['scan(a, 4, 99)', 'scan(a, 3, 99)']], output: 'small=3 large=8 ratio=2' }
      ]
    },
    models: {
      1: [
        [7, ['0', '2', '1'], ''], [7, ['1', '4', '2'], ''], [7, ['2', '6', '3'], ''],
        [7, ['3', '8', '4'], ''], [5, ['4', '', '4'], ''], [15, ['', '', '4'], 'comparisons=4']
      ],
      6: [
        [7, ['0', '', '0'], 'before i=0 sum=0'],
        [8, ['0', '3', '3'], 'before i=0 sum=0'],
        [7, ['1', '3', '3'], 'before i=0 sum=0\nbefore i=1 sum=3'],
        [8, ['1', '3, 1', '4'], 'before i=0 sum=0\nbefore i=1 sum=3'],
        [7, ['2', '3, 1', '4'], 'before i=0 sum=0\nbefore i=1 sum=3\nbefore i=2 sum=4'],
        [8, ['2', '3, 1, 4', '8'], 'before i=0 sum=0\nbefore i=1 sum=3\nbefore i=2 sum=4'],
        [10, ['', '3, 1, 4', '8'], 'before i=0 sum=0\nbefore i=1 sum=3\nbefore i=2 sum=4\ntotal=8']
      ]
    },
    tables: { 2: ['1', '2', '4'], 3: ['1', 'log₂(n)', 'n', 'n log₂(n)', 'n²'], 5: ['1', '2', '3', '5'] },
    afterPredictionFigures: { 7: 'growth' }
  },
  searching: {
    practices: ['search'],
    insertionWorkshop: true,
    starters: ['first=0', 'position=3 found=1', 'empty=0\nbefore=0 after=1', 'range=[1,4) count=3', '5 Grace'],
    variants: {
      1: [
        { edits: [['key = 8', 'key = 99']], output: 'first=3' },
        { edits: [['key = 8', 'key = 3']], output: 'first=1' }
      ],
      2: [
        { edits: [['key = 8', 'key = 9']], output: 'position=4 found=0' },
        { edits: [['key = 8', 'key = 11']], output: 'position=5 found=0' },
        { edits: [['key = 8', 'key = 2']], output: 'position=0 found=1' }
      ],
      3: [
        { edits: [reportPosition], output: 'empty=0\nbefore=0 after=1\nat=end' },
        { edits: [['{7}', '{7, 9}'], reportPosition], output: 'empty=0\nbefore=0 after=1\nat=9' },
        { edits: [['{7}', '{7, 9}'], ['key = 8', 'key = 10'], reportPosition], output: 'empty=0\nbefore=0 after=2\nat=end' }
      ],
      4: [
        ...[[4, 4, 4], [1, 0, 1], [8, 4, 5], [9, 5, 5]].map(([key, lower, upper]) => ({
          edits: [['key = 3', 'key = ' + key]],
          output: 'range=[' + lower + ',' + upper + ') count=' + (upper - lower)
        })),
        { edits: [['{1, 3, 3, 3, 8}', '{3, 3, 3, 3, 3}']], output: 'range=[0,5) count=5' },
        { edits: [['n = sizeof a / sizeof a[0]', 'n = 0']], output: 'range=[0,0) count=0' }
      ],
      5: [
        ...[[9, '9 Linus'], [8, 'not found'], [1, 'not found'], [2, '2 Ada'], [10, 'not found']].map(([key, output]) => ({
          edits: [['key = 5', 'key = ' + key]], output
        })),
        { edits: [['n = sizeof rows / sizeof rows[0]', 'n = 0']], output: 'not found' }
      ]
    },
    models: {
      2: [
        [4, ['0', '5', '', ''], ''], [6, ['0', '5', '2', '6'], ''],
        [8, ['3', '5', '2', '6'], ''], [6, ['3', '5', '4', '10'], ''],
        [10, ['3', '4', '4', '10'], ''], [6, ['3', '4', '3', '8'], ''],
        [10, ['3', '3', '3', '8'], ''], [12, ['3', '3', '', ''], ''],
        [20, ['3', '3', '', ''], 'position=3 found=1']
      ]
    },
    tables: { 3: ['Lower bound', 'Exact search practice'], 4: ['0', '1', '2', '3', '4'] }
  },
  sorting: {
    practices: ['sort', 'merge-runs', 'partition-values'],
    sortingWorkshop: true,
    starters: [
      '1 2 3 4\n1 2 3 4\ncomparisons=6 swaps=2 shifts=4',
      '1 1 3 4 5', '1 2 3 4 5', '1B 2A 2C', 'ordered=1 extremes=1',
      '1 2 3 4\n1 2 3 4\ninsertion comparisons=6 shifts=6\nmerge comparisons=4'
    ],
    variants: {
      1: [
        { edits: [['{4, 1, 3, 2}, b[] = {4, 1, 3, 2}', '{1, 2, 3, 4}, b[] = {1, 2, 3, 4}']], output: '1 2 3 4\n1 2 3 4\ncomparisons=6 swaps=0 shifts=0' },
        { edits: [['{4, 1, 3, 2}, b[] = {4, 1, 3, 2}', '{4, 3, 2, 1}, b[] = {4, 3, 2, 1}']], output: '1 2 3 4\n1 2 3 4\ncomparisons=6 swaps=2 shifts=6' },
        { edits: [['{4, 1, 3, 2}, b[] = {4, 1, 3, 2}', '{2, 1, 2, 1}, b[] = {2, 1, 2, 1}']], output: '1 1 2 2\n1 1 2 2\ncomparisons=6 swaps=2 shifts=3' },
        { edits: [['selection(a, 4)', 'selection(a, 0)'], ['insertion(b, 4)', 'insertion(b, 0)']], output: '4 1 3 2\n4 1 3 2\ncomparisons=0 swaps=0 shifts=0' }
      ],
      2: [
        { edits: [['{5, 1, 4, 1, 3}', '{4, 1, 4, 1, 3}']], output: '1 1 3 4 4' },
        { edits: [['{5, 1, 4, 1, 3}', '{1, 5, 1, 3, 4}'], ['merge_sort(a, tmp, 5);', 'merge_runs(a, 2, 5, tmp);'], ['show(a, 5)', 'show(tmp, 5)']], output: '1 1 3 4 5' },
        { edits: [['{5, 1, 4, 1, 3}', '{3, 3, 3, 3, 3}']], output: '3 3 3 3 3' },
        { edits: [['merge_sort(a, tmp, 5);', 'merge_sort(a, tmp, 0); merge_sort(a, tmp, 1);']], output: '5 1 4 1 3' }
      ],
      3: [
        { edits: [['{5, 2, 4, 1, 3}', '{5, 5, 5, 1, 1}'], ['quick(a, 5);', 'printf("position=%zu\\n", partition(a, 5));']], output: 'position=0\n1 5 5 1 5' },
        ...[['5, 2, 4, 1, 3', '1 2 3 4 5', 6], ['1, 2, 3, 4, 5', '1 2 3 4 5', 10], ['4, 4, 4, 4, 4', '4 4 4 4 4', 10]].map(([a, row, count]) => ({
          edits: [['{5, 2, 4, 1, 3}', '{' + a + '}'], ['quick(a, 5);', 'size_t count = quick(a, 5);'], ['show(a, 5);', 'show(a, 5); printf("comparisons=%zu\\n", count);']],
          output: row + '\ncomparisons=' + count
        }))
      ],
      4: [
        { edits: [['a[j - 1].key > x.key', 'a[j - 1].key >= x.key']], output: '1B 2C 2A' },
        { edits: [["{1, 'B'}", "{2, 'B'}"]], output: '2A 2B 2C' },
        { edits: [["{1, 'B'}", "{2, 'B'}"], ['a[j - 1].key > x.key', 'a[j - 1].key >= x.key']], output: '2C 2B 2A' }
      ],
      5: [
        { edits: [['INT_MAX, -7, 0, INT_MIN', 'INT_MAX, INT_MIN, 0, INT_MIN'], ['  return 0;', '  printf("preserved=%d\\n", a[0] == INT_MIN && a[1] == INT_MIN && a[2] == 0 && a[3] == INT_MAX);\n  return 0;']], output: 'ordered=1 extremes=1\npreserved=1' },
        { edits: [['(a > b) - (a < b)', '(a < b) - (a > b)'], ['  return 0;', '  printf("preserved=%d\\n", a[0] == INT_MAX && a[1] == 0 && a[2] == -7 && a[3] == INT_MIN);\n  return 0;']], output: 'ordered=0 extremes=0\npreserved=1' }
      ],
      6: [
        { edits: [['{4, 3, 2, 1}, b[] = {4, 3, 2, 1}', '{1, 2, 3, 4}, b[] = {1, 2, 3, 4}']], output: '1 2 3 4\n1 2 3 4\ninsertion comparisons=3 shifts=0\nmerge comparisons=4' },
        { edits: [['{4, 3, 2, 1}, b[] = {4, 3, 2, 1}', '{1, 3, 2, 4}, b[] = {1, 3, 2, 4}']], output: '1 2 3 4\n1 2 3 4\ninsertion comparisons=4 shifts=1\nmerge comparisons=5' },
        { edits: [['{4, 3, 2, 1}, b[] = {4, 3, 2, 1}', '{3, 1, 3, 2}, b[] = {3, 1, 3, 2}']], output: '1 2 3 3\n1 2 3 3\ninsertion comparisons=5 shifts=3\nmerge comparisons=5' }
      ]
    },
    models: {
      1: [
        [27, ['Selection', '4, 1, 3, 2', 'least=0'], ''], [30, ['Selection', '4, 1, 3, 2', 'least=1'], ''],
        [34, ['Selection', '1, 1, 3, 2', 't=4'], ''], [35, ['Selection', '1, 4, 3, 2', 'prefix: 1'], ''],
        [11, ['Insertion', '4, 1, 3, 2', 'x=1'], ''], [14, ['Insertion', '4, 4, 3, 2', 'x=1'], ''],
        [18, ['Insertion', '1, 4, 3, 2', 'prefix: 1, 4'], '']
      ],
      2: [
        [9, ['0', '2', ''], ''], [11, ['1', '2', '1'], ''], [11, ['1', '3', '1, 1'], ''],
        [11, ['1', '4', '1, 1, 3'], ''], [11, ['1', '5', '1, 1, 3, 4'], ''],
        [13, ['2', '5', '1, 1, 3, 4, 5'], ''], [32, ['', '', '1, 1, 3, 4, 5'], '1 1 3 4 5']
      ],
      3: [
        [10, ['5, 2, 4, 1, 3', '0', 'pivot=3'], ''], [12, ['5, 2, 4, 1, 3', '0', 'j=0'], ''],
        [15, ['2, 5, 4, 1, 3', '1', 'j=1'], ''], [12, ['2, 5, 4, 1, 3', '1', 'j=2'], ''],
        [15, ['2, 1, 4, 5, 3', '2', 'j=3'], ''], [17, ['2, 1, 4, 5, 4', '2', 'pivot=3'], ''],
        [18, ['2, 1, 3, 5, 4', '2', 'pivot=3'], '']
      ]
    },
    tables: { 4: ['Insertion', 'Merge sort', 'Quicksort'] }
  },
  recursion: {
    practices: [],
    recursionWorkshop: true,
    starters: ['zero=1 five=120', 'enter 2\nenter 1\nenter 0\nleave 0\nleave 1\nleave 2', 'recursive=720 iterative=720', 'nodes=15 leaves=8', 'src\n  main.c\n  db.c'],
    variants: {
      1: [
        { edits: [['five=', 'four='], ['factorial(5)', 'factorial(4)']], output: 'zero=1 four=24' },
        { edits: [['five=', 'one='], ['factorial(5)', 'factorial(1)']], output: 'zero=1 one=1' }
      ],
      2: [
        { edits: [['visit(2)', 'visit(3)']], output: 'enter 3\nenter 2\nenter 1\nenter 0\nleave 0\nleave 1\nleave 2\nleave 3' },
        { edits: [['visit(2)', 'visit(0)']], output: 'enter 0\nleave 0' }
      ],
      3: [
        { edits: [['factorial(6)', 'factorial(8)'], ['factorial_loop(6)', 'factorial_loop(8)']], output: 'recursive=40320 iterative=40320' },
        { edits: [['  return 0;', '  unsigned expected[] = {1, 1, 2, 6, 24, 120, 720, 5040, 40320};\n  for (unsigned i = 0; i <= 8; ++i) printf("%u %d %d\\n", i, factorial(i) == expected[i], factorial_loop(i) == expected[i]);\n  return 0;']], output: 'recursive=720 iterative=720\n0 1 1\n1 1 1\n2 1 1\n3 1 1\n4 1 1\n5 1 1\n6 1 1\n7 1 1\n8 1 1' }
      ],
      4: [[7,13,7],[1,1,1],[4,7,4],[16,31,16],[0,1,1]].map(([n,nodes,leaves]) => ({
        edits: [['count_tree(8,', 'count_tree(' + n + ',']], output: 'nodes=' + nodes + ' leaves=' + leaves
      })),
      5: [
        { edits: [['{"db.c", NULL, 0}}', '{"db.c", NULL, 0}, {"util.c", NULL, 0}}'], ['{"src", files, 2}', '{"src", files, 3}']], output: 'src\n  main.c\n  db.c\n  util.c' },
        { edits: [['  Node files[]', '  Node nested[] = {{"util.c", NULL, 0}};\n  Node files[]'], ['{"db.c", NULL, 0}}', '{"db.c", NULL, 0}, {"include", nested, 1}}'], ['{"src", files, 2}', '{"src", files, 3}']], output: 'src\n  main.c\n  db.c\n  include\n    util.c' }
      ]
    },
    models: {
      2: [
        [4, ['2', '1'], 'enter 2'],
        [4, ['2 → 1', '2'], 'enter 2\nenter 1'],
        [4, ['2 → 1 → 0', '3'], 'enter 2\nenter 1\nenter 0'],
        [7, ['2 → 1 → 0', '3'], 'enter 2\nenter 1\nenter 0\nleave 0'],
        [7, ['2 → 1', '2'], 'enter 2\nenter 1\nenter 0\nleave 0\nleave 1'],
        [7, ['2', '1'], 'enter 2\nenter 1\nenter 0\nleave 0\nleave 1\nleave 2'],
        [12, ['', '0'], 'enter 2\nenter 1\nenter 0\nleave 0\nleave 1\nleave 2']
      ]
    },
    tables: { 4: ['0', '1', '2', '3'] }
  },
  strategies: {
    practices: [],
    strategyWorkshop: true,
    starters: [
      'target6=1 calls=3\ntarget5=0 calls=13',
      'take 4\ntake 1\ntake 1\ngreedy=3 remaining=0 witness_count=2',
      '0 0\n1 1\n2 2\n3 1\n4 1\n5 2\n6 2\noptimal=2',
      '1 1 1\n1 2 3\n1 3 6', 'capacity5=7'
    ],
    variants: {
      1: [
        { edits: [['target6=', 'target11='], ['subset(a, 3, 0, 6, &calls6)', 'subset(a, 3, 0, 11, &calls6)']], output: 'target11=1 calls=11\ntarget5=0 calls=13' },
        { edits: [['target6=', 'target1='], ['subset(a, 3, 0, 6, &calls6)', 'subset(a, 3, 0, 1, &calls6)']], output: 'target1=0 calls=7\ntarget5=0 calls=13' },
        { edits: [['i == n || remaining < 0', 'i == n']], output: 'target6=1 calls=3\ntarget5=0 calls=15' }
      ],
      2: [
        { edits: [['remaining = 6', 'remaining = 7']], output: 'take 4\ntake 3\ngreedy=2 remaining=0 witness_count=2' },
        { edits: [['{4, 3, 1}', '{4, 3, 2}'], ['remaining = 6', 'remaining = 5']], output: 'take 4\ngreedy=1 remaining=1 witness_count=2' }
      ],
      3: [
        { edits: [['{1, 3, 4}', '{2, 3, 4}'], ['target = 6', 'target = 5']], output: '0 0\n1 unreachable\n2 1\n3 1\n4 1\n5 2\n6 2\noptimal=2' },
        { edits: [['{1, 3, 4}', '{2, 3, 4}'], ['target = 6', 'target = 1']], output: '0 0\n1 unreachable\n2 1\n3 1\n4 1\n5 2\n6 2\noptimal=unreachable' },
        { edits: [['target = 6', 'target = 0']], output: '0 0\n1 1\n2 2\n3 1\n4 1\n5 2\n6 2\noptimal=0' }
      ],
      4: [
        { edits: [['      ways[r][col] =', '      if (r == 1 && col == 1) { ways[r][col] = 0; continue; }\n      ways[r][col] =']], output: '1 1 1\n1 0 1\n1 1 2' },
        { edits: [['  return 0;', '  unsigned row[3] = {1, 1, 1};\n  for (size_t r = 0; r < 3; ++r) {\n    if (r > 0) for (size_t c = 1; c < 3; ++c) row[c] += row[c - 1];\n    printf("%u %u %u\\n", row[0], row[1], row[2]);\n  }\n  return 0;']], output: '1 1 1\n1 2 3\n1 3 6\n1 1 1\n1 2 3\n1 3 6' }
      ],
      5: [
        { edits: [['{3, 4, 5}', '{3, 4, 9}']], output: 'capacity5=9' },
        { edits: [['i < 3', 'i < 1'], ['w = 5', 'w = 4'], ['capacity5=%d', 'capacity4=%d'], ['best[5]);', 'best[4]);']], output: 'capacity4=3' },
        { edits: [['i < 3', 'i < 1'], ['w = 5; w >= weight[i]; --w', 'w = weight[i]; w <= 4; ++w'], ['capacity5=%d', 'capacity4=%d'], ['best[5]);', 'best[4]);']], output: 'capacity4=6' }
      ]
    },
    models: {
      1: [
        [5, ['0', '6', ''], ''], [10, ['1', '4', '2'], ''], [10, ['2', '0', '2, 4'], ''],
        [7, ['2', '0', '2, 4'], ''], [19, ['', '', '2, 4'], 'target6=1 calls=3']
      ]
    },
    tables: { 5: ['None', 'Weight 2', 'Weight 3', 'Weight 4'] }
  },
  lists: {
    practices: [],
    listWorkshop: true,
    starters: ['length=5 capacity=8 last=5', 'forward=1,9,2 backward=9', 'removed=1\n1 3', 'reacquired=20', 'value=6 link_steps=2 indexed=6'],
    variants: {
      1: [
        { edits: [['i <= 5', 'i <= 9'], ['v.data[4]', 'v.data[v.length - 1]']], output: 'length=9 capacity=16 last=9' },
        ...[0, 2, 4, 8].map(capacity => ({
          edits: [['i <= 5', 'i <= 9'],
            ['int *next = realloc(v->data, cap * sizeof *next);', 'int *next = v->capacity == ' + capacity + ' ? NULL : realloc(v->data, cap * sizeof *next);'],
            ['for (int i = 1; i <= 9; ++i)\n', 'for (int i = 1; i <= 9; ++i) {\n    int *before = v.data;\n'],
            ['    }\n  printf("length=', '    }\n  }\n  printf("length='],
            ['      free(v.data);\n      return 1;', '      printf("length=%zu capacity=%zu owner=%d\\n", v.length, v.capacity, before == v.data);\n      for (size_t j = 0; j < v.length; ++j) printf("%d%s", v.data[j], j + 1 == v.length ? "\\n" : " ");\n      free(v.data);\n      return 0;']],
          output: 'length=' + capacity + ' capacity=' + capacity + ' owner=1' + (capacity ? '\n' + Array.from({length:capacity}, (_,i)=>i+1).join(' ') : '')
        }))
      ],
      2: [
        { edits: [['link_after(&a, &middle)', 'link_after(&b, &middle)'], ['b.previous->value', 'middle.previous->value']], output: 'forward=1,2,9 backward=2' },
        { edits: [['  return 0;', '  printf("reciprocal=%d\\n", a.previous == NULL && a.next->previous == &a && a.next->next->previous == a.next && a.next->next->next == NULL);\n  return 0;']], output: 'forward=1,9,2 backward=9\nreciprocal=1' }
      ],
      3: [
        ...[[1, 'removed=1\n2 3'], [3, 'removed=1\n1 2'], [9,'removed=0\n1 2 3']].map(([target,output])=>({edits:[['remove_value(&head, 2)', 'remove_value(&head, '+target+')']],output})),
        { edits: [['int x = 3', 'int x = 1'], ['remove_value(&head, 2)', 'remove_value(&head, 1)']], output: 'removed=1' },
        { edits: [['int x = 3', 'int x = 0']], output: 'removed=0' },
        { edits: [['*n = (Node){x, head}', '*n = (Node){x == 3 ? 2 : x, head}']], output: 'removed=1\n1 2' }
      ],
      4: [
        { edits: [['selected = 1', 'selected = 0']], output: 'reacquired=10' },
        { edits: [['  if (!append(&v, 30))', '  printf("before=%zu,%zu\\n", v.length, v.capacity);\n  if (!append(&v, 30))'],
          ['  printf("reacquired=', '  printf("after=%zu,%zu\\n", v.length, v.capacity);\n  printf("reacquired=']], output: 'before=2,2\nafter=3,4\nreacquired=20' }
      ],
      5: [
        { edits: [['target = 2', 'target = 1']], output: 'value=5 link_steps=1 indexed=5' },
        { edits: [['target = 2', 'target = 0']], output: 'value=4 link_steps=0 indexed=4' },
        { edits: [['  return 0;', '  size_t visits = 0; for (Node *p = nodes; p; p = p->next) ++visits;\n  printf("visits=%zu indexed=%zu node-larger=%d\\n", visits, sizeof nodes / sizeof nodes[0], sizeof(Node) > sizeof(int));\n  return 0;']], output: 'value=6 link_steps=2 indexed=6\nvisits=3 indexed=3 node-larger=1' }
      ]
    },
    models: {
      1: [
        [27,['0','0',''],''],[19,['0','2',''],''],[22,['1','2','1'],''],[22,['2','2','1, 2'],''],
        [19,['2','4','1, 2'],''],[22,['3','4','1, 2, 3'],''],[22,['4','4','1, 2, 3, 4'],''],[19,['4','8','1, 2, 3, 4'],''],
        [22,['5','8','1, 2, 3, 4, 5'],''],[33,['5','8','1, 2, 3, 4, 5'],'length=5 capacity=8 last=5']
      ],
      2: [
        [8,['NULL, b','NULL, b','a, NULL'],''],[9,['NULL, b','a, b','a, NULL'],''],
        [11,['NULL, b','a, b','middle, NULL'],''],[12,['NULL, middle','a, b','middle, NULL'],''],
        [19,['NULL, middle','a, b','middle, NULL'],'forward=1,9,2 backward=9']
      ],
      3: [
        [10,['head','1 → 2 → 3',''],''],[10,['node 1.next','1 → 2 → 3',''],''],
        [12,['node 1.next','1 → 2 → 3','2 (alive)'],''],[13,['node 1.next','1 → 3','2 (detached)'],''],
        [14,['node 1.next','1 → 3','released'],''],[36,['','1 → 3','released'],'removed=1'],
        [39,['','1 → 3','released'],'removed=1\n1 3']
      ]
    },
    tables: { 4: ['Append within capacity','Successful growth','Insertion, removal or reorder','Free or remove an owned node'] }
  },
  queues: {
    practices: [],
    queueWorkshop: true,
    starters: ['popped=20 remaining=1', '2 3 4 5', 'empty_ok=0 output=99 final_push_ok=0 count=4\n0 1 2 3', 'balanced=1 crossed=0', 'ok=1 result=7'],
    variants: {
      1: [
        { edits: [['|| !pop(&s, &out)', '|| !push(&s, 30) || !pop(&s, &out)']], output: 'popped=30 remaining=2' },
        { edits: [['  if (!push(&s, 10)', '  bool empty = pop(&s, &out);\n  printf("empty=%d unchanged=%d\\n", empty, out == 0);\n  if (!push(&s, 10)'],
          ['|| !pop(&s, &out)) return 1;', '|| !push(&s, 30)) return 1;\n  bool full = push(&s, 40);\n  printf("full=%d count=%zu\\n", full, s.count);\n  while (pop(&s, &out)) printf("%d%s", out, s.count ? " " : "\\n");'],
          ['  printf("popped=%d remaining=%zu\\n", out, s.count);','']], output: 'empty=0 unchanged=1\nfull=0 count=3\n30 20 10' }
      ],
      2: [
        { edits: [['push(&q, 5)', 'push(&q, 9)']], output: '2 3 4 9' },
        { edits: [['  while (pop(&q, &x))', '  printf("head=%zu count=%zu slots=%d,%d,%d,%d\\n", q.head, q.count, q.data[0], q.data[1], q.data[2], q.data[3]);\n  while (pop(&q, &x))']], output: 'head=1 count=4 slots=5,2,3,4\n2 3 4 5' }
      ],
      3: [
        { edits: [['i < 4', 'i < 3']], output: 'empty_ok=0 output=99 final_push_ok=1 count=4\n0 1 2 8' },
        { edits: [['  return 0;', '  x = 42; bool ok = pop(&q, &x); printf("empty=%d output=%d\\n", ok, x);\n  return 0;']], output: 'empty_ok=0 output=99 final_push_ok=0 count=4\n0 1 2 3\nempty=0 output=42' }
      ],
      4: [
        ...[['[()]',1],['',1],[']',0],['(',0],['{a[b]}',1],['{',1],['('.repeat(32)+')'.repeat(32),1],['('.repeat(33)+')'.repeat(33),0]]
          .map(([value,valid]) => ({edits:[['balanced("([)]")','balanced("'+value+'")']],output:'balanced=1 crossed='+valid}))
      ],
      5: [
        { edits: [['8 3 - 2 +','8 3 - 2 -']], output: 'ok=1 result=3' },
        ...['8 +','2 3','8 3 *','','1'.repeat(33), '1\\t2 +'].map(expr => ({edits:[['8 3 - 2 +',expr]],output:'ok=0 output_unchanged=1'})),
        { edits: [['  return 0;', '  int saved = 99; bool limit = apply(\'+\', INT_MAX, 1, &saved);\n  printf("add-rejected=%d kept=%d\\n", !limit, saved == 99);\n  limit = apply(\'-\', INT_MIN, 1, &saved);\n  printf("sub-rejected=%d kept=%d\\n", !limit, saved == 99);\n  limit = apply(\'+\', INT_MIN, -1, &saved);\n  printf("negative-add-rejected=%d kept=%d\\n", !limit, saved == 99);\n  limit = apply(\'-\', INT_MAX, -1, &saved);\n  printf("negative-sub-rejected=%d kept=%d\\n", !limit, saved == 99);\n  return 0;']], output:'ok=1 result=7\nadd-rejected=1 kept=1\nsub-rejected=1 kept=1\nnegative-add-rejected=1 kept=1\nnegative-sub-rejected=1 kept=1' }
      ]
    },
    models: {
      2: [
        [26,['—, —, —, —','0','0',''],''],[13,['1, —, —, —','0','1','1'],''],
        [13,['1, 2, —, —','0','2','1, 2'],''],[21,['—, 2, —, —','1','1','2'],''],
        [13,['—, 2, 3, —','1','2','2, 3'],''],[13,['—, 2, 3, 4','1','3','2, 3, 4'],''],
        [13,['5, 2, 3, 4','1','4','2, 3, 4, 5'],''],[32,['—, —, —, —','1','0',''],'2 3 4 5']
      ],
      4: [
        [6,['','','0',''],''],[11,['(','(','1',''],''],[11,['[','( [','2',''],''],
        [15,[')','(','1','open=['],''],[16,[')','(','1','false'],'']
      ],
      5: [
        [25,['8','8',''],''],[25,['3','8, 3',''],''],[28,['-','8','right=3'],''],[29,['-','','left=8'],''],
        [32,['-','5','8 − 3 = 5'],''],[25,['2','5, 2',''],''],[32,['+','7','5 + 2 = 7'],''],
        [36,['','7','result=7'],''],[43,['','7','result=7'],'ok=1 result=7']
      ]
    }
  },
  'hash-tables': {
    practices: [],
    hashWorkshop: true,
    starters: [
      'bucket1=1 bucket9=1 same_text=1', 'one=1 nine=2 missing=-1\nchained values=10,90',
      'key=1 old=1 new=1 value=10\nkey=9 old=2 new=9 value=20\nkey=17 old=3 new=2 value=30\nlive=3 capacity=16',
      'removed=-1 survivor=2 slot1=DEAD', 'slot=-1 absent_probes=4', 'red=3 blue=1 green=1 absent=0 distinct=3'
    ],
    variants: {
      1: [
        { edits: [['bucket9=', 'bucket17='], ['bucket(9)', 'bucket(17)']], output: 'bucket1=1 bucket17=1 same_text=1' },
        { edits: [['HCAP = 8','HCAP = 16']], output: 'bucket1=1 bucket9=9 same_text=1' },
        { edits: [['HCAP = 8','HCAP = 16'], ['bucket9=', 'bucket17='], ['bucket(9)', 'bucket(17)']], output: 'bucket1=1 bucket17=1 same_text=1' }
      ],
      2: [
        { edits: [['  printf("one=', '  if (!put(table, 17, 170)) return 1;\n  printf("one='], ['missing=', 'seventeen=']], output: 'one=1 nine=2 seventeen=3\nchained values=10,90' },
        { edits: [['  return 0;', '  Slot wrap[HCAP] = {0};\n  if (!put(wrap, 7, 70) || !put(wrap, 15, 150) || !put(wrap, 15, 99)) return 1;\n  printf("seven=%d fifteen=%d value=%d\\n", lookup(wrap, 7), lookup(wrap,15), wrap[0].value);\n  return 0;']], output: 'one=1 nine=2 missing=-1\nchained values=10,90\nseven=7 fifteen=0 value=99' }
      ],
      3: [
        { edits: [['{1, 9, 17}', '{1, 9, 25}']], output: 'key=1 old=1 new=1 value=10\nkey=9 old=2 new=9 value=20\nkey=25 old=3 new=10 value=30\nlive=3 capacity=16' },
        ...[2, 16].map(cap => ({
          edits: [
            ['  if (!resize(&t, 16)) {\n    free(t.slots);\n    return 1;\n  }',
              '  Slot *saved = t.slots;\n  if (!resize(&t, '+cap+')) {\n    printf("unchanged=%d capacity=%zu values=", saved == t.slots, t.capacity);\n    for (size_t i = 0; i < 3; ++i) { size_t slot = lookup(&t, keys[i]); printf("%s%d", i ? "," : "", slot < t.capacity ? t.slots[slot].value : -1); }\n    puts(""); free(t.slots); return 0;\n  }'],
            ...(cap===16 ? [['calloc(capacity, sizeof(Slot))', 'capacity == 16 ? NULL : calloc(capacity, sizeof(Slot))']] : [])
          ],
          output:'unchanged=1 capacity=8 values=10,20,30'
        }))
      ],
      4: [
        { edits: [['  printf("removed=', '  if (!put(table, 17, 170)) return 1;\n  printf("seventeen=%d\\n", lookup(table, 17));\n  printf("removed=']], output:'seventeen=1\nremoved=-1 survivor=2 slot1=LIVE' },
        { edits: [['  printf("removed=', '  if (!put(table, 9, 99)) return 1;\n  printf("updated=%d\\n", table[2].value);\n  printf("removed=']], output:'updated=99\nremoved=-1 survivor=2 slot1=DEAD' },
        { edits: [['  return 0;', '  Slot all[HCAP] = {0};\n  for (int k = 0; k < HCAP; ++k) if (!put(all,k,k)) return 1;\n  bool filled = put(all, 99, 99);\n  bool missing = erase(all,99);\n  for (int k = 0; k < HCAP; ++k) if (!erase(all,k)) return 1;\n  printf("full=%d missing=%d deadlookup=%d\\n", filled, missing,lookup(all,99));\n  bool reused=put(all,99,99); printf("reused=%d slot=%d\\n", reused,lookup(all,99));\n  return 0;']], output:'removed=-1 survivor=2 slot1=DEAD\nfull=0 missing=0 deadlookup=-1\nreused=1 slot=3' }
      ],
      5: [
        { edits: [['put(table, 9, 2)', 'put(table, 2, 2)'], ['put(table, 17, 3)', 'put(table, 3, 3)']], output:'slot=-1 absent_probes=4' },
        { edits: [['put(table, 9, 2)', 'put(table, 3, 2)'], ['put(table, 17, 3)', 'put(table, 5, 3)']], output:'slot=-1 absent_probes=2' },
        { edits: [['  size_t probes;\n  int found', '  Slot all[HCAP] = {0};\n  for (int i = 0; i < HCAP; ++i) if (!put(all, i, i)) return 1;\n  size_t probes;\n  int found'], ['lookup(table, 25, &probes)', 'lookup(all, 25, &probes)']], output:'slot=-1 absent_probes=8' }
      ],
      6: [
        { edits: [['"red", "green", "red"', '"red", "green", "blue"']], output:'red=2 blue=2 green=1 absent=0 distinct=3' },
        { edits: [['  if (!resize(&index, 16))', '  if (!erase(&index, "red") || !increment(&index, "red")) { destroy(&index); return 1; }\n  if (!resize(&index, 16))']], output:'red=1 blue=1 green=1 absent=0 distinct=3' }
      ]
    },
    models: {
      3: [
        [42,['1=1:10, 2=9:20, 3=17:30','','8 → 16'],''],[46,['1=1:10, 2=9:20, 3=17:30','1=1:10','8 → 16'],''],
        [46,['1=1:10, 2=9:20, 3=17:30','1=1:10, 9=9:20','8 → 16'],''],[46,['1=1:10, 2=9:20, 3=17:30','1=1:10, 2=17:30, 9=9:20','8 → 16'],''],
        [52,['released','1=1:10, 2=17:30, 9=9:20','16'],''],
        [84,['released','1=1:10, 2=17:30, 9=9:20','16'],'key=1 old=1 new=1 value=10\nkey=9 old=2 new=9 value=20\nkey=17 old=3 new=2 value=30\nlive=3 capacity=16']
      ],
      4: [
        [39,['DEAD','LIVE 9:90','erase 1 at slot 1'],''],[13,['DEAD','LIVE 9:90','9 at slot 1'],''],
        [15,['DEAD','LIVE 9:90','9 at slot 2'],''],[48,['DEAD','LIVE 9:90','removed=-1, survivor=2'],'removed=-1 survivor=2 slot1=DEAD']
      ],
      6: [
        [105,['','0','8'],''],[58,['4=red:1','1','8'],''],[58,['4=red:1, 5=blue:1','2','8'],''],
        [47,['4=red:2, 5=blue:1','2','8'],''],[58,['4=red:2, 5=blue:1, 6=green:1','3','8'],''],
        [47,['4=red:3, 5=blue:1, 6=green:1','3','8'],''],[91,['12=red:3, 13=blue:1, 14=green:1','3','16'],''],
        [116,['12=red:3, 13=blue:1, 14=green:1','3','16'],'red=3 blue=1 green=1 absent=0 distinct=3']
      ]
    }
  },
  'trees-heaps': {
    practices: [],
    schedulerWorkshop: true,
    starters: [
      'inorder: 1 2 3\npreorder: 2 1 3\npostorder: 1 3 2',
      'three=1 second_missing=1','chain_height=3 balanced_height=2\nvisits=3,2',
      'root=2 height=2 order: 1 2 3\nleft_rotations=1 right_rotations=1',
      '2 5 7','priority=1 sequence=1 id=102\npriority=1 sequence=2 id=103\npriority=2 sequence=0 id=101'
    ],
    variants: {
      1: [
        { edits: [['root = {2, &a, &b}', 'root = {7, &a, &b}']], output:'inorder: 1 7 3\npreorder: 7 1 3\npostorder: 1 3 7' },
        { edits: [['  return 0;', '  printf("empty:"); inorder(NULL); puts("");\n  return 0;']], output:'inorder: 1 2 3\npreorder: 2 1 3\npostorder: 1 3 2\nempty:' }
      ],
      2: [
        { edits: [['find(root, 7)', 'find(root, 2)']], output:'three=1 second_missing=0' },
        { edits: [['  return 0;', '  printf("left=%d right=%d root=%d empty=%d\\n", find(root,1)==&nodes[1],find(root,3)==&nodes[2],find(root,2)==&nodes[0],find(NULL,2)==NULL);\n  Node duplicate={2,NULL,NULL}; root=insert(root,&duplicate);\n  printf("duplicate=%d\\n",find(root,2)==&nodes[0]);\n  return 0;']], output:'three=1 second_missing=1\nleft=1 right=1 root=1 empty=1\nduplicate=1' }
      ],
      3: [
        { edits: [['visits(chain, 3), visits(balanced, 3)','visits(chain, 1), visits(balanced, 1)']], output:'chain_height=3 balanced_height=2\nvisits=1,2' },
        { edits: [['balanced_nodes[] = {{2, NULL, NULL}, {1, NULL, NULL}, {3, NULL, NULL}}','balanced_nodes[] = {{3, NULL, NULL}, {2, NULL, NULL}, {1, NULL, NULL}}']], output:'chain_height=3 balanced_height=3\nvisits=3,1' }
      ],
      4: [
        ...[[1,2,3,1,0],[3,2,1,0,1],[1,3,2,1,1]].map(([a,b,c,left,right])=>({
          edits:[['{{3, NULL, NULL, 1}, {1, NULL, NULL, 1}, {2, NULL, NULL, 1}}', '{{'+a+', NULL, NULL, 1}, {'+b+', NULL, NULL, 1}, {'+c+', NULL, NULL, 1}}']],
          output:'root=2 height=2 order: 1 2 3\nleft_rotations='+left+' right_rotations='+right
        })),
        { edits: [['int main(void) {', avlWorkshopFixture]], output:'root=2 height=2 order: 1 2 3\nleft_rotations=1 right_rotations=1\nindependent AVL fixture valid=1 count=9 duplicate=1' }
      ],
      5: [
        { edits: [['heap_push(&h, 5)', 'heap_push(&h, 2)']], output:'2 2 7' },
        { edits: [['int main(void) {', heapWorkshopFixture]], output:'2 5 7\nheap invariant=1 full=1 unchanged=1 sorted: -2 -1 0 1 2 2 3 4 5 6 6 7 8 9 10 11\nempty=1 kept=1' }
      ],
      6: [
        { edits: [['  Task task;', '  if (!submit(&h, 1, 104)) return 1;\n  Task task;']], output:'priority=1 sequence=1 id=102\npriority=1 sequence=2 id=103\npriority=1 sequence=3 id=104\npriority=2 sequence=0 id=101' }
      ]
    },
    models: {
      1: [
        [10,['2',''],'inorder:'],[10,['2 → 1',''],'inorder:'],[11,['2 → 1','1'],'inorder: 1'],
        [11,['2','1, 2'],'inorder: 1 2'],[12,['2 → 3','1, 2'],'inorder: 1 2'],[11,['2 → 3','1, 2, 3'],'inorder: 1 2 3']
      ],
      4: [
        [50,['3.left=1; 1.right=2','3:3; 1:2; 2:1','0,0'],''],[34,['1.right=NULL; 2.left=NULL','3:3; 1:2; 2:1','1,0'],''],
        [35,['2.left=1; 1.right=NULL','3:3; 1:2; 2:1','1,0'],''],[53,['3.left=2; 2.left=1','3:3; 1:1; 2:2','1,0'],''],
        [25,['3.left=NULL; 2.left=1','3:3; 1:1; 2:2','1,1'],''],[26,['2.left=1; 2.right=3','3:3; 1:1; 2:2','1,1'],''],
        [72,['2.left=1; 2.right=3','3:1; 1:1; 2:2','1,1'],'root=2 height=2 order: 1 2 3\nleft_rotations=1 right_rotations=1']
      ],
      5: [
        [41,['','0',''],''],[16,['7','1',''],''],[13,['7, 7 (temporary gap at 0)','2',''],''],
        [16,['2, 7','2',''],''],[16,['2, 7, 5','3',''],''],[23,['2, 7 (temporary gap at 0)','2','2'],''],
        [36,['5, 7','2','2'],''],[46,['5, 7','2','2'],'2'],[47,['','0','2, 5, 7'],'2 5 7']
      ]
    },
    tables: { 6: ['101','102','103'] }
  },
  graphs: {
    practices: [],
    graphWorkshop: true,
    starters: [
      'vertices=4 undirected_edges=3 matrix_cells=16 list_entries=6\n0: 1 2\n1: 0\n2: 0 3\n3: 2',
      'bfs: 0 1 2 3\ndfs: 0 1 3 2\ndistance: 0 1 1 2', 'components=2 cycle=0',
      'order: 0 1 2 3\nacyclic=1 emitted=4', 'distances=0,1,3,4',
      'distances=0,1,3,4\ncost=4 reverse_path=3,2,1,0\nprocessed=4 stale=2 inspections=5'
    ],
    variants: {
      1: [
        { edits: [['{{0,1,1,0},{1,0,0,0},{1,0,0,1},{0,0,1,0}}','{{0,1,1,1},{1,0,0,0},{1,0,0,1},{1,0,1,0}}']], output:'vertices=4 undirected_edges=4 matrix_cells=16 list_entries=8\n0: 1 2 3\n1: 0\n2: 0 3\n3: 0 2' },
        { restoreBefore: true, edits: [['{{0,1,1,0},{1,0,0,0},{1,0,0,1},{0,0,1,0}}','{{0,1,1,0},{1,0,0,0},{1,0,0,0},{0,0,0,0}}']], output:'vertices=4 undirected_edges=2 matrix_cells=16 list_entries=4\n0: 1 2\n1: 0\n2: 0\n3:' },
        { edits: [['{{0,1,1,0},{1,0,0,0},{1,0,0,1},{0,0,1,0}}','{{0}}']], output:'vertices=4 undirected_edges=0 matrix_cells=16 list_entries=0\n0:\n1:\n2:\n3:' }
      ],
      2: [
        { edits: [['start = 0','start = 3']], output:'bfs: 3 1 0 2\ndfs: 3 1 0 2\ndistance: 2 1 3 0' },
        { edits: [['{{0,1,1,0},{1,0,0,1},{1,0,0,0},{0,1,0,0}}','{{0,1,0,0},{1,0,0,1},{0,0,0,0},{0,1,0,0}}']], output:'bfs: 0 1 3\ndfs: 0 1 3\ndistance: 0 1 -1 2' },
        { edits: [['{{0,1,1,0},{1,0,0,1},{1,0,0,0},{0,1,0,0}}','{{0,1,1,0},{1,0,0,1},{1,0,0,1},{0,1,1,0}}']], output:'bfs: 0 1 2 3\ndfs: 0 1 3 2\ndistance: 0 1 1 2' },
        { edits: [['start = 0','start = -1']], output:'invalid start' }
      ],
      3: [
        { edits: [['{{0,1,0,0},{1,0,0,0},{0,0,0,1},{0,0,1,0}}','{{0,1,0,0},{1,0,1,0},{0,1,0,1},{0,0,1,0}}']], output:'components=1 cycle=0' },
        { edits: [['{{0,1,0,0},{1,0,0,0},{0,0,0,1},{0,0,1,0}}','{{0,1,0,1},{1,0,1,0},{0,1,0,1},{1,0,1,0}}']], output:'components=1 cycle=1' },
        { edits: [['{{0,1,0,0},{1,0,0,0},{0,0,0,1},{0,0,1,0}}','{{0,1,0,0},{1,0,0,0},{0,0,0,0},{0,0,0,0}}']], output:'components=3 cycle=0' }
      ],
      4: [
        { edits: [['{{0,1,1,0},{0,0,0,1},{0,0,0,1},{0,0,0,0}}','{{0,1,1,0},{0,0,0,1},{0,0,0,1},{1,0,0,0}}']], output:'no complete order\nacyclic=0 emitted=0' },
        { edits: [['{{0,1,1,0},{0,0,0,1},{0,0,0,1},{0,0,0,0}}','{{0,1,0,0},{1,0,0,0},{0,0,0,1},{0,0,0,0}}']], output:'no complete order\nacyclic=0 emitted=2' },
        { edits: [['{{0,1,1,0},{0,0,0,1},{0,0,0,1},{0,0,0,0}}','{{1,1,1,0},{0,0,0,1},{0,0,0,1},{0,0,0,0}}']], output:'no complete order\nacyclic=0 emitted=0' },
        { edits: [['{{0,1,1,0},{0,0,0,1},{0,0,0,1},{0,0,0,0}}','{{0}}']], output:'order: 0 1 2 3\nacyclic=1 emitted=4' },
        { edits: [['  if (head == V) {', '  if (head == V) {\n    int position[V], valid=1;\n    for(int v=0;v<V;++v)position[v]=-1;\n    for(size_t i=0;i<head;++i) { int v=queue[i]; if(v<0||v>=V||position[v]!=-1)valid=0; else position[v]=(int)i; }\n    for(int u=0;u<V;++u)for(int v=0;v<V;++v)if(edges[u][v] && position[u]>=position[v])valid=0;\n    printf("valid_order=%d\\n",valid);']], output:'valid_order=1\norder: 0 1 2 3\nacyclic=1 emitted=4' }
      ],
      5: [
        { edits: [['{{0},{true,1},{true,5},{0}}','{{0},{true,6},{true,5},{0}}']], output:'distances=0,6,5,6' },
        { restoreBefore: true, edits: [['{true,7}', '{0}'], ['{{0},{0},{0},{true,1}}','{{0},{0},{0},{0}}']], output:'distances=0,1,3,unreachable' },
        { restoreBefore: true, edits: [['{{0},{true,1},{true,5},{0}}','{{0},{true,0},{true,5},{0}}']], output:'distances=0,0,2,3' },
        { restoreBefore: true, edits: [['{{0},{true,1},{true,5},{0}}','{{0},{true,-1},{true,5},{0}}']], output:'rejected' },
        { restoreBefore: true, edits: [['{{0},{true,1},{true,5},{0}}','{{0},{true,1001},{true,5},{0}}']], output:'rejected' },
        { restoreBefore: true, edits: [['distances(edges, 0, dist)','distances(edges, -1, dist)']], output:'rejected' }
      ],
      6: [
        { edits: [['{{0},{true,1},{true,5},{0}}','{{0},{true,6},{true,5},{0}}']], output:'distances=0,6,5,6\ncost=6 reverse_path=3,2,0\nprocessed=4 stale=0 inspections=5' },
        { restoreBefore: true, edits: [['{true,7}', '{0}'], ['{{0},{0},{0},{true,1}}','{{0},{0},{0},{0}}']], output:'distances=0,1,3,unreachable\nunreachable\nprocessed=3 stale=1 inspections=3' },
        { restoreBefore: true, edits: [['target = 3','target = 0']], output:'distances=0,1,3,4\ncost=0 reverse_path=0\nprocessed=4 stale=2 inspections=5' },
        { restoreBefore: true, edits: [['{{0},{true,1},{true,5},{0}}','{{0},{true,0},{true,5},{0}}']], output:'distances=0,0,2,3\ncost=3 reverse_path=3,2,1,0\nprocessed=4 stale=2 inspections=5' },
        { restoreBefore: true, edits: [['{{0},{true,1},{true,5},{0}}','{{0},{true,-1},{true,5},{0}}']], output:'rejected' },
        { restoreBefore: true, edits: [['target = 3','target = 4']], output:'rejected' },
        { restoreBefore: true, edits: [['Pending a[32]','Pending a[1]'],['q->n == 32','q->n == 1']], output:'rejected' }
      ]
    },
    models: {
      2: [
        [12,['0','0 / 1','0, −1, −1, −1',''],''],[16,['','1 / 1','0, −1, −1, −1','0'],'bfs: 0'],
        [20,['1','1 / 2','0, 1, −1, −1','0'],'bfs: 0'],[20,['1, 2','1 / 3','0, 1, 1, −1','0'],'bfs: 0'],
        [16,['2','2 / 3','0, 1, 1, −1','0, 1'],'bfs: 0 1'],
        [20,['2, 3','2 / 4','0, 1, 1, 2','0, 1'],'bfs: 0 1'],[16,['3','3 / 4','0, 1, 1, 2','0, 1, 2'],'bfs: 0 1 2'],
        [16,['','4 / 4','0, 1, 1, 2','0, 1, 2, 3'],'bfs: 0 1 2 3']
      ],
      4: [
        [13,['0','0,1,1,2',''],''],[15,['','0,1,1,2','0'],''],[17,['1,2','0,0,0,2','0'],''],
        [15,['2','0,0,0,1','0,1'],''],[17,['3','0,0,0,0','0,1,2'],''],
        [15,['','0,0,0,0','0,1,2,3'],''],[24,['','0,0,0,0','0,1,2,3'],'order: 0 1 2 3\nacyclic=1 emitted=4']
      ],
      5: [
        [30,['','0,∞,∞,∞',''],''],[36,['0','0,∞,∞,∞','0'],''],[42,['0','0,1,5,∞','0'],''],
        [42,['0,1','0,1,3,8','1'],''],[42,['0,1,2','0,1,3,4','2'],''],
        [36,['0,1,2,3','0,1,3,4','3'],''],[58,['0,1,2,3','0,1,3,4',''],'distances=0,1,3,4']
      ],
      6: [
        [86,['0:0','0,∞,∞,∞','−,−,−,−'],''],[100,['1:1, 2:5','0,1,5,∞','−,0,0,−'],''],
        [100,['2:3, 2:5, 3:8','0,1,3,8','−,0,1,1'],''],[100,['3:4, 2:5, 3:8','0,1,3,4','−,0,1,2'],''],
        [90,['2:5, 3:8','0,1,3,4','−,0,1,2'],''],[89,['3:8','0,1,3,4','−,0,1,2'],''],
        [89,['','0,1,3,4','−,0,1,2'],''],[137,['','0,1,3,4','−,0,1,2'],'distances=0,1,3,4\ncost=4 reverse_path=3,2,1,0\nprocessed=4 stale=2 inspections=5']
      ]
    },
    tables: { 1: ['0–1','0–2','2–3'] }
  },
  'database-foundations': {
    practices: [],
    databaseWorkshop: true,
    starters: [
      '1 | Ada | 90','position=1 id=2','inserted=1 duplicate=1 second_ok=0 rows=1\n1 | Ada | 90',
      'inserted\n1 | Ada | 90\nunknown command','acceptance: insert duplicate preserve passed'
    ],
    variants: {
      1: [
        { edits: [['{1, "Ada", 90}', '{1, "Ada", 95}']], output:'1 | Ada | 95' },
        { edits: [['  display(&t);','  Status duplicate = insert_row(&t,(Row){1,"Other",10});\n  printf("duplicate=%d\\n",duplicate==DUPLICATE);\n  display(&t);']], output:'duplicate=1\n1 | Ada | 90' }
      ],
      2: [
        { edits: [['  if (insert_row(&t, (Row){1, "Ada", 90}) != OK) return 1;\n  if (insert_row(&t, (Row){2, "Grace", 80}) != OK) return 1;',
          '  if (insert_row(&t, (Row){2, "Grace", 80}) != OK) return 1;\n  if (insert_row(&t, (Row){1, "Ada", 90}) != OK) return 1;']], output:'position=0 id=2' },
        { edits: [['find_row(&t, 2)','find_row(&t, 9)']], output:'missing' }
      ],
      3: [
        { edits: [['{1, "Other", 0}','{2, "Other", 0}']], output:'inserted=1 duplicate=0 second_ok=1 rows=2\n1 | Ada | 90\n2 | Other | 0' },
        { edits: [['{1, "Other", 0}','{1, "", 0}'],['  display(&t);','  printf("invalid=%d\\n",again==INVALID);\n  display(&t);']], output:'inserted=1 duplicate=0 second_ok=0 rows=1\ninvalid=1\n1 | Ada | 90' }
      ],
      4: [
        { input:'insert-demo\nselect\nwat\nselect\n', output:'inserted\n1 | Ada | 90\nunknown command\n1 | Ada | 90' },
        { input:'insert-demo\n'+'x'.repeat(64)+'select\nselect\n', output:'inserted\nline too long\n1 | Ada | 90' },
        { input:'insert-demo\n'+'x'.repeat(63)+'\nselect', output:'inserted\nunknown command\n1 | Ada | 90' },
        { input:'insert-demo\nselect', output:'inserted\n1 | Ada | 90' },
        { input:'insert-demo\r\nselect\r\n', normalizedInput:'insert-demo\nselect\n', output:'inserted\n1 | Ada | 90' }
      ],
      5: [
        { edits: [['{1, "Other", 0}','{1, "Grace", 0}']], output:'acceptance: insert duplicate preserve passed' },
        { edits: [['t.rows[i].score != 90','t.rows[i].score != 95']], error:/FAIL retained row/ }
      ]
    },
    models: {
      2: [
        [35,['0: 1 | Ada | 90','',''],''],[36,['0: 1 | Ada | 90; 1: 2 | Grace | 80','',''],''],
        [19,['0: 1 | Ada | 90; 1: 2 | Grace | 80','2','0'],''],[19,['0: 1 | Ada | 90; 1: 2 | Grace | 80','2','1'],''],
        [39,['0: 1 | Ada | 90; 1: 2 | Grace | 80','2','1'],'position=1 id=2']
      ],
      3: [
        [40,['0','',''],''],[30,['1','1 | Ada | 90','OK'],''],[26,['1','1 | Ada | 90','DUPLICATE'],''],
        [45,['1','1 | Ada | 90','second_ok=0'],'inserted=1 duplicate=1 second_ok=0 rows=1\n1 | Ada | 90']
      ]
    },
    tables: { 1: ['id','name','score'],4:['insert-demo','select','Other line'] }
  },
  tables: {
    practices: ['query'],
    tablesWorkshop: true,
    starters: [
      'count=1 stored=Ada source=Xda','2 | Grace | 80\n1 | Ada | 90\nmissing=1',
      'duplicate=1 full=1 extra_ok=0 count=8 extra_present=0 reject_preserved=1',
      '2 | Grace | 99\nmissing=1 count=1','2 | Grace | 88\ntable contract passed'
    ],
    variants: {
      1: [
        { edits: [["source.name[0] = 'X'","source.name[0] = 'E'"]], output:'count=1 stored=Ada source=Eda' },
        { edits: [["source.name[0] = 'X'","source.name[0] = 'E'"],['  return 0;', '  source.id=9;source.score=0;\n  printf("stored_id=%" PRIu32 " stored_score=%" PRIu32 "\\n",t.rows[0].id,t.rows[0].score);\n  return 0;']], output:'count=1 stored=Ada source=Eda\nstored_id=7 stored_score=95' }
      ],
      2: [
        { edits: [['find_row(&t, 99)','find_row(&t, 1)']], output:'2 | Grace | 80\n1 | Ada | 90\nmissing=0\nposition=1 id=1 name=Ada' },
        { edits: [['find_row(&t, 99)','find_row(&t, 2)']], output:'2 | Grace | 80\n1 | Ada | 90\nmissing=0\nposition=0 id=2 name=Grace' },
        { edits: [['  if (insert_row(&t, (Row){2, "Grace", 80}) != OK) return 1;\n',''],['  if (insert_row(&t, (Row){1, "Ada", 90}) != OK) return 1;\n','']], output:'missing=1' }
      ],
      3: [
        { edits: [['i <= TABLE_CAP','i <= TABLE_CAP - 1']], output:'duplicate=1 full=0 extra_ok=1 count=8 extra_present=1 reject_preserved=1' },
        { edits: [['\n  return 0;\n}', '\n  before=t; Status invalid=insert_row(&t,(Row){1,"",0});\n  printf("invalid=%d unchanged=%d\\n",invalid==INVALID,same_rows(&t,&before));\n  return 0;\n}']], output:'duplicate=1 full=1 extra_ok=0 count=8 extra_present=0 reject_preserved=1\ninvalid=1 unchanged=1' }
      ],
      4: [
        { edits: [['if (delete_row(&t, 1) != OK)','if (delete_row(&t, 2) != OK)']], output:'1 | Ada | 90\nmissing=0 count=0' },
        { restoreBefore:true, edits: [['  if (update_score(&t, 2, 99)', '  Status missing=update_score(&t,9,0);\n  printf("missing_update=%d\\n",missing==MISSING); display(&t);\n  if (update_score(&t, 2, 99)']], output:'missing_update=1\n1 | Ada | 90\n2 | Grace | 80\n2 | Grace | 99\nmissing=1 count=1' },
        { restoreBefore:true, edits: [['  return 0;', '  Status last=delete_row(&t,2);\n  printf("last_ok=%d count=%zu\\n",last==OK,t.count);\n  return 0;']], output:'2 | Grace | 99\nmissing=1 count=1\nlast_ok=1 count=0' }
      ],
      5: [
        { edits: [['update_score(&t, 2, 88)','update_score(&t, 2, 95)']], error:/FAIL update state/ },
        { restoreBefore:true, edits: [['update_score(&t, 2, 88)','update_score(&t, 2, 95)'],['before.rows[1].score = 88','before.rows[1].score = 95'],['t.rows[i].score != 88','t.rows[i].score != 95']], output:'2 | Grace | 95\ntable contract passed' },
        { edits: [['{2, "Other", 0}','{2, "Different", 7}']], output:'2 | Grace | 88\ntable contract passed' }
      ]
    },
    models: {
      4: [
        [57,['1 | Ada | 90','spare','1'],''],[58,['1 | Ada | 90','2 | Grace | 80','2'],''],
        [37,['1 | Ada | 90','2 | Grace | 99','2'],''],[45,['2 | Grace | 99','2 | Grace | 99 (temporary)','2'],''],
        [46,['2 | Grace | 99','spare','1'],''],[61,['2 | Grace | 99','spare','1'],'2 | Grace | 99'],
        [63,['2 | Grace | 99','spare','1'],'2 | Grace | 99\nmissing=1 count=1']
      ]
    },
    tables: { 3: ['Invalid row','Valid existing ID','Valid new ID, full table','Valid new ID, spare capacity'] }
  },
  parsing: {
    practices: [],
    parsingWorkshop: true,
    starters: [
      '[0,6) WORD(SELECT)\n[7,8) STAR\n[9,13) WORD(FROM)\n[14,20) WORD(people)\n[20,21) SEMI\n[21,21) END\nwords=3 numbers=0 strings=0 punctuation=2',
      "string=[Ada Lovelace] bytes=12\nstring=[O'Brien] bytes=7\nunterminated=1",
      'valid=1 second_rejected=1 trailing=1\nretained_insert=1 id=1 name=Ada score=90',
      'select=1 filtered=1 id=7\ninsert=1 id=1 name=Ada score=90',
      'accepted\nschema expected=valid kind, positive inserted ID and terminated nonempty name\ngrammar offset=39 expected=RP\nrows=1 first=2 | Grace | 80'
    ],
    variants: {
      1: [
        { edits: [['SELECT * FROM people;', 'SELECT * FROM people WHERE id = 7;']], output:'[0,6) WORD(SELECT)\n[7,8) STAR\n[9,13) WORD(FROM)\n[14,20) WORD(people)\n[21,26) WORD(WHERE)\n[27,29) WORD(id)\n[30,31) EQUAL\n[32,33) NUMBER(7)\n[33,34) SEMI\n[34,34) END\nwords=5 numbers=1 strings=0 punctuation=3' },
        { restoreBefore:true, edits: [['SELECT * FROM people;', 'abcdefghijklmnopqrstuvwxyzABCDE']], output:'[0,31) WORD(abcdefghijklmnopqrstuvwxyzABCDE)\n[31,31) END\nwords=1 numbers=0 strings=0 punctuation=0' },
        { restoreBefore:true, edits: [['SELECT * FROM people;', 'abcdefghijklmnopqrstuvwxyzABCDEF']], output:'[0,31) BAD\nwords=0 numbers=0 strings=0 punctuation=0' },
        { restoreBefore:true, edits: [['SELECT * FROM people;', '4294967295']], output:'[0,10) NUMBER(4294967295)\n[10,10) END\nwords=0 numbers=1 strings=0 punctuation=0' },
        { restoreBefore:true, edits: [['SELECT * FROM people;', '4294967296']], output:'[0,9) BAD\nwords=0 numbers=0 strings=0 punctuation=0' },
        { restoreBefore:true, edits: [['SELECT * FROM people;', '?']], output:'[0,1) BAD\nwords=0 numbers=0 strings=0 punctuation=0' }
      ],
      2: [
        { edits: [["'Ada Lovelace'", "''"]], output:"string=[] bytes=0\nstring=[O'Brien] bytes=7\nunterminated=1" },
        { restoreBefore:true, edits: [["'Ada Lovelace'", "'abcdefghijklmnopqrstuvwxyzABCDE'"]], output:"string=[abcdefghijklmnopqrstuvwxyzABCDE] bytes=31\nstring=[O'Brien] bytes=7\nunterminated=1" },
        { restoreBefore:true, edits: [["'Ada Lovelace'", "'abcdefghijklmnopqrstuvwxyzABCDEF'"]], output:'BAD\nunterminated=1' },
        { restoreBefore:true, edits: [["'Ada Lovelace'", "'abcdefghijklmnopqrstuvwxyzABCD'''"]], output:"string=[abcdefghijklmnopqrstuvwxyzABCD'] bytes=31\nstring=[O'Brien] bytes=7\nunterminated=1" }
      ],
      3: [
        { edits: [['"SELECT * FROM people", &s', '"SELECT * FROM people;", &s']], output:'valid=1 second_rejected=0 trailing=1\nretained_insert=0 id=0 name= score=0' },
        { restoreBefore:true, edits: [['90);", &s', '90); \\t", &s']], output:'valid=1 second_rejected=1 trailing=1\nretained_insert=1 id=1 name=Ada score=90' }
      ],
      4: [
        { edits: [['id = 7', 'id = 3']], output:'select=1 filtered=1 id=3\ninsert=1 id=1 name=Ada score=90' },
        { edits: [[' WHERE id = 7', '']], output:'select=1 filtered=0 id=0\ninsert=1 id=1 name=Ada score=90' },
        { restoreBefore:true, edits: [['id = 7', 'id = 0'], ["'Ada'", "'O''Brien'"]], output:"select=1 filtered=1 id=0\ninsert=1 id=1 name=O'Brien score=90" }
      ],
      5: [
        { edits: [["(0, 'Ada', 90)", "(1, 'Ada', 90)"]], output:'accepted\naccepted\ngrammar offset=39 expected=RP\nrows=2 first=2 | Grace | 80' },
        { restoreBefore:true, edits: [["(0, 'Ada', 90)", "(1, '', 90)"]], output:'accepted\nschema expected=valid kind, positive inserted ID and terminated nonempty name\ngrammar offset=39 expected=RP\nrows=1 first=2 | Grace | 80' },
        { restoreBefore:true, edits: [["(0, 'Ada', 90)", "(4294967296, 'Ada', 90)"]], output:'accepted\nlexical offset=27 expected=NUMBER\ngrammar offset=39 expected=RP\nrows=1 first=2 | Grace | 80' },
        { restoreBefore:true, edits: [["(0, 'Ada', 90)", "(2, 'Ada', 90)"]], output:'accepted\nexecution expected=new key\ngrammar offset=39 expected=RP\nrows=1 first=2 | Grace | 80' }
      ]
    },
    tables: {4:['INSERT','SELECT without WHERE','SELECT with WHERE'],5:['Grace, ID 2','Ada, ID 0','Missing )']}
  },
  execution: {
    practices: [],
    executionWorkshop: true,
    starters: [
      '1 | Ada | 90\n2 | Grace | 80\n3 | Ken | 90\nexamined=3 emitted=3',
      'Ada\nKen\nexamined=3 matched=2',
      '1 | Ada\n2 | Grace\n3 | Ken',
      'result:\nGrace 80\nAda 90\nstored:\n3 | Ken | 90\n1 | Ada | 90\n2 | Grace | 80',
      'count=3 sum=260 average=86.67',
      'matched=0\n1 | Ada | 90\nmatched=1\nrows=1'
    ],
    variants: {
      1: [
        { edits: [['  if (insert_row(&t, (Row){1, "Ada", 90}) != OK) return 1;\n  if (insert_row(&t, (Row){2, "Grace", 80}) != OK) return 1;\n  if (insert_row(&t, (Row){3, "Ken", 90}) != OK) return 1;', '  if (insert_row(&t, (Row){3, "Ken", 90}) != OK) return 1;\n  if (insert_row(&t, (Row){2, "Grace", 80}) != OK) return 1;\n  if (insert_row(&t, (Row){1, "Ada", 90}) != OK) return 1;']], output:'3 | Ken | 90\n2 | Grace | 80\n1 | Ada | 90\nexamined=3 emitted=3' },
        { restoreBefore:true, edits: [['  if (insert_row(&t, (Row){1, "Ada", 90}) != OK) return 1;\n',''],['  if (insert_row(&t, (Row){2, "Grace", 80}) != OK) return 1;\n',''],['  if (insert_row(&t, (Row){3, "Ken", 90}) != OK) return 1;\n','']], output:'examined=0 emitted=0' },
        { restoreBefore:true, edits: [['  if (insert_row(&t, (Row){3, "Ken", 90}) != OK) return 1;', '  if (insert_row(&t, (Row){3, "Ken", 90}) != OK) return 1;\n  for (uint32_t id=4; id<=8; ++id) if (insert_row(&t,(Row){id,"Extra",id})!=OK) return 1;']], output:'1 | Ada | 90\n2 | Grace | 80\n3 | Ken | 90\n4 | Extra | 4\n5 | Extra | 5\n6 | Extra | 6\n7 | Extra | 7\n8 | Extra | 8\nexamined=8 emitted=8' }
      ],
      2: [
        { edits: [['threshold = 90','threshold = 80']], output:'Ada\nGrace\nKen\nexamined=3 matched=3' },
        { edits: [['threshold = 90','threshold = 91']], output:'examined=3 matched=0' },
        { restoreBefore:true, edits: [['  if (insert_row(&t, (Row){1, "Ada", 90}) != OK) return 1;\n',''],['  if (insert_row(&t, (Row){2, "Grace", 80}) != OK) return 1;\n',''],['  if (insert_row(&t, (Row){3, "Ken", 90}) != OK) return 1;\n','']], output:'examined=0 matched=0' }
      ],
      3: [
        { edits: [['t.rows[i].id, t.rows[i].name','t.rows[i].score, t.rows[i].name']], output:'90 | Ada\n80 | Grace\n90 | Ken' },
        { edits: [['t.rows[i].id, t.rows[i].name','t.rows[i].score, t.rows[i].name'],['  return 0;','  display(&t);\n  return 0;']], output:'90 | Ada\n80 | Grace\n90 | Ken\n1 | Ada | 90\n2 | Grace | 80\n3 | Ken | 90' },
        { restoreBefore:true, edits: [['printf("%" PRIu32 " | %s\\n", t.rows[i].id, t.rows[i].name);','printf("%" PRIu32 "\\n", t.rows[i].score);']], output:'90\n80\n90' }
      ],
      4: [
        { edits: [['limit = 2','limit = 3']], output:'result:\nGrace 80\nAda 90\nKen 90\nstored:\n3 | Ken | 90\n1 | Ada | 90\n2 | Grace | 80' },
        { restoreBefore:true, edits: [['limit = 2','limit = 0']], output:'result:\nstored:\n3 | Ken | 90\n1 | Ada | 90\n2 | Grace | 80' },
        { restoreBefore:true, edits: [['limit = 2','limit = 4']], output:'result:\nGrace 80\nAda 90\nKen 90\nstored:\n3 | Ken | 90\n1 | Ada | 90\n2 | Grace | 80' },
        { restoreBefore:true, edits: [['qsort(result, t.count','qsort(result, limit']], output:'result:\nAda 90\nKen 90\nstored:\n3 | Ken | 90\n1 | Ada | 90\n2 | Grace | 80' }
      ],
      5: [
        { edits: [['"Ken", 90','"Ken", 100']], output:'count=3 sum=270 average=90.00' },
        { restoreBefore:true, edits: [['  if (insert_row(&t, (Row){1, "Ada", 90}) != OK) return 1;\n',''],['  if (insert_row(&t, (Row){2, "Grace", 80}) != OK) return 1;\n',''],['  if (insert_row(&t, (Row){3, "Ken", 90}) != OK) return 1;\n','']], output:'count=0 sum=0 average=0.00' },
        { restoreBefore:true, edits: [['"Ada", 90','"Ada", UINT32_MAX'],['"Grace", 80','"Grace", UINT32_MAX'],['"Ken", 90','"Ken", UINT32_MAX']], output:'count=3 sum=12884901885 average=4294967295.00' }
      ],
      6: [
        { edits: [['id = 1;','id = 2;']], output:'matched=0\nmatched=0\nrows=1' },
        { restoreBefore:true, edits: [['"SELECT * FROM people WHERE id = 1;"','"INSERT INTO people VALUES (1, \'Other\', 9);",\n                       "SELECT * FROM people WHERE id = 1;"']], output:'matched=0\nexecution expected=new key\n1 | Ada | 90\nmatched=1\nrows=1' },
        { restoreBefore:true, edits: [['"SELECT * FROM people WHERE id = 1;"','"INSERT INTO people VALUES (0, \'Other\', 9);",\n                       "SELECT * FROM people WHERE id = 1;"']], output:'matched=0\nschema expected=valid kind, positive inserted ID and terminated nonempty name\n1 | Ada | 90\nmatched=1\nrows=1' },
        { restoreBefore:true, edits: [['"SELECT * FROM people WHERE id = 1;"','"INSERT INTO people VALUES (2, \'Other\', 9;",\n                       "SELECT * FROM people WHERE id = 1;"']], output:'matched=0\ngrammar offset=40 expected=RP\n1 | Ada | 90\nmatched=1\nrows=1' }
      ]
    },
    tables: {2:['Ada','Grace','Ken'],3:['1 | Ada | 90','2 | Grace | 80','3 | Ken | 90'],4:['0','1','2'],5:['90 (Ada)','80 (Grace)','90 (Ken)'],6:['INSERT','SELECT WHERE id=1']}
  },
  persistence: {
    practices: [],
    persistenceNative: true,
    starters: ['version=1 record_bytes=40 rows=2 reserved=0',
      'id_bytes=1,2,0,0 row=513:Ada:90',null,null,
      'exported=1 imported=1 rows=2 equal=1',null],
    variants: {
      1: [{ edits:[['1, 40, 2, 0','1, 40, 3, 0']],output:'version=1 record_bytes=40 rows=3 reserved=0' }],
      2: [
        { edits:[['{513, "Ada", 90}','{258, "Ada", 90}']], output:'id_bytes=2,1,0,0 row=258:Ada:90' },
        { restoreBefore:true, edits:[['  return 0;', '  for (size_t i=0; i<ROW_BYTES; ++i) printf("%02x ", (unsigned)bytes[i]);\n  puts("");\n  return 0;']], output:'id_bytes=1,2,0,0 row=513:Ada:90\n01 02 00 00 41 64 61 '+Array(29).fill('00').join(' ')+' 5a 00 00 00' }
      ],
      5: [{ edits:[['{1,"Ada",90}','{1,"Ada",95}']],output:'exported=1 imported=1 rows=2 equal=1' }]
    }
  },
  pages: {
    practices: [],
    pageWorkshop: true,
    starters: [
      'slot=0 offset=61 length=3 text=Ada',
      'lengths=1,5 used=6 free_end=58',
      'slot=1 before=58 offset=58 text=Ken',
      'before allocated=8 live=5 free=56\nlive_bytes=5 surviving_slot=1 offset=59 free=59 text=Grace slots=2',
      'modeled_reads=3 modeled_writes=0 cached1=1',
      'slot0 deleted [61,61)\nslot1 live [58,61)\nfree=[0,58) allocated=6 live=3\nallocated bytes: 4b 65 6e 41 64 61'
    ],
    variants: {
      1: [{ edits:[['name[]="Ada"','name[]="Grace"']], output:'slot=0 offset=59 length=5 text=Grace' }],
      2: [{ edits:[['second[]="Grace"','second[]="Go"']], output:'lengths=1,2 used=3 free_end=61' }],
      3: [
        { edits:[['  size_t before=p.offset[b];','  size_t before=p.offset[b];\n  if (!page_delete(&p,a) || !compact(&p)) return 1;']],output:'slot=1 before=58 offset=61 text=Ken' },
        { edits:[['  size_t before=p.offset[b];','  size_t before=p.offset[b];\n  if (!page_delete(&p,a) || !compact(&p)) return 1;'],['  return 0;','  const unsigned char *kept=second; size_t kept_n=99;\n  bool rejected=!page_read(&p,a,&kept,&kept_n);\n  printf("deleted_rejected=%d preserved=%d\\n",rejected,kept==second&&kept_n==99);\n  return 0;']],output:'slot=1 before=58 offset=61 text=Ken\ndeleted_rejected=1 preserved=1' }
      ],
      4: [{ edits:[['second[]="Grace"','second[]="Ken"']], output:'before allocated=6 live=3 free=58\nlive_bytes=3 surviving_slot=1 offset=61 free=61 text=Ken slots=2' }],
      5: [
        { edits:[['fetch(&c,3)','fetch(&c,2)']],output:'modeled_reads=2 modeled_writes=0 cached1=1' },
        { restoreBefore:true, edits:[['  if (!fetch(&c,2)) return 1;','  if (!fetch(&c,2)) return 1;\n  if (!cache_write(&c,2,77)) return 1;']],output:'modeled_reads=3 modeled_writes=1 cached1=1' },
        { edits:[['  if (!fetch(&c,2)) return 1;','  if (!fetch(&c,2)) return 1;\n  if (!cache_write(&c,2,77)) return 1;'],['  return 0;','  Frame *reload=fetch(&c,2); if (!reload) return 1;\n  printf("reloaded=%d\\n",reload->value);\n  return 0;']],output:'modeled_reads=3 modeled_writes=1 cached1=1\nreloaded=77' }
      ],
      6: [
        { edits:[[' || !page_delete(&p,a)','']],output:'slot0 live [61,64)\nslot1 live [58,61)\nfree=[0,58) allocated=6 live=6\nallocated bytes: 4b 65 6e 41 64 61' },
        { restoreBefore:true, edits:[['  return !inspect(&p);','  p.count=MAX_SLOTS+1;\n  (void)inspect(&p);\n  return 0;']],output:'invalid page' }
      ]
    },
    tables:{1:['[0,61)','[61,64)','slot 0'],2:['Fixed width of 5 bytes','Variable width'],4:['After both inserts','After deleting Ada','After compaction'],5:['1','2','1','3']},
    afterPredictionFigures:{3:'slots'}
  },
  'bplus-trees': {
    practices: [],
    bplusWorkshop: true,
    starters: [
      'root_children=3 leaf_capacity=4 splits=2\nleaf0: 1 2\nleaf1: 3 4\nleaf2: 5 6 7',
      'leaf0 min=1 count=2\nleaf1 min=3 count=2\nleaf2 min=5 count=3\nroute5=2 route4=1 route0=0',
      'found=1 value=60 missing=1 retained=1',
      'leaves=2 left=2 right=3 boundary=3\nleaf0: 1 2\nleaf1: 3 4 5',
      'keys=2 3 4 5 6 7\nvalues=20 30 40 50 60 70\ncount=6',
      'start:\nleaf0: 1 2\nleaf1: 3 4 5\nafter delete 1:\nleaf0: 2 3\nleaf1: 4 5\nafter delete 2:\nleaf0: 3 4 5\nleaves=1 remaining=3 4 5'
    ],
    variants: {
      1: [
        { edits:[['key<=7','key<=5']],output:'root_children=2 leaf_capacity=4 splits=1\nleaf0: 1 2\nleaf1: 3 4 5' },
        { restoreBefore:true, edits:[['key<=7','key<=18']],output:'root_children=8 leaf_capacity=4 splits=7\nleaf0: 1 2\nleaf1: 3 4\nleaf2: 5 6\nleaf3: 7 8\nleaf4: 9 10\nleaf5: 11 12\nleaf6: 13 14\nleaf7: 15 16 17 18' }
      ],
      2: [
        { edits:[['key<=7','key<=6']],output:'leaf0 min=1 count=2\nleaf1 min=3 count=4\nroute5=1 route4=1 route0=0' },
        { restoreBefore:true, edits:[['route5=','route3='],['route(&t,5)','route(&t,3)']],output:'leaf0 min=1 count=2\nleaf1 min=3 count=2\nleaf2 min=5 count=3\nroute3=1 route4=1 route0=0' },
        { restoreBefore:true, edits:[['key<=7','key<=0']],output:'leaf0 empty\nroute5=0 route4=0 route0=0' }
      ],
      3: [
        { edits:[['tree_find(&t,6,&value)','tree_find(&t,3,&value)']],output:'found=1 value=30 missing=1 retained=1' },
        { restoreBefore:true, edits:[['tree_find(&t,6,&value)','tree_find(&t,0,&value)']],output:'found=0 value=-1 missing=1 retained=1' },
        { restoreBefore:true, edits:[['tree_find(&t,6,&value)','tree_find(&t,1,&value)']],output:'found=1 value=10 missing=1 retained=1' },
        { restoreBefore:true, edits:[['tree_find(&t,6,&value)','tree_find(&t,7,&value)']],output:'found=1 value=70 missing=1 retained=1' },
        { restoreBefore:true, edits:[['tree_find(&t,6,&value)','tree_find(&t,99,&value)']],output:'found=0 value=-1 missing=1 retained=1' },
        { restoreBefore:true, edits:[['key<=7','key<=0']],output:'found=0 value=-1 missing=1 retained=1' }
      ],
      4: [
        { edits:[['key<=5','key<=6']],output:'leaves=2 left=2 right=4 boundary=3\nleaf0: 1 2\nleaf1: 3 4 5 6' },
        { restoreBefore:true, edits:[['  for (int key=1; key<=5; ++key)\n    if (!tree_put(&t,key,key*10)) return 1;','  int keys[]={1,3,4,5,2};\n  for (size_t i=0;i<5;++i) if (!tree_put(&t,keys[i],keys[i]*10)) return 1;']],output:'leaves=2 left=2 right=3 boundary=3\nleaf0: 1 2\nleaf1: 3 4 5' },
        { restoreBefore:true, edits:[['key<=5','key<=4']],output:'no split' }
      ],
      5: [
        { edits:[['tree_range(&t,2,8)','tree_range(&t,3,6)']],output:'keys=3 4 5\nvalues=30 40 50\ncount=3' },
        ...['5,5','8,2','-2,0','8,10'].map(bounds=>({restoreBefore:true,edits:[['tree_range(&t,2,8)','tree_range(&t,'+bounds+')']],output:'keys=\nvalues=\ncount=0'}))
      ],
      6: [
        { edits:[['  if (!tree_erase(&t,2) || !tree_valid(&t)) return 1;\n  puts("after delete 2:"); print_leaves(&t);\n','']],output:'start:\nleaf0: 1 2\nleaf1: 3 4 5\nafter delete 1:\nleaf0: 2 3\nleaf1: 4 5\nleaves=2 remaining=2 3 4 5' }
      ]
    },
    tables:{1:['0','1','2'],5:['0','1','2']},
    afterPredictionFigures:{2:'root-routing',4:'bplus-split',6:'leaf-repair'}
  },
  planning: {
    practices: [],
    planningWorkshop: true,
    starters: [
      'narrow=index narrow_index_pages=4 wide=scan wide_index_pages=101 scan_pages=100',
      'selectivity=0.01 percentage=1.00 expected_rows=10\nuniform_estimate=1.60 observed=4\njoint_independent=0.3125 joint_actual=0.5000',
      'keys=4 6\nstart=2 search_comparisons=3 inspected=2 emitted=2',
      'PLAN index estimated_matches=2 estimated_pages=5 scan_estimate=100 index_estimate=5',
      'scan keys=7 8\nrows=8 predicate_tests=8 index_comparisons=0 emitted=2 requests=8 hits=6 modeled_reads=2\nindex keys=7 8\nrows=2 predicate_tests=0 index_comparisons=3 emitted=2 requests=2 hits=1 modeled_reads=1\nsame=1',
      'Ada 20\nAda 30\nGrace 50\npairs=6 matches=3 index_probes=8 build_comparisons=3 equal=1'
    ],
    variants: {
      1: [
        { edits:[['wide_matches=98','wide_matches=20']], output:'narrow=index narrow_index_pages=4 wide=index wide_index_pages=23 scan_pages=100' },
        ...[[96,'index',99],[97,'scan',100],[98,'scan',101]].map(([n,plan,cost])=>({restoreBefore:true,edits:[['wide_matches=98','wide_matches='+n]],output:'narrow=index narrow_index_pages=4 wide='+plan+' wide_index_pages='+cost+' scan_pages=100'})),
        { restoreBefore:true, edits:[['.data_pages=wide_matches','.data_pages=10']],output:'narrow=index narrow_index_pages=4 wide=index wide_index_pages=13 scan_pages=100' },
        { restoreBefore:true, edits:[['.index_levels=3,.matches=wide_matches','.index_levels=SIZE_MAX,.matches=wide_matches']],output:'invalid estimate' },
        { restoreBefore:true, edits:[['.data_pages=wide_matches','.data_pages=0']],output:'invalid estimate' },
        { restoreBefore:true, edits:[['wide_matches=98','wide_matches=0']],output:'narrow=index narrow_index_pages=4 wide=index wide_index_pages=3 scan_pages=100' }
      ],
      2: [
        { edits:[['matches=10','matches=100']], output:'selectivity=0.10 percentage=10.00 expected_rows=100\nuniform_estimate=1.60 observed=4\njoint_independent=0.3125 joint_actual=0.5000' },
        { restoreBefore:true, edits:[['rows=1000,matches=10','rows=0,matches=0']],output:'selectivity=0.00 percentage=0.00 expected_rows=0\nuniform_estimate=1.60 observed=4\njoint_independent=0.3125 joint_actual=0.5000' },
        { restoreBefore:true, edits:[['matches=10','matches=1001']],output:'invalid estimate' }
      ],
      3: [
        { edits:[['lower=4','lower=5']],output:'keys=6 8\nstart=3 search_comparisons=3 inspected=2 emitted=2' },
        { restoreBefore:true, edits:[['limit=2','limit=1']],output:'keys=4\nstart=2 search_comparisons=3 inspected=1 emitted=1' },
        { restoreBefore:true, edits:[['limit=2','limit=0']],output:'keys=\nstart=2 search_comparisons=3 inspected=0 emitted=0' },
        { restoreBefore:true, edits:[['reject_key=-1','reject_key=4']],output:'keys=6 8\nstart=2 search_comparisons=3 inspected=3 emitted=2' },
        { restoreBefore:true, edits:[['upper=9','upper=lower']],output:'keys=\nstart=2 search_comparisons=3 inspected=0 emitted=0' },
        { restoreBefore:true, edits:[['lower=4','lower=11']],output:'keys=\nstart=6 search_comparisons=2 inspected=0 emitted=0' }
      ],
      4: [
        { edits:[['matches=2','matches=99']],output:'PLAN scan estimated_matches=99 estimated_pages=100 scan_estimate=100 index_estimate=102' },
        { restoreBefore:true, edits:[['matches=2','matches=97']],output:'PLAN scan estimated_matches=97 estimated_pages=100 scan_estimate=100 index_estimate=100' },
        { restoreBefore:true, edits:[['matches=2','matches=0']],output:'PLAN index estimated_matches=0 estimated_pages=3 scan_estimate=100 index_estimate=3' }
      ],
      5: [
        { edits:[['threshold=7','threshold=5']],output:'scan keys=5 6 7 8\nrows=8 predicate_tests=8 index_comparisons=0 emitted=4 requests=8 hits=6 modeled_reads=2\nindex keys=5 6 7 8\nrows=4 predicate_tests=0 index_comparisons=3 emitted=4 requests=4 hits=3 modeled_reads=1\nsame=1' },
        { restoreBefore:true, edits:[['threshold=7','threshold=9']],output:'scan keys=\nrows=8 predicate_tests=8 index_comparisons=0 emitted=0 requests=8 hits=6 modeled_reads=2\nindex keys=\nrows=0 predicate_tests=0 index_comparisons=3 emitted=0 requests=0 hits=0 modeled_reads=0\nsame=1' },
        { restoreBefore:true, edits:[['threshold=7','threshold=1']],output:'scan keys=1 2 3 4 5 6 7 8\nrows=8 predicate_tests=8 index_comparisons=0 emitted=8 requests=8 hits=6 modeled_reads=2\nindex keys=1 2 3 4 5 6 7 8\nrows=8 predicate_tests=0 index_comparisons=4 emitted=8 requests=8 hits=6 modeled_reads=2\nsame=1' }
      ],
      6: [
        { edits:[['{1,30}','{2,30}']],output:'Ada 20\nGrace 50\nGrace 30\npairs=6 matches=3 index_probes=8 build_comparisons=2 equal=1' },
        { restoreBefore:true,edits:[['{1,30}}','{1,30},{99,40}}']],output:'Ada 20\nAda 30\nGrace 50\npairs=8 matches=3 index_probes=10 build_comparisons=4 equal=1' },
        { restoreBefore:true,edits:[['{2,"Grace"}}','{2,"Grace"},{3,"Ken"}}']],output:'Ada 20\nAda 30\nGrace 50\npairs=9 matches=3 index_probes=10 build_comparisons=3 equal=1' },
        { restoreBefore:true,edits:[['{1,30}}','{1,30},{1,20}}']],output:'Ada 20\nAda 30\nAda 20\nGrace 50\npairs=8 matches=4 index_probes=10 build_comparisons=5 equal=1' }
      ]
    },
    tables:{1:['1','96','97','98'],2:['Score ≥ 80','Score < 80'],5:['Scan','Index'],6:['Ada (ID1)','Grace (ID2)']}
  },
  recovery: {
    practices: [],
    recoveryWorkshop: true,
    starters: [
      'working=1,2 live=90,80\nafter_rollback=90,80\nafter_commit=95,85',
      'first=1 nested=0 competing=0 live_rows=0\nafter_release=1',
      'after_commit=95\nworking=0 live=95\ncommitted_score=95 invalid_commit=1 idle_commit=1',
      null,
      'committed=10 status=open transaction stop=40\nprefix=19 value=0 status=short tail stop=16',
      'prefix=16 value=0 status=open transaction after_commit=7 status=ok'
    ],
    variants: {
      1: [
        { edits:[['update(&tx,1,1)','update(&tx,1,50)']],output:'working=50,2 live=90,80\nafter_rollback=90,80\nafter_commit=95,85' },
        { restoreBefore:true,edits:[['  rollback(&tx);','  if(!commit(&tx))return 1;'],['after_rollback=','after_first_commit=']],output:'working=1,2 live=90,80\nafter_first_commit=1,2\nafter_commit=95,85' }
      ],
      2: [
        { edits:[['  bool overlap=begin(&second,&db);','  rollback(&first);\n  bool overlap=begin(&second,&db);'],['competing=','after_early_release=']],output:'first=1 nested=0 after_early_release=1 live_rows=0\nafter_release=0' }
      ],
      3: [
        { edits:[['update(&tx,1,95)','update(&tx,1,50)']],output:'after_commit=50\nworking=0 live=50\ncommitted_score=50 invalid_commit=1 idle_commit=1' },
        { restoreBefore:true,edits:[['  if(!begin(&tx,&db)||!update(&tx,1,95)||!commit(&tx))return 1;','  if(!begin(&tx,&db))return 1;\n  bool missing=!update(&tx,99,1);\n  printf("missing=%d active=%d\\n",missing,tx.active);\n  if(!update(&tx,1,95)||!commit(&tx))return 1;']],output:'missing=1 active=1\nafter_commit=95\nworking=0 live=95\ncommitted_score=95 invalid_commit=1 idle_commit=1' }
      ],
      5: [
        ...[[24,10,'ok',24],[23,0,'short tail',16],[25,10,'short tail',24],[40,10,'open transaction',40]].map(([prefix,value,status,stop])=>({restoreBefore:true,edits:[['prefix=19','prefix='+prefix]],output:'committed=10 status=open transaction stop=40\nprefix='+prefix+' value='+value+' status='+status+' stop='+stop})),
        { restoreBefore:true,edits:[['prefix=19','prefix=41']],output:'invalid prefix' }
      ],
      6: [
        { edits:[['SET_REC,1,7','SET_REC,1,12']],output:'prefix=16 value=0 status=open transaction after_commit=12 status=ok' },
        ...[[15,0,'short tail'],[16,0,'open transaction'],[23,0,'short tail'],[24,7,'ok']].map(([prefix,value,status])=>({restoreBefore:true,edits:[['prefix=16','prefix='+prefix]],output:'prefix='+prefix+' value='+value+' status='+status+' after_commit=7 status=ok'}))
      ]
    },
    tables:{1:['First tentative edit','Rollback','Second commit'],2:['First begin','Repeated begin','Competing second','Rollback first','Begin second'],3:['First commit','Second tentative update','Repeated rollback'],5:['19','23','24','25','40']},
    afterPredictionFigures:{5:'redo-prefix'}
  },
  ship: {
    practices: [],
    shipNative: true,
    starters: [
      '7 | Ada | 90\nSQL contract passed',
      'generated_cases=256 accepted=128 rejected=128 preserved=128 verified=256',
      '25 interruption boundaries passed',
      'rows=8 absent_scan_comparisons=8 found=0\nrows=32 absent_scan_comparisons=32 found=0',
      null,null,null,null
    ],
    variants: {
      1: [
        { edits:[["(7, 'Ada', 90)", "(7, 'Ada', 95)"]],error:/FAIL selected row/ },
        { edits:[["(7, 'Ada', 90)", "(7, 'Ada', 95)"],['expected={7,"Ada",90}','expected={7,"Ada",95}']],output:'7 | Ada | 95\nSQL contract passed' }
      ],
      2: [{ edits:[['n<256','n<512']],output:'generated_cases=512 accepted=256 rejected=256 preserved=256 verified=512' }],
      3: [
        { edits:[['[12]=42','[12]=17']],error:/FAIL prefix=24 expected=42 actual=17/ },
        { edits:[['[12]=42','[12]=17'],['expected_commit=42','expected_commit=17']],output:'25 interruption boundaries passed' }
      ],
      4: [{ edits:[['limit=32','limit=128']],output:'rows=8 absent_scan_comparisons=8 found=0\nrows=32 absent_scan_comparisons=32 found=0\nrows=128 absent_scan_comparisons=128 found=0' }]
    },
    tables:{3:['0','8','16','23','24']}
  },
  'reliability': {
    practices:[], reliabilityWorkshop:true,
    starters:[null,
      'individual_allocations=8 pooled_allocations=1 row_sum=360\nallocation_failure_cases=9 all_released=1\nmodeled_page_reads=2\ndirty_evictions=1 backing1=99 reload=99',
      'recovery_prefixes=50 unmatched_commit_preserved=1\nshort_records=40 valid_record=1 missing_id_preserved=1\nparser_accepted=128 parser_rejected=128 insert_validated=1 semantic_rejection=1'],
    variants:{
      2:[{edits:[['unsigned last=1','unsigned last=3']],output:'individual_allocations=8 pooled_allocations=1 row_sum=360\nallocation_failure_cases=9 all_released=1\nmodeled_page_reads=3\ndirty_evictions=1 backing1=99 reload=99'}],
      3:[{file:'test_parser.c',edits:[['i<=128','i<=64']],output:'recovery_prefixes=50 unmatched_commit_preserved=1\nshort_records=40 valid_record=1 missing_id_preserved=1\nparser_accepted=64 parser_rejected=64 insert_validated=1 semantic_rejection=1'}]
    },
    tables:{2:['Separate row allocations','Contiguous row pool','Allocation failure','Page accesses 1,2,1','Dirty page eviction and reload'],3:['test_recovery.c','test_codec.c','test_parser.c']}
  },
  'richer-queries': {
    practices:[],
    richerQueriesWorkshop:true,
    starters:[
      'unbound_missing=1 invalid_bind_preserved=1 wrong_shape_cleared=1\nprepared=Grace\nmissing_bound=1 original_preserved=1\njoin=100:1:1:Ada:20\njoin=101:1:1:Ada:30\njoin=102:2:1:Ken:40\nmatches=3 missing=1',
      'uniform=0.80 histogram=7 actual=7\nstale=7 actual_after=6 refreshed=6\nout_of_domain_rejected=1 preserved=1\nscore0=2 score9=2 middle_zero=1',
      'pairs=11:102,11:103,12:202,12:203,13:102,13:103,14:208\nnested=40 indexed=28 index_build=18 results=7 pairs_equal=1'
    ],
    variants:{
      1:[{edits:[['bind(&p,1,2)','bind(&p,2,1)']],output:'unbound_missing=1 invalid_bind_preserved=1 wrong_shape_cleared=1\nprepared=Ken\nmissing_bound=1 original_preserved=1\njoin=100:1:1:Ada:20\njoin=101:1:1:Ada:30\njoin=102:2:1:Ken:40\nmatches=3 missing=1'}],
      2:[{edits:[['{1,1,1,1,1,1,1,9}','{9,9,1,1,1,1,1,9}']],output:'uniform=0.80 histogram=5 actual=5\nstale=5 actual_after=4 refreshed=4\nout_of_domain_rejected=1 preserved=1\nscore0=2 score9=2 middle_zero=1'}],
      3:[{edits:[['{2,8,14}','{2,9,14}']],output:'pairs=11:102,11:103,12:202,12:203,13:102,13:103\nnested=40 indexed=27 index_build=18 results=6 pairs_equal=1'}]
    },
    tables:{1:['100','101','102','103'],3:['11','12','13','14','15']}
  },
  'maintenance': {
    practices:[],
    maintenanceWorkshop:true,
    nativeCommands:{2:'make example EXAMPLE=maintenance-2 KEEP_FILES=1 RUN_ONLY=1'},
    starters:[
      'complete value=20 applied=6 status=complete skipped=3 processed=3\nrepeat value=20 applied=6 status=complete skipped=6 processed=0\nopen value=10 applied=3 status=open skipped=3 processed=2\ngap value=10 applied=3 status=invalid skipped=3 processed=2\nduplicate value=20 applied=6 status=invalid skipped=3 processed=3',
      null,
      'valid=1 overlap_rejected=1 compact_bad_rejected=1 unchanged=1\ncompact_valid=1 remaining_Ken=1\nroot_kept=1 snapshot_kept=1 wal_kept=1 reused=1 stale_rejected=1 reachable=2\nstale_link_rejected=1 cycle_rejected=1 full_preserved=1 saturated_preserved=1'
    ],
    variants:{
      1:[{edits:[['{5,SET_REC,2,20}','{5,SET_REC,2,25}']],output:'complete value=25 applied=6 status=complete skipped=3 processed=3\nrepeat value=25 applied=6 status=complete skipped=6 processed=0\nopen value=10 applied=3 status=open skipped=3 processed=2\ngap value=10 applied=3 status=invalid skipped=3 processed=2\nduplicate value=25 applied=6 status=invalid skipped=3 processed=3'}],
      3:[{edits:[['bad.offset[b]=bad.offset[a];','']],output:'valid=1 overlap_rejected=0 compact_bad_rejected=0 unchanged=1\ncompact_valid=1 remaining_Ken=1\nroot_kept=1 snapshot_kept=1 wal_kept=1 reused=1 stale_rejected=1 reachable=2\nstale_link_rejected=1 cycle_rejected=1 full_preserved=1 saturated_preserved=1'}]
    },
    tables:{3:['Root points to old','Detached; snapshot pin','No snapshot; WAL pin','Detached; both pins clear','Allocate same slot again']}
  },
  'snapshots': {
    practices:[],
    snapshotsWorkshop:true,
    starters:[
      'snapshot0_missing=1 preserved=1\nsnapshot2=10 snapshot3=20',
      'snapshot=0 old=0 new=0 found=0 value=77\nsnapshot=1 old=1 new=0 found=1 value=10\nsnapshot=2 old=1 new=0 found=1 value=10\nsnapshot=3 old=0 new=1 found=1 value=20\nsnapshot=4 old=0 new=1 found=1 value=20',
      'old=10 fresh=20 full_rejected=1 preserved=1\nhorizon=2 kept=2\nold_ended=1 stale_read_rejected=1 preserved=1\nhorizon=3 kept=1\nreuse=1 stale_end_rejected=1 current=20\ncapacity_rejected=1 sequence_saturated=1 generation_saturated=1\nduplicate_before=10,10 duplicate_after=10,10\none_active_horizon=2 kept=2 no_active_horizon=3 kept=1 newest_sequence=3 newest=20'
    ],
    variants:{
      1:[{edits:[['{20,3,0}','{25,3,0}']],output:'snapshot0_missing=1 preserved=1\nsnapshot2=10 snapshot3=25'}],
      2:[{edits:[['{20,3,0}','{20,4,0}']],output:'snapshot=0 old=0 new=0 found=0 value=77\nsnapshot=1 old=1 new=0 found=1 value=10\nsnapshot=2 old=1 new=0 found=1 value=10\nsnapshot=3 old=0 new=0 found=0 value=77\nsnapshot=4 old=0 new=1 found=1 value=20'}],
      3:[{edits:[['publish(&store,20)','publish(&store,25)']],output:'old=10 fresh=25 full_rejected=1 preserved=1\nhorizon=2 kept=2\nold_ended=1 stale_read_rejected=1 preserved=1\nhorizon=3 kept=1\nreuse=1 stale_end_rejected=1 current=25\ncapacity_rejected=1 sequence_saturated=1 generation_saturated=1\nduplicate_before=10,10 duplicate_after=10,10\none_active_horizon=2 kept=2 no_active_horizon=3 kept=1 newest_sequence=3 newest=20'}]
    }
  },
  'isolation': {
    practices:[],
    isolationWorkshop:true,
    starters:[null,'first=1 second_accepted=0 second_preserved=1 value=11 version=2\nsaturation_rejected=1 preserved=1\nrefreshed_stale=11@3 recomputed=12@3 accepted=1,1','statement_reads=10@1,20@2 same_value=0 same_version=0\nsnapshot_reads=10@1,10@1'],
    variants:{
      2:[{edits:[['bool refresh=false','bool refresh=true']],output:'first=1 second_accepted=1 second_preserved=0 value=12 version=3\nsaturation_rejected=1 preserved=1\nrefreshed_stale=11@3 recomputed=12@3 accepted=1,1'}],
      3:[{edits:[['compare_commit(&db,db.version,20)','compare_commit(&db,db.version,10)']],output:'statement_reads=10@1,10@2 same_value=1 same_version=0\nsnapshot_reads=10@1,10@1'}]
    }
  },
  'multi-client': {
    practices:[],
    multiClientWorkshop:true,
    starters:[null,'zero_rejected=1 other_begin=1 other_set=1 other_commit=1 other_rollback=1\nowner_committed=1 value=42 active=0 owner=0\nnext_rollback=1 committed=42 working=42 active=0 owner=0',null],
    variants:{2:[{edits:[['tx_set(&db,1,42)','tx_set(&db,1,17)']],output:'zero_rejected=1 other_begin=1 other_set=1 other_commit=1 other_rollback=1\nowner_committed=1 value=17 active=0 owner=0\nnext_rollback=1 committed=17 working=17 active=0 owner=0'}]}
  },
  'concurrent-storage': {
    practices:[],
    concurrentStorageWorkshop:true,
    starters:[null,null,null,null],
    variants:{}
  },
  'atomics': {
    practices:[],
    atomicsWorkshop:true,
    starters:[null,null,null,null],
    variants:{}
  },
  'coordination': {
    practices:[],
    coordinationWorkshop:true,
    starters:[null,null,null],
    variants:{}
  },
  'threads': {
    practices:[],
    joinedThreadsWorkshop:true,
    starters:[null,null,null],
    variants:{}
  },
  'hardening-tinydb': {
    practices:[],
    hardeningWorkshop:true,
    starters:['oversize_rejected=1 output_preserved=1\nzero_rejected=1 output_preserved=1\nlast_fits=1 exact_product=1',null,'bytes=48 exact_fixture=1 logical_roundtrip=1','short_rejected=1 output_preserved=1','rows=2 bytes=88 score=90 readback=1'],
    variants:{
      1:[{edits:[['count = SIZE_MAX','count = 8']],output:'oversize_rejected=0 output_preserved=0\nzero_rejected=1 output_preserved=1\nlast_fits=1 exact_product=1'},
         {edits:[['count = SIZE_MAX','count = SIZE_MAX / sizeof(int) + 1']],output:'oversize_rejected=1 output_preserved=1\nzero_rejected=1 output_preserved=1\nlast_fits=1 exact_product=1'}],
      3:[{edits:[['score = 90','score = 95']],output:'bytes=48 exact_fixture=0 logical_roundtrip=1'},
         {edits:[['score = 90','score = 95'],['[44]=90','[44]=95']],output:'bytes=48 exact_fixture=1 logical_roundtrip=1'}],
      4:[{edits:[['bytes[3]','bytes[7]']],output:'short_rejected=1 output_preserved=1'}],
      5:[{edits:[['table.rows[0].score = 90','table.rows[0].score = 95']],output:'rows=2 bytes=88 score=95 readback=1'}]
    }
  },
  'portable-c': {
    practices:[],
    portabilityWorkshop:true,
    starters:[null,'bytes=4,3,2,1 value_ok=1','monotonic_configured=0',null,'lf=3 crlf=3 equal=1 lone_cr=4','path=data/people.tdb truncated_rejected=1 names_differ=1','utf8_bytes=6 ascii_letters=4','maximum=1 value=4294967295\noverflow_rejected=1 retained=7\nsign_rejected=1 sign_retained=7',null],
    variants:{
      2:[{edits:[['0x01020304','0x11223344'],['0x01020304','0x11223344']],output:'bytes=68,51,34,17 value_ok=1'}],
      3:[],
      5:[{edits:[['lone[] = "Ada\\r"','lone[] = "Ada"']],output:'lf=3 crlf=3 equal=1 lone_cr=3'},{edits:[['lone[] = "Ada\\r"','lone[] = ""']],output:'lf=3 crlf=3 equal=1 lone_cr=0'}],
      6:[{edits:[['"data", "people.tdb"','"data", "people-2.tdb"']],output:'path=data/people-2.tdb truncated_rejected=1 names_differ=1'}],
      7:[{edits:[['0xc3, 0xa9','0x65']],output:'utf8_bytes=5 ascii_letters=5'},{edits:[['0xc3, 0xa9','0x20, 0x31']],output:'utf8_bytes=6 ascii_letters=4'}],
      8:[{edits:[['4294967296','0000000001']],output:'maximum=1 value=4294967295\noverflow_rejected=0 retained=1\nsign_rejected=1 sign_retained=7'}]
    },
    tables:{2:['0','1','2','3']}
  },
  'c-guarantees': {
    practices:['arithmetic'],
    guaranteesWorkshop:true,
    starters:[
      'char_bits_at_least8=1 unsigned_wrap=0',
      'roundtrip=1 bytes=4',
      'wrapped=0 sum=10',
      'converted_less=0 mathematical_less=1 valid_index=0\npromoted_sum=260 narrowed_sum=4',
      'unsigned_narrow=4 signed_rejected=1 output=7\nlow_accepted=1 low=-128 high_accepted=1 high=127\nbelow_rejected=1 below_preserved=1 above_rejected=1 above_preserved=1 negative_unsigned=255',
      'add_rejected=1 preserved=1\nsubtract_rejected=1 preserved=1\nmultiply_accepted=1 result=-42',
      'zero_rejected=1 min_div_rejected=1 min_negate_rejected=1\nzero_preserved=1 min_div_preserved=1 min_negate_preserved=1\nquotient=-2 remainder=-1',
      null,null,null
    ],
    variants:{
      1:[{edits:[['wrapped += 1','wrapped += 2']],output:'char_bits_at_least8=1 unsigned_wrap=1'}],
      2:[{edits:[['0x12345678','0x12345679']],output:'roundtrip=1 bytes=4'}],
      3:[{edits:[['UINT32_C(1)','UINT32_C(2)']],output:'wrapped=1 sum=10'}],
      4:[{edits:[['signed_value=-1','signed_value=1']],output:'converted_less=0 mathematical_less=0 valid_index=1\npromoted_sum=260 narrowed_sum=4'},
         {edits:[['b=10','b=5']],output:'converted_less=0 mathematical_less=1 valid_index=0\npromoted_sum=255 narrowed_sum=255'}],
      5:[{edits:[['to_signed_char(130','to_signed_char(SCHAR_MAX']],output:'unsigned_narrow=4 signed_rejected=0 output=127\nlow_accepted=1 low=-128 high_accepted=1 high=127\nbelow_rejected=1 below_preserved=1 above_rejected=1 above_preserved=1 negative_unsigned=255'}],
      6:[{edits:[['checked_multiply(-7,6','checked_multiply(INT_MAX,2']],output:'add_rejected=1 preserved=1\nsubtract_rejected=1 preserved=1\nmultiply_accepted=0 result=77'},
         {edits:[['checked_multiply(-7,6','checked_multiply(INT_MIN,1']],output:'add_rejected=1 preserved=1\nsubtract_rejected=1 preserved=1\nmultiply_accepted=1 result=-2147483648'},
         {edits:[['checked_multiply(-7,6','checked_multiply(INT_MIN,0']],output:'add_rejected=1 preserved=1\nsubtract_rejected=1 preserved=1\nmultiply_accepted=1 result=0'}],
      7:[{edits:[['checked_divrem(-7,3','checked_divrem(7,-3']],output:'zero_rejected=1 min_div_rejected=1 min_negate_rejected=1\nzero_preserved=1 min_div_preserved=1 min_negate_preserved=1\nquotient=-2 remainder=1'}]
    },
    tables:{1:['Specified rule','Implementation-defined','Unspecified','Undefined'],6:['positive / positive','positive / negative','negative / positive','negative / negative']}
  },
  'standards-evolution': {
    practices: [],
    standardsWorkshop: true,
    starters:[
      'revision=201710 C17_or_later=1 C11_or_later=1',
      'branch=uint64_fallback storage_bits=64 threshold=64 pass=1 preserves_uint64=1',
      'revision=201710 branch=revision_below_202311'
    ],
    variants:{
      1:[],
      2:[{edits:[['threshold=64','threshold=128']],output:'branch=uint64_fallback storage_bits=64 threshold=128 pass=0 preserves_uint64=1'}],
      3:[]
    },
    tables:{1:['C90','C99','C11','C17','C23']}
  }
};

function edited(source, edits = []) {
  for (const [before, after] of edits) {
    assert.ok(source.includes(before), 'Missing edit target ' + before);
    source = source.replace(before, () => after);
  }
  return source;
}

async function verifyModel(page, chapter, topic, expected, starter) {
  const trace = page.locator('.source-trace');
  const next = trace.getByRole('button', { name: 'Next step' });
  const previous = trace.getByRole('button', { name: 'Previous step' });
  const source = trace.getByRole('list', { name: 'Original main.c' });
  const lines = starter.trimEnd().split('\n');
  assert.deepEqual(await source.locator('code').allTextContents(), lines.map(line => line || ' '));
  assert.equal(await source.getAttribute('tabindex'), '0');
  assert.equal(await previous.getAttribute('aria-disabled'), 'true');
  async function checkVisibility(withControls = false) {
    const { lineInsideSource, lineAndControlsVisible } = await trace.evaluate(host => {
      const panel = host.querySelector('.source-trace-code');
      const top = panel.getBoundingClientRect().top + panel.clientTop;
      const line = panel.querySelector('[aria-current="step"]').getBoundingClientRect();
      const controls = host.querySelector('.source-trace-controls').getBoundingClientRect();
      return {
        lineInsideSource: line.top >= top - 1 && line.bottom <= top + panel.clientHeight + 1,
        lineAndControlsVisible: line.top >= 0 && line.bottom <= innerHeight &&
          controls.top >= 0 && controls.bottom <= innerHeight
      };
    });
    assert.ok(lineInsideSource, 'The selected line should be visible inside the source scroll panel');
    if (withControls) assert.ok(lineAndControlsVisible, 'The selected line and step controls should share the viewport');
  }
  let pointerBoxes;
  async function checkStep([line, values, output, linked]) {
    assert.match(await trace.locator('.source-step-position').textContent(), new RegExp('line ' + line + '$'));
    assert.equal(await trace.locator('[aria-current="step"] code').textContent(), lines[line - 1]);
    assert.deepEqual(await trace.locator('.source-trace-values dd').allTextContents(), values.map(value => value || '—'));
    assert.equal(await trace.locator('.source-trace-state pre').textContent(), output);
    if (linked !== undefined) {
      const cells = trace.locator('.source-trace-pointer > div');
      assert.equal(await cells.first().evaluate(cell => getComputedStyle(cell, '::before').content !== 'none'), linked);
      const boxes = await cells.evaluateAll(elements => elements.map(cell => [cell.offsetLeft, cell.offsetWidth]));
      pointerBoxes ??= boxes;
      assert.deepEqual(boxes, pointerBoxes);
    }
  }
  await checkStep(expected[0]);
  await checkVisibility();
  await next.evaluate(button => button.scrollIntoView({ block: 'center' }));
  const pagePosition = await page.evaluate(() => scrollY);
  for (let i = 1; i < expected.length; i++) {
    await next.focus();
    await page.keyboard.press('Enter');
    await checkStep(expected[i]);
    await checkVisibility(true);
    assert.equal(await page.evaluate(() => scrollY), pagePosition);
    assert.ok(await next.evaluate(button => button === document.activeElement));
  }
  assert.equal(await next.getAttribute('aria-disabled'), 'true');
  await previous.tap();
  await checkStep(expected.at(-2));
  for (const width of [320, 390, 768]) {
    await page.setViewportSize({ width, height: 900 });
    for (const theme of ['light', 'dark']) {
      await page.evaluate(value => document.documentElement.dataset.theme = value, theme);
      await next.evaluate(button => button.scrollIntoView({ block: 'center' }));
      assert.ok(await trace.locator('.source-trace-controls').evaluate(controls => {
        const bounds = controls.getBoundingClientRect();
        const previous = controls.querySelector('[data-trace-move="-1"]').getBoundingClientRect();
        const next = controls.querySelector('[data-trace-move="1"]').getBoundingClientRect();
        return Math.abs(previous.left - bounds.left) < 1 && Math.abs(next.right - bounds.right) < 1 &&
          previous.right <= next.left && Math.abs(previous.top - next.top) < 1 &&
          previous.height >= 44 && next.height >= 44;
      }), 'Previous and Next need separate touch targets at opposite edges');
      const before = await page.evaluate(() => scrollY);
      await next.tap();
      await checkVisibility(true);
      await previous.tap();
      await checkVisibility(true);
      assert.equal(await page.evaluate(() => scrollY), before);
      assert.ok(await trace.evaluate(element => element.clientWidth >= element.scrollWidth));
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      assert.ok(await trace.locator('.source-trace-code').evaluate(list => {
        const style = getComputedStyle(list);
        const context = document.createElement('canvas').getContext('2d');
        context.font = style.fontSize + ' ' + style.fontFamily;
        const marker = list.childElementCount + '.  ';
        return parseFloat(style.paddingInlineStart) + 1 >= context.measureText(marker).width;
      }), 'Source lines need room for their full numbers');
      if (width === 320) {
        await trace.screenshot({ path: 'test-results/' + chapter + '-' + topic + '-' + theme + '.png' });
        if (pointerBoxes) {
          await previous.tap();
          await trace.screenshot({ path: 'test-results/' + chapter + '-' + topic + '-linked-' + theme + '.png' });
          await next.tap();
        }
      }
    }
  }
  await page.setViewportSize({ width: 390, height: 900 });
}

async function verifyChapter(browser, url, chapter, cases) {
  const context = await browser.newContext({ viewport: { width: 390, height: 900 }, hasTouch: true });
  try {
    await context.addInitScript(() => localStorage.setItem('c-foundry:runner-intro:1', '1'));
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('dialog', dialog => dialog.accept());
    const editor = page.locator('#editor');
    async function assertAfterPrediction(artifact) {
      assert.ok(await artifact.evaluate(element => ['#course-prediction', '#inline-editor-host'].every(selector => {
        const prior = document.querySelector(selector);
        return prior && !!(prior.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING);
      })), 'The prediction and editor must precede the worked answer');
    }
    const run = async (output, error) => {
      await page.locator('#run-button').click();
      await page.waitForFunction(() => !document.querySelector('#editor').readOnly);
      if (error) {
        assert.match(await page.locator('#run-diagnostics pre').textContent(), error);
      } else {
        assert.equal(await page.locator('#engine-status').textContent(), 'Run finished',
          page.url() + ': ' + await page.locator('#run-diagnostics pre').textContent());
        assert.equal(await page.locator('#output').textContent(), output);
      }
    };

    await page.goto(url + '#/chapter/' + chapter);
    const practiceRoutes = cases.practices.map(id => '#/lesson/' + id);
    if (cases.nativeProject || cases.searchExplorer || cases.insertionWorkshop || cases.sortingWorkshop || cases.recursionWorkshop || cases.strategyWorkshop || cases.listWorkshop || cases.queueWorkshop || cases.hashWorkshop || cases.schedulerWorkshop || cases.graphWorkshop || cases.databaseWorkshop || cases.tablesWorkshop || cases.parsingWorkshop || cases.executionWorkshop || cases.persistenceNative || cases.pageWorkshop || cases.bplusWorkshop || cases.planningWorkshop || cases.recoveryWorkshop || cases.shipNative || cases.standardsWorkshop || cases.guaranteesWorkshop || cases.portabilityWorkshop || cases.hardeningWorkshop || cases.joinedThreadsWorkshop || cases.coordinationWorkshop || cases.atomicsWorkshop || cases.concurrentStorageWorkshop || cases.multiClientWorkshop || cases.isolationWorkshop || cases.snapshotsWorkshop || cases.maintenanceWorkshop || cases.richerQueriesWorkshop || cases.reliabilityWorkshop) {
      practiceRoutes.push('#/chapter/' + chapter + '/practice');
    }
    assert.deepEqual(await page.locator('.practice-list a').evaluateAll(links => links.map(link => link.hash)), practiceRoutes);
    for (const [index, expected] of cases.starters.entries()) {
      const topic = index + 1;
      await page.goto(url + '#/chapter/' + chapter + '/' + topic);
      if (expected === null) {
        const native = page.locator('.worked-example .native-example');
        await native.waitFor();
        assert.equal(await page.locator('#inline-editor-host').count(), 0);
        assert.equal(await native.locator('.launch-command').textContent(),
          cases.nativeCommands?.[topic] || 'make example EXAMPLE=' + chapter + '-' + topic + ' RUN_ONLY=1');
        continue;
      }
      await page.locator('#inline-editor-host[data-topic="' + topic + '"] #editor').waitFor();
      const starter = await editor.inputValue();
      if (cases.tables?.[topic]) {
        const table = page.locator('.lesson-table');
        await assertAfterPrediction(table);
        assert.deepEqual(await table.locator('tbody th').allTextContents(), cases.tables[topic]);
        await page.setViewportSize({ width: 320, height: 900 });
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        await page.setViewportSize({ width: 390, height: 900 });
      }
      const figure = cases.afterPredictionFigures?.[topic];
      if (figure) await assertAfterPrediction(page.locator('[data-concept="' + figure + '"]'));
      if (cases.models?.[topic]) {
        const trace = page.locator('.source-trace');
        await assertAfterPrediction(trace);
        await verifyModel(page, chapter, topic, cases.models[topic], starter);
      }
      await run(expected);
      assert.equal(await page.locator('[data-lesson-complete]').isChecked(), false);
      for (const variant of cases.variants[topic]) {
        if (variant.restoreBefore) {
          const tools = page.locator('#editor-tools');
          if (!await tools.evaluate(element => element.open)) await tools.locator('summary').click();
          await page.locator('#reset-button').click();
          assert.equal(await editor.inputValue(), starter);
        }
        let originalFile = starter;
        if (variant.file) {
          await page.getByRole('button', { name: variant.file, exact: true }).click();
          originalFile = await page.evaluate(({ chapter, topic, file }) =>
            authoredLessons.content[chapter].topics[topic].files[file], { chapter, topic, file: variant.file });
        }
        await editor.fill(edited(originalFile, variant.edits));
        if (variant.input !== undefined) {
          await page.locator('[data-console="input"]').click();
          await page.locator('#stdin').fill(variant.input);
          if (variant.normalizedInput !== undefined) assert.equal(await page.locator('#stdin').inputValue(), variant.normalizedInput);
        }
        await run(variant.output, variant.error);
        if (chapter === 'pointers' && topic === 1) {
          assert.equal(await page.locator('.source-trace-state pre').textContent(), 'value=42');
          assert.notEqual(await editor.inputValue(), starter);
        }
        if (variant.repeat) await run(variant.output);
        if (variant.buffer) {
          const buffer = page.locator('[data-concept="fgets-buffer"]');
          assert.equal(await buffer.locator('.memory-count').textContent(), variant.buffer.length + ' / 32 bytes written');
          const terminators = buffer.locator('[data-kind="terminator"]');
          assert.deepEqual(await terminators.evaluateAll(items => items.map(item => Number(item.dataset.byte))),
            variant.buffer.terminator === null ? [] : [variant.buffer.terminator]);
          const newlines = buffer.locator('[data-kind="newline"]');
          assert.deepEqual(await newlines.evaluateAll(items => items.map(item => Number(item.dataset.byte))),
            variant.buffer.newline === undefined ? [] : [variant.buffer.newline]);
          const unread = buffer.locator('.memory-unread');
          assert.equal(await unread.isVisible(), !!variant.buffer.unread);
          if (variant.buffer.unread) assert.ok((await unread.textContent()).startsWith('Unread by this call: ' + variant.buffer.unread));
          if (variant.buffer.edited) {
            const art = buffer.getByRole('img');
            const alternative = '#' + await art.getAttribute('aria-describedby');
            const source = await buffer.locator('.memory-source').textContent();
            assert.match(source, /does not inspect your edited C program/);
            await buffer.locator('.concept-text > summary').click();
            const description = await buffer.locator(alternative).textContent();
            assert.ok(description.includes(source));
            assert.doesNotMatch(description, /last completed run/);
          }
        }
      }
      if (cases.variants[topic].length) {
        const tools = page.locator('#editor-tools');
        if (!await tools.evaluate(element => element.open)) await tools.locator('summary').click();
        await page.locator('#reset-button').click();
        if (cases.variants[topic].some(variant => variant.file)) {
          await page.getByRole('button', { name: 'main.c', exact: true }).click();
        }
        assert.equal(await editor.inputValue(), starter);
        await run(expected);
      }
    }
    if (chapter === 'functions') {
      await page.goto(url + '#/chapter/functions/5');
      const original = await editor.inputValue();
      const draft = edited(original, [['small = 3', 'small = 8'], ['medium = 7', 'medium = 4']]);
      await editor.fill(draft);
      await page.goto(url + '#/chapter/functions/1');
      const unrelated = (await editor.inputValue()) + '\n// retained prototype draft';
      await editor.fill(unrelated);
      await page.evaluate(() => navigator.serviceWorker.ready);
      await page.waitForFunction(() => navigator.serviceWorker.controller !== null, null, { timeout: 120000 });
      await context.setOffline(true);
      try {
        await page.locator('a[href="#/manual/printf.3/SYNOPSIS"]').click();
        assert.match(await page.locator('.manual-reader h1').textContent(), /printf\(3\)/);
        assert.match(await page.locator('#SYNOPSIS').locator('..').textContent(), /printf[\s\S]*\.\.\./);
        await page.goBack();
        assert.equal(await editor.inputValue(), unrelated);
        await page.locator('a[href="#/manual/printf.3/LIBRARY"]').click();
        assert.match(await page.locator('#LIBRARY').locator('..').textContent(), /Standard C library/);
        await page.goBack();
        assert.equal(await editor.inputValue(), unrelated);
        await page.goto(url + '#/chapter/functions/4');
        await page.locator('a[href="#/manual/printf.3/DESCRIPTION"]').click();
        assert.match(await page.locator('#DESCRIPTION').locator('..').textContent(), /format/);
        await page.goBack();
        await page.goto(url + '#/chapter/functions/5');
        await page.reload();
        assert.equal(await editor.inputValue(), draft);
        for (const width of [320, 390, 768]) {
          await page.setViewportSize({ width, height: 900 });
          assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        }
        await page.screenshot({ path: 'test-results/functions-variadic-768.png', fullPage: true });
      } finally {
        await context.setOffline(false);
        await page.setViewportSize({ width: 390, height: 900 });
      }
      const tools = page.locator('#editor-tools');
      if (!await tools.evaluate(element => element.open)) await tools.locator('summary').click();
      await page.locator('#reset-button').click();
      assert.equal(await editor.inputValue(), original);
      await run(cases.starters[4]);
      await page.goto(url + '#/chapter/functions/1');
      assert.equal(await editor.inputValue(), unrelated);
    }
    if (chapter === 'arrays-strings') {
      await page.goto(url + '#/chapter/arrays-strings/4');
      const original = await editor.inputValue();
      const draft = original.replace('text[] = "42"', 'text[] = "42x"');
      await editor.fill(draft);
      const extension = page.locator('.topic-extension');
      await extension.locator('summary').click();
      assert.match(await extension.textContent(), /%5\.3s[\s\S]*%2\.3s[\s\S]*%8\.3s/);
      await page.evaluate(() => navigator.serviceWorker.ready);
      await page.waitForFunction(() => navigator.serviceWorker.controller !== null, null, { timeout: 120000 });
      await context.setOffline(true);
      try {
        for (const [route, href, section, expected] of [
          ['4', '#/manual/printf.3/SYNOPSIS', 'SYNOPSIS', /snprintf/],
          ['4', '#/manual/printf.3/DESCRIPTION', 'DESCRIPTION', /Field\s+width[\s\S]*Precision[\s\S]*Length\s+modifier/],
          ['4', '#/manual/printf.3/RETURN_VALUE', 'RETURN_VALUE', /truncat/],
          ['4', '#/manual/printf.3/CAVEATS', 'CAVEATS', /overlap/],
          ['4', '#/manual/printf.3/BUGS', 'BUGS', /snprintf/],
          ['2', '#/manual/strlen.3/RETURN_VALUE', 'RETURN_VALUE', /bytes/],
          ['3', '#/manual/fgets.3/RETURN_VALUE', 'RETURN_VALUE', /NULL/]
        ]) {
          await page.goto(url + '#/chapter/arrays-strings/' + route);
          await page.locator('.topic-content a[href="' + href + '"]').click();
          assert.match(await page.locator('#' + section).locator('..').textContent(), expected);
          await page.goBack();
        }
        await page.goto(url + '#/chapter/arrays-strings/4');
        await page.reload();
        assert.equal(await editor.inputValue(), draft);
        for (const width of [320, 390, 768]) {
          await page.setViewportSize({ width, height: 900 });
          assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        }
        await page.screenshot({ path: 'test-results/strings-format-contract-768.png', fullPage: true });
      } finally {
        await context.setOffline(false);
        await page.setViewportSize({ width: 390, height: 900 });
      }
      const tools = page.locator('#editor-tools');
      if (!await tools.evaluate(element => element.open)) await tools.locator('summary').click();
      await page.locator('#reset-button').click();
      assert.equal(await editor.inputValue(), original);
      await run(cases.starters[3]);
    }
    if (chapter === 'pointers') {
      await page.goto(url + '#/chapter/pointers/5');
      const original = await editor.inputValue();
      const draft = edited(original, [['x = 10, y = 42', 'x = 3, y = 8']]) + '\n// kept same-address swap draft';
      await editor.fill(draft);
      const extension = page.locator('.topic-extension');
      if (!await extension.evaluate(element => element.open)) await extension.locator('summary').click();
      assert.match(await page.locator('.topic-content p').filter({ hasText: 'Before editing or choosing Restore starter' }).textContent(), /^Before editing or choosing Restore starter, open Editor tools and choose Export/);
      const instructions = await extension.locator(':scope > p').textContent();
      assert.match(instructions, /^Before changing the swap or choosing Restore starter, open Editor tools and choose Export/);
      assert.match(instructions, /Restoring the starter is optional before copying/);
      assert.match(instructions, /paste your exported draft back/);
      const source = await extension.locator('pre code').textContent();
      assert.equal(source, fs.readFileSync('native/demos/format-forward.c', 'utf8'));
      const tools = page.locator('#editor-tools');
      if (!await tools.evaluate(element => element.open)) await tools.locator('summary').click();
      const downloadPromise = page.waitForEvent('download');
      await page.locator('#download-button').click();
      const download = await downloadPromise;
      const savedPath = await download.path();
      const exported = fs.readFileSync(savedPath, 'utf8');
      assert.equal(exported, draft);
      // Following the preceding repair exercise is optional. Export happened first.
      await page.locator('#reset-button').click();
      assert.equal(await editor.inputValue(), original);
      await editor.fill(edited(original, [['*b = saved;', '(void)saved;\n    *b = *a;']]));
      await run('42 42 7');
      await editor.fill(edited(await editor.inputValue(), [['(void)saved;\n    *b = *a;', '*b = saved;']]));
      assert.equal(await editor.inputValue(), original);
      await run(cases.starters[4]);
      // Copy the complete optional example directly, with no second reset.
      await editor.fill(source);
      await run('count=5 capacity=8\nlabel=Ada=7');
      await editor.fill(edited(source, [['name[] = "Ada"', 'name[] = "Grace"']]));
      await run('count=7 capacity=8\nlabel=Grace=7');
      await editor.fill(edited(source, [['name[] = "Ada"', 'name[] = "Ada123"']]));
      await run('count=8 capacity=8\nlabel did not fit');
      await editor.fill(edited(source, [['name, 7', 'name, 123']]));
      await run('count=7 capacity=8\nlabel=Ada=123');
      const replaced = await editor.inputValue();
      await page.reload();
      assert.equal(await editor.inputValue(), replaced);
      assert.equal(fs.readFileSync(savedPath, 'utf8'), draft);
      if (!await tools.evaluate(element => element.open)) await tools.locator('summary').click();
      await page.locator('#reset-button').click();
      assert.equal(await editor.inputValue(), original);
      await run(cases.starters[4]);
      await editor.fill(fs.readFileSync(savedPath, 'utf8'));
      await run('8 3 7');
      await page.goto(url + '#/chapter/pointers/1');
      const unrelated = (await editor.inputValue()) + '\n// retained pointer draft';
      await editor.fill(unrelated);
      await page.evaluate(() => navigator.serviceWorker.ready);
      await page.waitForFunction(() => navigator.serviceWorker.controller !== null, null, { timeout: 120000 });
      await context.setOffline(true);
      try {
        for (const [route, href, section, expected] of [
          ['1', '#/manual/printf.3/SYNOPSIS', 'SYNOPSIS', /vsnprintf[\s\S]*va_list/],
          ['4', '#/manual/printf.3/SYNOPSIS', 'SYNOPSIS', /restrict/],
          ['5', '#/manual/printf.3/CAVEATS', 'CAVEATS', /overlap/],
          ['5', '#/manual/printf.3/DESCRIPTION', 'DESCRIPTION', /va_list[\s\S]*va_end/],
          ['5', '#/manual/printf.3/RETURN_VALUE', 'RETURN_VALUE', /truncat/]
        ]) {
          await page.goto(url + '#/chapter/pointers/' + route);
          await page.locator('.topic-content a[href="' + href + '"]').click();
          assert.match(await page.locator('#' + section).locator('..').textContent(), expected);
          await page.goBack();
        }
        await page.goto(url + '#/chapter/pointers/5');
        await page.reload();
        assert.equal(await editor.inputValue(), exported);
        assert.match(await page.locator('.topic-content').textContent(), /stdarg\(3\).*not included/);
        const optional = page.locator('.topic-extension');
        await optional.locator('summary').click();
        assert.equal(await optional.locator('pre code').textContent(), source);
        for (const width of [320, 390, 768]) {
          await page.setViewportSize({ width, height: 900 });
          assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        }
        await optional.screenshot({ path: 'test-results/pointers-format-forward-768.png' });
        await page.goto(url + '#/chapter/pointers/1');
        assert.equal(await editor.inputValue(), unrelated);
      } finally {
        await context.setOffline(false);
        await page.setViewportSize({ width: 390, height: 900 });
      }
    }
    if (chapter === 'larger-programs') {
      await page.goto(url + '#/chapter/larger-programs/1');
      await page.getByRole('button', { name: 'main.c', exact: true }).click();
      const original = await editor.inputValue();
      const unrelated = await page.evaluate(() => authoredLessons.content['larger-programs'].topics['1'].files['operations.c']);
      await page.getByRole('button', { name: 'operations.c', exact: true }).click();
      const otherDraft = unrelated + '\n// retained operations draft';
      await editor.fill(otherDraft);
      await page.getByRole('button', { name: 'main.c', exact: true }).click();
      const draft = original + '\n// retained caller draft';
      await editor.fill(draft);
      const extension = page.locator('.topic-extension');
      if (!await extension.evaluate(element => element.open)) await extension.locator('summary').click();
      const source = await extension.locator('pre code').textContent();
      assert.equal(source, fs.readFileSync('native/demos/math-link.c', 'utf8'));
      const tools = page.locator('#editor-tools');
      if (!await tools.evaluate(element => element.open)) await tools.locator('summary').click();
      const downloadPromise = page.waitForEvent('download');
      await page.locator('#download-button').click();
      const download = await downloadPromise;
      const exported = fs.readFileSync(await download.path(), 'utf8');
      assert.equal(exported, draft);
      await editor.fill(source);
      await run('root=9.0');
      await editor.fill(edited(source, [['x = 81.0', 'x = 49.0']]));
      await run('root=7.0');
      await editor.fill(edited(source, [['x = 81.0', 'x = 0.0']]));
      await run('root=0.0');
      // Restore only the copied caller source; another editable file remains learner-owned.
      await editor.fill(exported);
      await page.getByRole('button', { name: 'operations.c', exact: true }).click();
      assert.equal(await editor.inputValue(), otherDraft);
      await page.getByRole('button', { name: 'main.c', exact: true }).click();
      assert.equal(await editor.inputValue(), exported);
      await page.evaluate(() => navigator.serviceWorker.ready);
      await page.waitForFunction(() => navigator.serviceWorker.controller !== null, null, { timeout: 120000 });
      await context.setOffline(true);
      try {
        for (const [route, href, section, expected] of [
          ['1', '#/manual/printf.3/LIBRARY', 'LIBRARY', /Standard C library/],
          ['1', '#/manual/sqrt.3/LIBRARY', 'LIBRARY', /Math library[\s\S]*-lm/],
          ['1', '#/manual/sqrt.3/SYNOPSIS', 'SYNOPSIS', /math\.h[\s\S]*double\s+sqrt/],
          ['3', '#/manual/sqrt.3/SYNOPSIS', 'SYNOPSIS', /sqrtf[\s\S]*sqrtl/],
          ['4', '#/manual/qsort.3/SYNOPSIS', 'SYNOPSIS', /stdlib\.h/],
          ['4', '#/manual/qsort.3/DESCRIPTION', 'DESCRIPTION', /less\s+than,\s+equal\s+to,\s+or\s+greater\s+than/]
        ]) {
          await page.goto(url + '#/chapter/larger-programs/' + route);
          await page.locator('.topic-content a[href="' + href + '"]').click();
          assert.match(await page.locator('#' + section).locator('..').textContent(), expected);
          await page.goBack();
        }
        await page.goto(url + '#/chapter/larger-programs/3');
        await page.locator('a[href="#/manual/feature_test_macros.7"]').click();
        assert.match(await page.locator('.manual-reader h1').textContent(), /feature_test_macros/);
        await page.goBack();
        await page.goto(url + '#/chapter/larger-programs/1');
        await page.reload();
        await page.getByRole('button', { name: 'main.c', exact: true }).click();
        assert.equal(await editor.inputValue(), exported);
        const optional = page.locator('.topic-extension');
        await optional.locator('summary').click();
        assert.equal(await optional.locator('pre code').textContent(), source);
        for (const width of [320, 390, 768]) {
          await page.setViewportSize({ width, height: 900 });
          assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        }
        await optional.screenshot({ path: 'test-results/larger-programs-math-link-768.png' });
        await page.getByRole('button', { name: 'operations.c', exact: true }).click();
        assert.equal(await editor.inputValue(), otherDraft);
      } finally {
        await context.setOffline(false);
        await page.setViewportSize({ width: 390, height: 900 });
      }
    }
    if (cases.nativeProject) {
      const command = 'make project PROJECT=' + cases.nativeProject;
      await page.goto(url + '#/chapter/' + chapter + '/practice');
      const project = page.locator('.practice-content');
      assert.match(await project.textContent(), /starter tests fail/);
      assert.equal(await project.locator('.launch-command').textContent(), command);
      await project.getByRole('link', { name: 'Open Browser Linux' }).click();
      assert.equal(await page.locator('#linux-command').textContent(), command);
      assert.equal(await page.locator('#linux-return').getAttribute('href'), '#/chapter/' + chapter + '/practice');
    }
    if (cases.searchExplorer) {
      await page.goto(url + '#/chapter/' + chapter + '/practice');
      await page.locator('#inline-editor-host #editor').waitFor();
      const variant = cases.variants[7][0];
      await editor.fill(edited(await editor.inputValue(), variant.edits));
      await run(variant.output);
      await page.goto(url + '#/' + chapter);
      const slider = page.getByRole('slider', { name: 'List size', exact: true });
      assert.equal(await page.getByRole('slider').count(), 1);
      const cdp = await context.newCDPSession(page);
      await cdp.send('Accessibility.enable');
      const { root } = await cdp.send('DOM.getDocument');
      const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector: '#complexity-slider' });
      async function expectAccessibleSize(size) {
        assert.equal(await slider.getAttribute('aria-valuetext'), size.toLocaleString('en') + ' elements');
        const { nodes } = await cdp.send('Accessibility.getPartialAXTree', { nodeId, fetchRelatives: false });
        assert.equal(nodes[0].name.value, 'List size');
        assert.equal(nodes[0].value.value, size);
      }
      await slider.focus();
      await page.keyboard.press('Home');
      await expectAccessibleSize(2);
      await page.keyboard.press('ArrowRight');
      await page.keyboard.press('ArrowRight');
      await expectAccessibleSize(8);
      const comparison = page.locator('#search-comparison tbody td');
      assert.deepEqual(await comparison.allTextContents(), ['8', '8', '4', '16 (doubled)', '16', '5']);
      await page.keyboard.press('ArrowRight');
      assert.deepEqual(await comparison.allTextContents(), ['16', '16', '5', '32 (doubled)', '32', '6']);
      await page.keyboard.press('End');
      await expectAccessibleSize(1024);
      const range = page.locator('#complexity-size');
      const bounds = await range.boundingBox();
      await range.tap({ position: { x: Math.floor(bounds.width / 2), y: Math.floor(bounds.height / 2) } });
      const tappedSize = 2 ** Number(await range.inputValue());
      assert.notEqual(tappedSize, 1024);
      assert.ok(await slider.evaluate(element => element === document.activeElement));
      await expectAccessibleSize(tappedSize);
      await cdp.detach();
      assert.match(await page.locator('#complexity-view').textContent(), /look for the final value/);
    }
    if (cases.insertionWorkshop) {
      await page.goto(url + '#/chapter/' + chapter + '/practice');
      await page.locator('#inline-editor-host #editor').waitFor();
      assert.match(await page.locator('.practice-content').textContent(), /four slots/);
      const starter = await editor.inputValue();
      const main = starter.indexOf('int main(void)');
      assert.ok(main > 0);
      await editor.fill(starter.slice(0, main) + insertionFixture);
      await run('duplicate=0\n2 5 9\ninserted=1\n2 5 7 9\nfull=0\n2 5 7 9');
    }
    if (cases.sortingWorkshop) {
      await page.goto(url + '#/chapter/' + chapter + '/practice');
      await page.locator('#inline-editor-host #editor').waitFor();
      const starter = await editor.inputValue();
      for (const variant of cases.variants[6]) {
        await editor.fill(edited(starter, variant.edits));
        await run(variant.output);
      }
    }
    if (cases.recursionWorkshop) {
      await page.goto(url + '#/chapter/' + chapter + '/practice');
      await page.locator('#inline-editor-host #editor').waitFor();
      const starter = await editor.inputValue();
      const main = starter.indexOf('int main(void)');
      assert.ok(main > 0);
      await editor.fill(starter.slice(0, main) + recursionFixture);
      await run([
        'recursive:', 'explicit:', 'frames=0 pending=0 ok=1',
        'recursive:', 'util.c', 'explicit:', 'util.c', 'frames=1 pending=1 ok=1',
        'recursive:', 'src', '  main.c', '  db.c', '  include', '    util.c',
        'explicit:', 'src', '  main.c', '  db.c', '  include', '    util.c',
        'frames=3 pending=3 ok=1', 'wide', 'wide ok=0 pending=1'
      ].join('\n'));
    }
    if (cases.strategyWorkshop) {
      await page.goto(url + '#/chapter/' + chapter + '/practice');
      await page.locator('#inline-editor-host #editor').waitFor();
      await editor.fill(strategyFixture);
      await run([
        'picked: 1 0 weight=5 value=7 oracle=7', 'picked: weight=0 value=0 oracle=0',
        'picked: 2 weight=4 value=9 oracle=9', 'picked: 1 0 weight=4 value=6 oracle=6',
        'picked: weight=0 value=0 oracle=0'
      ].join('\n'));
    }
    if (cases.listWorkshop) {
      await page.goto(url + '#/chapter/' + chapter + '/practice');
      await page.locator('#inline-editor-host #editor').waitFor();
      const source = await editor.inputValue();
      const main = source.indexOf('int main(void)');
      assert.ok(main > 0);
      await editor.fill(source.slice(0, main) + listWorkshopFixture);
      await run([
        'removed=1 remaining: 1 2', 'absent=0', 'empty=1',
        'forward: 1 9 2 backward: 2 9 1 valid=1',
        'forward: 1 2 backward: 2 1 valid=1',
        'forward: 2 backward: 2 valid=1',
        'forward: backward: valid=1', 'detached=1'
      ].join('\n'));
    }
    if (cases.queueWorkshop) {
      await page.goto(url + '#/chapter/' + chapter + '/practice');
      await page.locator('#inline-editor-host #editor').waitFor();
      const source = await editor.inputValue();
      const main = source.indexOf('int main(void)');
      assert.ok(main > 0);
      await editor.fill(source.slice(0, main) + queueWorkshopFixture);
      await run('empty=0 kept=1\nfull=0 head=0 count=4\nhead=1 count=4 slots=5,2,3,4\n2 3 4 5\nempty=0 kept=1 head=1 count=0');
    }
    if (cases.hashWorkshop) {
      await page.goto(url + '#/chapter/' + chapter + '/practice');
      await page.locator('#inline-editor-host #editor').waitFor();
      const source = await editor.inputValue();
      const main = source.indexOf('int main(void)');
      assert.ok(main > 0);
      const injected = edited(source.slice(0, main), [
        ['uint32_t hash_text', 'static bool fail_copy, fail_slots;\n\nuint32_t hash_text'],
        ['char *copy = malloc(n + 1);', 'char *copy = fail_copy ? NULL : malloc(n + 1);'],
        ['calloc(cap, sizeof(Word))', 'fail_slots ? NULL : calloc(cap, sizeof(Word))']
      ]);
      await editor.fill(injected + hashWorkshopFixture);
      await run([
        'copied=2,1 distinct=2 collision=1', 'deleted=0 survivor=1', 'dead-before=1 dead-after=0', 'rehash=1,1 distinct=2 cap=16',
        'copy-failure=1 unchanged=1 counts=1,1,0 length=2',
        'resize-failure=1 unchanged=1 cap=16 counts=1,1', 'destroyed=1',
        'full=1 update=1 red=2 green=1 distinct=2', 'overflow=1 kept=1'
      ].join('\n'));
    }
    if (cases.schedulerWorkshop) {
      await page.goto(url + '#/chapter/' + chapter + '/practice');
      await page.locator('#inline-editor-host #editor').waitFor();
      const source = await editor.inputValue();
      const main = source.indexOf('int main(void)');
      assert.ok(main > 0);
      await editor.fill(source.slice(0, main) + schedulerWorkshopFixture);
      await run([
        'full=1 count=16 next=16', 'order: 100 103 106 109 112 115 101 104 107 110 113 102 105 108 111 114',
        'empty=1 kept=1','last=1 rejected=1 count=1 saturated=1','last-key=7 sequence=1'
      ].join('\n'));
    }
    if (cases.graphWorkshop) {
      await page.goto(url + '#/chapter/' + chapter + '/practice');
      await page.locator('#inline-editor-host #editor').waitFor();
      const source = await editor.inputValue();
      const main = source.indexOf('int main(void)');
      assert.ok(main > 0);
      await editor.fill(source.slice(0, main) + graphWorkshopFixture);
      await run('verified=65536\nnegative=1 kept=1\nbad-start=1');
    }
    if (cases.databaseWorkshop) {
      await page.goto(url + '#/chapter/' + chapter + '/practice');
      await page.locator('#inline-editor-host #editor').waitFor();
      const source = await editor.inputValue();
      const main = source.indexOf('int main(void)');
      assert.ok(main > 0);
      await editor.fill(source.slice(0, main) + databaseWorkshopFixture);
      await run('empty=1 invalid=1 copied=1 full=1 duplicate=1 invalid_full=1 preserved=1 count=8');
    }
    if (cases.tablesWorkshop) {
      await page.goto(url + '#/chapter/' + chapter + '/practice');
      await page.locator('#inline-editor-host #editor').waitFor();
      const source = await editor.inputValue();
      const main = source.indexOf('int main(void)');
      assert.ok(main > 0);
      await editor.fill(source.slice(0, main) + tablesWorkshopFixture);
      await run('verified=8192');
    }
    if (cases.parsingWorkshop) {
      await page.goto(url + '#/chapter/' + chapter + '/practice');
      await page.locator('#inline-editor-host #editor').waitFor();
      await page.getByRole('button', { name: 'parser.c', exact: true }).click();
      assert.match(await editor.inputValue(), /bool parse\(/);
      await page.getByRole('button', { name: 'main.c', exact: true }).click();
      await editor.fill(fs.readFileSync('native/chapters/parsing/contract.c','utf8'));
      await run('parser contract passed');
    }
    if (cases.executionWorkshop) {
      await page.goto(url + '#/chapter/' + chapter + '/practice');
      const practice = page.locator('.practice-content');
      assert.match(await practice.textContent(), /native\/chapters\/execution\/contract\.c/);
      assert.match(await practice.textContent(), /replace only the main\.c tab/);
      assert.match(await practice.textContent(), /execution contract passed; order checks=720/);
      assert.equal(await practice.locator('.launch-command').textContent(), 'make check-examples PART=5');
      await practice.getByRole('link', {name:'Open Browser Linux'}).click();
      assert.equal(await page.locator('#linux-command').textContent(),'make check-examples PART=5');
      await page.goto(url + '#/chapter/' + chapter + '/practice');
      await page.locator('#inline-editor-host #editor').waitFor();
      await page.getByRole('button', { name: 'executor.c', exact: true }).click();
      assert.match(await editor.inputValue(), /Error execute/);
      await page.getByRole('button', { name: 'main.c', exact: true }).click();
      await editor.fill(fs.readFileSync('native/chapters/execution/contract.c','utf8'));
      await run('execution contract passed; order checks=720');
    }
    if (cases.persistenceNative) {
      for (const topic of [3,4,6]) {
        await page.goto(url+'#/chapter/persistence/'+topic);
        await page.locator('.native-example').getByRole('link',{name:'Open Browser Linux'}).click();
        assert.equal(await page.locator('#linux-command').textContent(),'make example EXAMPLE=persistence-'+topic+' RUN_ONLY=1');
        const tools=page.locator('#linux-source-tools');
        if (!await tools.evaluate(element=>element.open)) await tools.locator(':scope > summary').click();
        const path='native/examples/persistence-'+topic+'/main.c';
        await page.waitForFunction(path=>Array.from(document.querySelector('#linux-source-file').options).some(o=>o.value===path),path);
        await page.locator('#linux-source-file').selectOption(path);
        assert.equal(await page.locator('#linux-source-code').inputValue(),fs.readFileSync(path,'utf8'));
        assert.equal(await page.getByRole('button',{name:'Run edited source in Linux'}).count(),1);
      }
      await page.goto(url+'#/chapter/persistence/practice');
      const plan=page.locator('.practice-content');
      assert.match(await plan.textContent(),/native\/chapters\/persistence\/contract\.c/);
      assert.equal(await plan.locator('.launch-command').textContent(),'make check-examples PART=5');
      await page.goto(url+'#/chapter/persistence/5');
      await page.locator('#inline-editor-host #editor').waitFor();
      const source=await page.evaluate(()=>authoredLessons.content.persistence.topics['5'].code);
      await editor.fill(edited(source,[['{1,"Ada",90}','{1,"Ada",95}']]));
      await run('exported=1 imported=1 rows=2 equal=1');
      const tools=page.locator('#editor-tools');
      if (!await tools.evaluate(element=>element.open)) await tools.locator('summary').click();
      await page.locator('#workspace-button').click();
      const command=page.locator('#ws-command'),status=page.locator('#ws-status');
      await command.waitFor();
      const cc=await command.inputValue();
      assert.match(cc,/^cc .* -o program$/);
      const name=cc.slice(3,-' -o program'.length);
      await page.locator('#ws-files button').filter({hasText:name+' ·'}).click();
      assert.match(await page.locator('#ws-text').inputValue(),/\{1,"Ada",95\}/);
      async function commandRun(text,end) {
        await command.fill(text);
        await page.locator('#ws-run').click();
        await status.waitFor();
        await page.waitForFunction(end=>document.querySelector('#ws-status').textContent===end,end,{timeout:180000});
      }
      await commandRun(cc,'Built program. Run ./program');
      await commandRun('./program','Exited with status 0');
      await commandRun('./program import people.tdb','Exited with status 0');
      assert.match(await page.locator('#ws-output').textContent(),/1 \| Ada \| 95\n2 \| Grace \| 80/);
      await page.locator('#ws-files button').filter({hasText:'people.tdb · 88 B'}).click();
      const downloaded=page.waitForEvent('download');
      await page.locator('#ws-download').click();
      const download=await downloaded,bytes=fs.readFileSync(await download.path());
      assert.equal(download.suggestedFilename(),'people.tdb');
      const expected=Buffer.from(fs.readFileSync('dist/assets/tinydb-sample.tdb'));expected[44]=95;
      assert.deepEqual(bytes,expected);
      await page.reload();await page.locator('#ws-files button').filter({hasText:'people.tdb · 88 B'}).waitFor();
      await commandRun('./program import people.tdb','Exited with status 0');
      assert.match(await page.locator('#ws-output').textContent(),/1 \| Ada \| 95\n2 \| Grace \| 80/);
    }
    if (cases.pageWorkshop) {
      await page.goto(url+'#/chapter/pages/practice');
      const practice=page.locator('.practice-content');
      assert.match(await practice.textContent(),/native\/chapters\/pages\/contract\.c/);
      assert.equal(await practice.locator('.launch-command').textContent(),'make check-examples PART=6');
      await practice.getByRole('link',{name:'Open Browser Linux'}).click();
      assert.equal(await page.locator('#linux-command').textContent(),'make check-examples PART=6');
      const tools=page.locator('#linux-source-tools');
      if (!await tools.evaluate(element=>element.open)) await tools.locator(':scope > summary').click();
      const path='native/chapters/pages/contract.c';
      await page.waitForFunction(path=>Array.from(document.querySelector('#linux-source-file').options).some(o=>o.value===path),path);
      await page.locator('#linux-source-file').selectOption(path);
      const fixture=await page.locator('#linux-source-code').inputValue();
      assert.equal(fixture,fs.readFileSync(path,'utf8'));
      await page.goto(url+'#/chapter/pages/practice');
      await page.locator('#inline-editor-host #editor').waitFor();
      await editor.fill(fixture);
      await run('page contract passed; operations=4096');
    }
    if (cases.bplusWorkshop) {
      await page.goto(url+'#/chapter/bplus-trees/practice');
      const practice=page.locator('.practice-content');
      assert.match(await practice.textContent(),/native\/chapters\/bplus-trees\/contract\.c/);
      assert.equal(await practice.locator('.launch-command').textContent(),'make check-examples PART=6');
      await practice.getByRole('link',{name:'Open Browser Linux'}).click();
      const tools=page.locator('#linux-source-tools');
      if (!await tools.evaluate(element=>element.open)) await tools.locator(':scope > summary').click();
      const path='native/chapters/bplus-trees/contract.c';
      await page.waitForFunction(path=>Array.from(document.querySelector('#linux-source-file').options).some(o=>o.value===path),path);
      await page.locator('#linux-source-file').selectOption(path);
      const fixture=await page.locator('#linux-source-code').inputValue();
      assert.equal(fixture,fs.readFileSync(path,'utf8'));
      await page.goto(url+'#/chapter/bplus-trees/practice');
      await page.locator('#inline-editor-host #editor').waitFor();
      await editor.fill(fixture);
      await run('B+ tree contract passed; operations=10240');
    }
    if (cases.planningWorkshop) {
      await page.goto(url+'#/chapter/planning/practice');
      const practice=page.locator('.practice-content');
      assert.match(await practice.textContent(),/native\/chapters\/planning\/access-contract\.c/);
      assert.match(await practice.textContent(),/native\/chapters\/planning\/join-contract\.c/);
      assert.equal(await practice.locator('.launch-command').textContent(),'make check-examples PART=6');
      await practice.getByRole('link',{name:'Open Browser Linux'}).click();
      const tools=page.locator('#linux-source-tools');
      if (!await tools.evaluate(element=>element.open)) await tools.locator(':scope > summary').click();
      const path='native/chapters/planning/join-contract.c';
      await page.waitForFunction(path=>Array.from(document.querySelector('#linux-source-file').options).some(o=>o.value===path),path);
      await page.locator('#linux-source-file').selectOption(path);
      const fixture=await page.locator('#linux-source-code').inputValue();
      assert.equal(fixture,fs.readFileSync(path,'utf8'));
      await page.goto(url+'#/chapter/planning/practice');
      await page.locator('#inline-editor-host #editor').waitFor();
      await editor.fill(fixture);
      await run('join contract passed; cases=4096');
      const editorTools=page.locator('#editor-tools');
      if (!await editorTools.evaluate(element=>element.open)) await editorTools.locator('summary').click();
      await page.locator('#reset-button').click();
      const starter=await editor.inputValue();
      assert.equal(starter,await page.evaluate(()=>authoredLessons.content.planning.topics['6'].code));
      for (const variant of [
        { edits:[['{1,30}}','{1,30},{1,20}}']],output:'Ada 20\nAda 30\nAda 20\nGrace 50\npairs=8 matches=4 index_probes=10 build_comparisons=5 equal=1' },
        { edits:[['{1,30}}','{1,30},{99,40}}']],output:'Ada 20\nAda 30\nGrace 50\npairs=8 matches=3 index_probes=10 build_comparisons=4 equal=1' },
        { edits:[['size_t n=sizeof people/sizeof people[0]','size_t n=0']],output:'pairs=0 matches=0 index_probes=0 build_comparisons=3 equal=1' },
        { edits:[['m=sizeof orders/sizeof orders[0]','m=0']],output:'pairs=0 matches=0 index_probes=0 build_comparisons=0 equal=1' }
      ]) {
        await editor.fill(edited(starter,variant.edits));
        await run(variant.output);
        await page.locator('#reset-button').click();
        assert.equal(await editor.inputValue(),starter);
      }
    }
    if (cases.recoveryWorkshop) {
      await page.goto(url+'#/chapter/recovery/4');
      await page.locator('.native-example').getByRole('link',{name:'Open Browser Linux'}).click();
      assert.equal(await page.locator('#linux-command').textContent(),'make example EXAMPLE=recovery-4 RUN_ONLY=1');
      let tools=page.locator('#linux-source-tools');
      if (!await tools.evaluate(element=>element.open)) await tools.locator(':scope > summary').click();
      const sourcePath='native/examples/recovery-4/main.c';
      await page.waitForFunction(path=>Array.from(document.querySelector('#linux-source-file').options).some(o=>o.value===path),sourcePath);
      await page.locator('#linux-source-file').selectOption(sourcePath);
      assert.equal(await page.locator('#linux-source-code').inputValue(),fs.readFileSync(sourcePath,'utf8'));
      assert.equal(await page.getByRole('button',{name:'Run edited source in Linux'}).count(),1);
      await page.goto(url+'#/chapter/recovery/practice');
      const practice=page.locator('.practice-content');
      for (const fixture of ['tx','wal','sync']) assert.match(await practice.textContent(),new RegExp('native/chapters/recovery/'+fixture+'-contract'));
      assert.equal(await practice.locator('.launch-command').textContent(),'make check-examples PART=6');
      await practice.getByRole('link',{name:'Open Browser Linux'}).click();
      tools=page.locator('#linux-source-tools');
      if (!await tools.evaluate(element=>element.open)) await tools.locator(':scope > summary').click();
      const path='native/chapters/recovery/wal-contract.c';
      await page.waitForFunction(path=>Array.from(document.querySelector('#linux-source-file').options).some(o=>o.value===path),path);
      await page.locator('#linux-source-file').selectOption(path);
      const fixture=await page.locator('#linux-source-code').inputValue();
      assert.equal(fixture,fs.readFileSync(path,'utf8'));
      await page.goto(url+'#/chapter/recovery/practice');
      await page.locator('#inline-editor-host #editor').waitFor();
      await editor.fill(fixture);
      await run('WAL contract passed; prefixes=73');
    }
    if (cases.shipNative) {
      for (const topic of [5,6,7,8]) {
        await page.goto(url+'#/chapter/ship/'+topic);
        if(topic===8) {
          const lab=page.locator('.debugging-lab');
          assert.match(await lab.textContent(),/make debug-gdb LAB=tinydb GDB_STATIC=1/);
          assert.match(await lab.textContent(),/make debug-gdb LAB=tinydb CASE=delete GDB_STATIC=1/);
          assert.equal(await lab.locator('details').evaluate(el=>el.open),false);
        }
        await page.locator('.native-example').getByRole('link',{name:'Open Browser Linux'}).click();
        assert.equal(await page.locator('#linux-command').textContent(),'make example EXAMPLE=ship-'+topic+' RUN_ONLY=1');
        const tools=page.locator('#linux-source-tools');
        if (!await tools.evaluate(element=>element.open)) await tools.locator(':scope > summary').click();
        const path='native/examples/ship-'+topic+'/main.c';
        await page.waitForFunction(path=>Array.from(document.querySelector('#linux-source-file').options).some(o=>o.value===path),path);
        await page.locator('#linux-source-file').selectOption(path);
        assert.equal(await page.locator('#linux-source-code').inputValue(),fs.readFileSync(path,'utf8'));
        assert.equal(await page.getByRole('button',{name:'Run edited source in Linux'}).count(),1);
      }
      await page.goto(url+'#/chapter/ship/practice');
      const practice=page.locator('.practice-content');
      assert.match(await practice.textContent(),/cat native\/chapters\/ship\/RELEASE-CHECKLIST\.md/);
      assert.match(await practice.textContent(),/python3 tools\/check_release_fixture\.py \.build\/files\/persistence-5\/people\.tdb/);
      assert.equal(await practice.locator('.launch-command').textContent(),'make check-examples PART=6');
      await practice.getByRole('link',{name:'Open Browser Linux'}).click();
      assert.equal(await page.locator('#linux-command').textContent(),'make check-examples PART=6');
    }
    if (cases.reliabilityWorkshop) {
      await page.goto(url+'#/chapter/reliability/1');
      assert.match(await page.locator('.topic-content').textContent(),/observed_busy_attempts/);
      await page.locator('.native-example').getByRole('link',{name:'Open Browser Linux'}).click();
      assert.equal(await page.locator('#linux-command').textContent(),'make example EXAMPLE=reliability-1 RUN_ONLY=1');
      const tools=page.locator('#linux-source-tools');
      if (!await tools.evaluate(element=>element.open)) await tools.locator(':scope > summary').click();
      const path='native/examples/reliability-1/main.c';
      await page.waitForFunction(path=>Array.from(document.querySelector('#linux-source-file').options).some(o=>o.value===path),path);
      await page.locator('#linux-source-file').selectOption(path);
      assert.equal(await page.locator('#linux-source-code').inputValue(),fs.readFileSync(path,'utf8'));
      await page.goto(url+'#/chapter/reliability/practice');
      const practice=page.locator('.practice-content');
      assert.match(await practice.textContent(),/observed busy attempts/);
      assert.match(await practice.textContent(),/python3 tools\/check_contention\.py --compiler gcc/);
      assert.match(await practice.textContent(),/controlled failure returns/);
      assert.equal(await practice.locator('.launch-command').textContent(),'make check-examples PART=11');
      await practice.getByRole('link',{name:'Open Browser Linux'}).click();
      assert.equal(await page.locator('#linux-command').textContent(),'make check-examples PART=11');
    }
    if (cases.richerQueriesWorkshop) {
      await page.goto(url+'#/chapter/richer-queries/2');
      const model=page.locator('[data-concept="skew-estimates"]');
      assert.match(await model.textContent(),/7 rows \(stale\)/);
      assert.match(await model.textContent(),/6 rows/);
      await page.goto(url+'#/chapter/richer-queries/3');
      await page.locator('.native-alternative > summary').click();
      await page.locator('.native-example').getByRole('link',{name:'Open Browser Linux'}).click();
      assert.equal(await page.locator('#linux-command').textContent(),'make example EXAMPLE=richer-queries-3 RUN_ONLY=1');
      const tools=page.locator('#linux-source-tools');
      if (!await tools.evaluate(element=>element.open)) await tools.locator(':scope > summary').click();
      const path='native/examples/richer-queries-3/main.c';
      await page.waitForFunction(path=>Array.from(document.querySelector('#linux-source-file').options).some(o=>o.value===path),path);
      await page.locator('#linux-source-file').selectOption(path);
      assert.equal(await page.locator('#linux-source-code').inputValue(),fs.readFileSync(path,'utf8'));
      await page.goto(url+'#/chapter/richer-queries/practice');
      const practice=page.locator('.practice-content');
      assert.match(await practice.textContent(),/compare every canonical pair/i);
      assert.equal(await practice.locator('.launch-command').textContent(),'make check-examples PART=11');
      await practice.getByRole('link',{name:'Open Browser Linux'}).click();
      assert.equal(await page.locator('#linux-command').textContent(),'make check-examples PART=11');
    }
    if (cases.maintenanceWorkshop) {
      await page.goto(url+'#/chapter/maintenance/1');
      const redo=page.locator('[data-concept="redo"]');
      assert.match(await redo.textContent(),/Duplicate 6 after commit/);
      assert.match(await redo.textContent(),/invalid; commit retained/);
      await page.goto(url+'#/chapter/maintenance/2');
      const checkpoint=page.locator('[data-concept="checkpoint"]');
      assert.match(await checkpoint.textContent(),/rename \+ directory sync/);
      assert.match(await checkpoint.textContent(),/retain-log edit skips this stage/);
      await page.locator('.native-example').getByRole('link',{name:'Open Browser Linux'}).click();
      assert.equal(await page.locator('#linux-command').textContent(),'make example EXAMPLE=maintenance-2 KEEP_FILES=1 RUN_ONLY=1');
      const tools=page.locator('#linux-source-tools');
      if (!await tools.evaluate(element=>element.open)) await tools.locator(':scope > summary').click();
      const path='native/examples/maintenance-2/main.c';
      await page.waitForFunction(path=>Array.from(document.querySelector('#linux-source-file').options).some(o=>o.value===path),path);
      await page.locator('#linux-source-file').selectOption(path);
      assert.equal(await page.locator('#linux-source-code').inputValue(),fs.readFileSync(path,'utf8'));
      assert.equal(await page.getByRole('button',{name:'Run edited source in Linux'}).count(),1);
      await page.goto(url+'#/chapter/maintenance/practice');
      const practice=page.locator('.practice-content');
      assert.match(await practice.textContent(),/python3 tools\/check_checkpoint_protocol\.py --compiler gcc/);
      assert.match(await practice.textContent(),/exact new Retained program files: path/);
      assert.match(await practice.textContent(),/python3 tools\/check_checkpoint_fixture\.py \.build\/files\/maintenance-2/);
      assert.equal(await practice.locator('.launch-command').textContent(),'make check-examples PART=11');
      await practice.getByRole('link',{name:'Open Browser Linux'}).click();
      assert.equal(await page.locator('#linux-command').textContent(),'make check-examples PART=11');
    }
    if (cases.snapshotsWorkshop) {
      for(const topic of [1,2,3]){
        await page.goto(url+'#/chapter/snapshots/'+topic);
        const model=page.locator('[data-concept="model-snapshots-'+topic+'"]');
        if(topic===1)assert.match(await model.textContent(),/false; sentinel 77/);
        if(topic===2){
          assert.match(await model.textContent(),/0 \/ 77/);
          assert.match(await page.locator('.lesson-table').textContent(),/outside read helper's contract/);
        }
        if(topic===3){
          assert.match(await model.textContent(),/old handle cannot end new reader/);
          assert.match(await model.textContent(),/2 \/ 10 and 20/);
          assert.match(await page.locator('.lesson-table').textContent(),/horizon3, keeps1/);
          assert.match(await page.locator('.lesson-table').textContent(),/historical admission unsupported/);

          await page.setViewportSize({width:320,height:900});
          assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
          await page.setViewportSize({width:390,height:900});
        }
      }
      await page.locator('.native-alternative > summary').click();
      await page.locator('.native-example').getByRole('link',{name:'Open Browser Linux'}).click();
      assert.equal(await page.locator('#linux-command').textContent(),'make example EXAMPLE=snapshots-3 RUN_ONLY=1');
      const tools=page.locator('#linux-source-tools');
      if (!await tools.evaluate(element=>element.open)) await tools.locator(':scope > summary').click();
      for(const file of ['main.c','registry.h','registry.c','version.h','version.c']){
        const path='native/examples/snapshots-3/'+file;
        await page.waitForFunction(path=>Array.from(document.querySelector('#linux-source-file').options).some(o=>o.value===path),path);
        await page.locator('#linux-source-file').selectOption(path);
        assert.equal(await page.locator('#linux-source-code').inputValue(),fs.readFileSync(path,'utf8'));
      }
      await page.goto(url+'#/chapter/snapshots/practice');
      const practice=page.locator('.practice-content');
      assert.match(await practice.textContent(),/stale handle rejection and slot reuse/);
      assert.equal(await practice.locator('.launch-command').textContent(),'make check-examples PART=11');
      await practice.getByRole('link',{name:'Open Browser Linux'}).click();
      assert.equal(await page.locator('#linux-command').textContent(),'make check-examples PART=11');
    }
    if (cases.isolationWorkshop) {
      await page.goto(url+'#/chapter/isolation/2');
      const stale=page.locator('[data-concept="lost-update"]');
      assert.match(await stale.textContent(),/11 \/ 2 \(preserved\)/);
      assert.match(await stale.textContent(),/Edited refresh variant/);
      const retry=page.locator('.lesson-table');
      assert.match(await retry.textContent(),/11@3 \(lost increment\)/);
      assert.match(await retry.textContent(),/12@3/);

      await page.goto(url+'#/chapter/isolation/3');
      const snapshot=page.locator('[data-concept="snapshot"]');
      assert.match(await snapshot.textContent(),/10@1,20@2/);
      assert.match(await snapshot.textContent(),/10@1,10@1/);
      const anomalies=page.locator('.lesson-table');
      assert.deepEqual(await anomalies.locator('tbody th').allTextContents(),[
        'Dirty read; committed X=10','Nonrepeatable read; X=10@1',
        'Phantom; only ID1 Ada90 matches score>=80','Write conflict; X=10@1','Write skew; (a,b)=(1,1), at least one must be1'
      ]);
      assert.match(await anomalies.textContent(),/Final\(0,0\) violates invariant/);
      assert.equal(await page.getByRole('link',{name:'Chapter 22 table API workshop'}).getAttribute('href'),'#/chapter/tables/practice');

      await page.goto(url+'#/chapter/isolation/1');
      const transfer=page.locator('[data-concept="locked-transfer"]');
      assert.match(await transfer.textContent(),/a=99, b=0/);
      assert.match(await transfer.textContent(),/a=99, b=1/);
      const mixed=page.locator('.lesson-table');
      assert.match(await mixed.textContent(),/mixed total101/);
      assert.match(await mixed.textContent(),/paired total100/);

      await page.locator('.native-example').getByRole('link',{name:'Open Browser Linux'}).click();
      assert.equal(await page.locator('#linux-command').textContent(),'make example EXAMPLE=isolation-1 RUN_ONLY=1');
      const tools=page.locator('#linux-source-tools');
      if (!await tools.evaluate(element=>element.open)) await tools.locator(':scope > summary').click();
      const path='native/examples/isolation-1/main.c';
      await page.waitForFunction(path=>Array.from(document.querySelector('#linux-source-file').options).some(o=>o.value===path),path);
      await page.locator('#linux-source-file').selectOption(path);
      assert.equal(await page.locator('#linux-source-code').inputValue(),fs.readFileSync(path,'utf8'));
      assert.equal(await page.getByRole('button',{name:'Run edited source in Linux'}).count(),1);
      await page.goto(url+'#/chapter/isolation/practice');
      const practice=page.locator('.practice-content');
      assert.match(await practice.textContent(),/saturation rejection/);
      assert.match(await practice.textContent(),/make example EXAMPLE=tables-5/);
      assert.equal(await practice.locator('.launch-command').textContent(),'make check-examples PART=11');
      await practice.getByRole('link',{name:'Open Browser Linux'}).click();
      assert.equal(await page.locator('#linux-command').textContent(),'make check-examples PART=11');
    }
    if (cases.multiClientWorkshop) {
      await page.goto(url+'#/chapter/multi-client/2');
      const session=page.locator('[data-concept="transaction"]');
      assert.match(await session.textContent(),/Session 2 calls begin\/set\/commit\/rollback/);
      assert.match(await session.textContent(),/not a runtime trace/);
      for(const topic of [1,3]){
        await page.goto(url+'#/chapter/multi-client/'+topic);
        if(topic===3){
          const table=page.locator('.lesson-table');
          assert.deepEqual(await table.locator('tbody th').allTextContents(),[
            'Open full; try_admit','Open full; expired deadline','Closed full; try_admit','Drain after close','Open with space; already expired deadline']);
          await page.setViewportSize({width:320,height:900});
          assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
          await page.setViewportSize({width:390,height:900});
        }
        await page.locator('.native-example').getByRole('link',{name:'Open Browser Linux'}).click();
        assert.equal(await page.locator('#linux-command').textContent(),'make example EXAMPLE=multi-client-'+topic+' RUN_ONLY=1');
        const tools=page.locator('#linux-source-tools');
        if (!await tools.evaluate(element=>element.open)) await tools.locator(':scope > summary').click();
        for(const file of topic===1?['main.c','queue.h','queue.c']:['main.c','queue.h','queue.c','admission.h','admission.c']){
          const path='native/examples/multi-client-'+topic+'/'+file;
          await page.waitForFunction(path=>Array.from(document.querySelector('#linux-source-file').options).some(o=>o.value===path),path);
          await page.locator('#linux-source-file').selectOption(path);
          assert.equal(await page.locator('#linux-source-code').inputValue(),fs.readFileSync(path,'utf8'));
        }
        assert.equal(await page.getByRole('button',{name:'Run edited source in Linux'}).count(),1);
      }
      await page.goto(url+'#/chapter/multi-client/practice');
      const practice=page.locator('.practice-content');
      assert.match(await practice.textContent(),/wrong-session SET\/COMMIT\/ROLLBACK/);
      assert.match(await practice.textContent(),/make example EXAMPLE=multi-client-3 CC=gcc/);
      assert.match(await practice.textContent(),/controlled future-deadline runner is host-only/);
      assert.match(await practice.textContent(),/distinct copied reply pairs/);

      assert.equal(await practice.locator('.launch-command').textContent(),'make check-examples PART=11');
      await practice.getByRole('link',{name:'Open Browser Linux'}).click();
      assert.equal(await page.locator('#linux-command').textContent(),'make check-examples PART=11');
    }
    if (cases.concurrentStorageWorkshop) {
      for (const topic of [1,2,3,4]) {
        await page.goto(url+'#/chapter/concurrent-storage/'+topic);
        if(topic===1)assert.deepEqual(await page.locator('.lesson-table tbody th').allTextContents(),['Handle','Create','Join','Worker return','Success']);
        if(topic===2){
          const model=page.locator('[data-concept="condition"]');
          assert.match(await model.textContent(),/7, 1, 2, 3/);
          assert.match(await model.textContent(),/Close; offer 9 rejected/);
          const owned=page.locator('.lesson-table');
          assert.match(await owned.textContent(),/Separate actual heap-ownership fixture/);
          assert.match(await owned.textContent(),/Full or closed rejected/);
          assert.match(await owned.textContent(),/Worker releases after success or rejection/);

        }
        if(topic===3){
          const table=page.locator('.lesson-table');
          assert.deepEqual(await table.locator('tbody tr').evaluateAll(rows=>rows.map(row=>Array.from(row.cells).map(cell=>cell.textContent))),[
            ['2','ok','3'],['3','reject','3'],['4','ok','7'],['8','ok','33']]);
          assert.match(await table.textContent(),/Selected actual replies/);
          assert.equal(await page.getByRole('link',{name:'Chapter 22 independent table workshop'}).getAttribute('href'),'#/chapter/tables/practice');
          assert.ok(fs.existsSync('native/examples/tables-5.c'));

          await page.setViewportSize({width:320,height:900});
          assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
          await page.setViewportSize({width:390,height:900});
        }
        if(topic===4){
          const model=page.locator('[data-concept="shutdown-lifecycle"]');
          assert.match(await model.textContent(),/Both joins return/);
          assert.match(await model.textContent(),/closed reject; empty keeps 77/);
        }
        await page.locator('.native-example').getByRole('link',{name:'Open Browser Linux'}).click();
        assert.equal(await page.locator('#linux-command').textContent(),'make example EXAMPLE=concurrent-storage-'+topic+' RUN_ONLY=1');
        const tools=page.locator('#linux-source-tools');
        if (!await tools.evaluate(element=>element.open)) await tools.locator(':scope > summary').click();
        for(const file of topic===1?['main.c']:['main.c','queue.h','queue.c']){
          const path='native/examples/concurrent-storage-'+topic+'/'+file;
          await page.waitForFunction(path=>Array.from(document.querySelector('#linux-source-file').options).some(o=>o.value===path),path);
          await page.locator('#linux-source-file').selectOption(path);
          assert.equal(await page.locator('#linux-source-code').inputValue(),fs.readFileSync(path,'utf8'));
        }
        assert.equal(await page.getByRole('button',{name:'Run edited source in Linux'}).count(),1);
      }
      await page.goto(url+'#/chapter/concurrent-storage/practice');
      const practice=page.locator('.practice-content');
      assert.match(await practice.textContent(),/python3 tools\/check_coordination\.py --compiler gcc/);
      assert.match(await practice.textContent(),/python3 tools\/check_owned_requests\.py --compiler gcc/);
      assert.match(await practice.textContent(),/make example EXAMPLE=tables-5 RUN_ONLY=1/);
      assert.match(await practice.textContent(),/duplicate ID2 Other0 → DUPLICATE/);

      assert.equal(await practice.locator('.launch-command').textContent(),'make check-examples PART=8');
      await practice.getByRole('link',{name:'Open Browser Linux'}).click();
      assert.equal(await page.locator('#linux-command').textContent(),'make check-examples PART=8');
    }
    if (chapter==='concurrent-storage') {
      await page.goto(url+'#/chapter/concurrent-storage/3');
      const extension=page.locator('.topic-extension');
      if(!await extension.evaluate(node=>node.open))await extension.locator('summary').click();
      const source=await extension.locator('pre code').textContent();
      assert.equal(source,fs.readFileSync('native/demos/storage-log.c','utf8'));
      assert.match(await extension.textContent(),/python3 tools\/check_storage_log\.py --compiler gcc/);
      assert.match(await extension.textContent(),/predict which request IDs/i);
      assert.match(await extension.textContent(),/mixed-capacity prediction, compare capacities 25, 26, 32 and 33/);
      assert.match(await extension.textContent(),/each request’s logged bit/);
      for(const width of [320,390,768]){
        await page.setViewportSize({width,height:900});
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      }
      await extension.screenshot({path:'test-results/storage-log-768.png'});
      await page.locator('.native-example').getByRole('link',{name:'Open Browser Linux'}).click();
      const sourceTools=page.locator('#linux-source-tools');
      if(!await sourceTools.evaluate(node=>node.open))await sourceTools.locator('summary').click();
      const path='native/demos/storage-log.c';
      await page.waitForFunction(path=>Array.from(document.querySelector('#linux-source-file').options).some(o=>o.value===path),path);
      const selection=page.locator('#linux-source-file'),nativeEditor=page.locator('#linux-source-code');
      await selection.selectOption(path);
      assert.equal(await nativeEditor.inputValue(),source);
      const draft=source+'\n// retained synthetic source draft';
      await nativeEditor.fill(draft);
      const downloadPromise=page.waitForEvent('download');
      await page.locator('#linux-source-download').click();
      const exported=fs.readFileSync(await (await downloadPromise).path(),'utf8');
      assert.equal(exported,draft);
      await selection.selectOption('native/examples/concurrent-storage-3/queue.c');
      assert.equal(await nativeEditor.inputValue(),fs.readFileSync('native/examples/concurrent-storage-3/queue.c','utf8'));
      await selection.selectOption(path);
      assert.equal(await nativeEditor.inputValue(),draft);
      await page.evaluate(()=>navigator.serviceWorker.ready);
      await page.waitForFunction(()=>navigator.serviceWorker.controller!==null,null,{timeout:120000});
      await context.setOffline(true);
      try {
        await page.goto(url+'#/chapter/concurrent-storage/3');
        await page.locator('.topic-extension summary').click();
        await page.locator('.topic-content a[href="#/manual/printf.3/ATTRIBUTES"]').click();
        assert.match(await page.locator('#ATTRIBUTES').locator('..').textContent(),/MT-Safe locale/);
        await page.goto(url+'#/chapter/concurrent-storage/3');
        await page.locator('.topic-extension summary').click();
        await page.locator('.topic-content a[href="#/reference/manual-attributes"]').click();
        assert.match(await page.locator('.manual-reader h1').textContent(),/Course notes: attributes/);
        await page.goto(url+'#/chapter/concurrent-storage/3');
        await page.locator('.native-example').getByRole('link',{name:'Open Browser Linux'}).click();
        const offlineTools=page.locator('#linux-source-tools');
        if(!await offlineTools.evaluate(node=>node.open))await offlineTools.locator('summary').click();
        await page.waitForFunction(path=>Array.from(document.querySelector('#linux-source-file').options).some(o=>o.value===path),path);
        await page.locator('#linux-source-file').selectOption(path);
        assert.equal(await page.locator('#linux-source-code').inputValue(),exported);
      } finally {
        await context.setOffline(false);
        await page.setViewportSize({width:390,height:900});
      }
    }
    if (cases.atomicsWorkshop) {
      for (const topic of [1,2,3,4]) {
        await page.goto(url+'#/chapter/atomics/'+topic);
        if(topic===1){
          assert.deepEqual(await page.locator('.lesson-table tbody tr').evaluateAll(rows=>rows.map(row=>Array.from(row.cells).map(cell=>cell.textContent))),[
            ['Relaxed fetch-add (4 workers)','4000','Not recorded','0 … 4000'],
            ['Sequentially consistent fetch-add (4 workers)','4000','Not recorded','0 … 4000'],
            ['Separate atomic load/store (2 workers)','1','Both loaded 0','0 → 1 → 1'],
            ['Relaxed fetch-add (2 workers)','2','Returned 0 and 1','0 → 1 → 2']
          ]);
        }
        if(topic===2){
          const table=page.locator('.lesson-table');
          assert.deepEqual(await table.locator('tbody tr').evaluateAll(rows=>rows.map(r=>Array.from(r.cells).map(c=>c.textContent))),[
            ['A store; A load; B store; B load','0','1'],
            ['B store; B load; A store; A load','1','0'],
            ['A store; B store; A load; B load','1','1'],
            ['Both loads read 0 (would require a cycle)','Impossible','Impossible']
          ]);
          assert.match(await table.textContent(),/not observed scheduler traces/);
          await page.setViewportSize({width:320,height:900});
          assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
          await page.setViewportSize({width:390,height:900});
        }
        if(topic===3){
          const publication=page.locator('[data-concept="publication"]');
          assert.match(await publication.textContent(),/payload\.value = 42/);
          assert.match(await publication.textContent(),/payload\.twice = 84/);
          assert.match(await publication.textContent(),/sees 42 and 84 before join/);
          assert.match(await publication.textContent(),/Sequenced-before release/);
          assert.match(await publication.textContent(),/synchronizes-with/);
        }
        await page.locator('.native-example').getByRole('link',{name:'Open Browser Linux'}).click();
        assert.equal(await page.locator('#linux-command').textContent(),'make example EXAMPLE=atomics-'+topic+' RUN_ONLY=1');
        const tools=page.locator('#linux-source-tools');
        if (!await tools.evaluate(element=>element.open)) await tools.locator(':scope > summary').click();
        const path='native/examples/atomics-'+topic+'/main.c';
        await page.waitForFunction(path=>Array.from(document.querySelector('#linux-source-file').options).some(o=>o.value===path),path);
        await page.locator('#linux-source-file').selectOption(path);
        assert.equal(await page.locator('#linux-source-code').inputValue(),fs.readFileSync(path,'utf8'));
        assert.equal(await page.getByRole('button',{name:'Run edited source in Linux'}).count(),1);
      }
      await page.goto(url+'#/chapter/atomics/practice');
      const practice=page.locator('.practice-content');
      assert.match(await practice.textContent(),/acquire observation, not the later join/);
      assert.equal(await practice.locator('.launch-command').textContent(),'make check-examples PART=8');
      await practice.getByRole('link',{name:'Open Browser Linux'}).click();
      assert.equal(await page.locator('#linux-command').textContent(),'make check-examples PART=8');
    }
    if (cases.coordinationWorkshop) {
      for (const topic of [1,2,3]) {
        await page.goto(url+'#/chapter/coordination/'+topic);
        if(topic===1)assert.deepEqual(await page.locator('.lesson-table tbody th').allTextContents(),['Initial','Handshake','Publication','Completion']);
        if(topic===2){
          const model=page.locator('[data-concept="model-coordination-2"]');
          assert.match(await model.textContent(),/Closed, empty/);
          assert.match(await model.textContent(),/return false; keep output/);
          await page.setViewportSize({width:320,height:900});
          assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
          await page.setViewportSize({width:390,height:900});
        }
        await page.locator('.native-example').getByRole('link',{name:'Open Browser Linux'}).click();
        assert.equal(await page.locator('#linux-command').textContent(),'make example EXAMPLE=coordination-'+topic+' RUN_ONLY=1');
        const tools=page.locator('#linux-source-tools');
        if (!await tools.evaluate(element=>element.open)) await tools.locator(':scope > summary').click();
        for(const file of topic===2?['main.c','queue.h','queue.c']:['main.c']){
          const path='native/examples/coordination-'+topic+'/'+file;
          await page.waitForFunction(path=>Array.from(document.querySelector('#linux-source-file').options).some(o=>o.value===path),path);
          await page.locator('#linux-source-file').selectOption(path);
          assert.equal(await page.locator('#linux-source-code').inputValue(),fs.readFileSync(path,'utf8'));
        }
        assert.equal(await page.getByRole('button',{name:'Run edited source in Linux'}).count(),1);
      }
      await page.goto(url+'#/chapter/coordination/practice');
      const practice=page.locator('.practice-content');
      assert.match(await practice.textContent(),/queue\.h capacity to 3 and then 1/);
      assert.match(await practice.textContent(),/python3 tools\/check_coordination\.py --compiler gcc/);
      assert.equal(await practice.locator('.launch-command').textContent(),'make check-examples PART=8');
      await practice.getByRole('link',{name:'Open Browser Linux'}).click();
      assert.equal(await page.locator('#linux-command').textContent(),'make check-examples PART=8');
    }
    if (cases.joinedThreadsWorkshop) {
      for (const topic of [1,2,3]) {
        await page.goto(url+'#/chapter/threads/'+topic);
        if(topic===1){
          const table=page.locator('.lesson-table');
          assert.deepEqual(await table.locator('tbody th').allTextContents(),['0','1','2','3']);
          assert.match(await table.textContent(),/after each corresponding join; running sum derived from the source, not printed per row/);
        }
        if(topic===3){
          assert.deepEqual(await page.locator('.lesson-table tbody th').allTextContents(),['Before barrier','After both snapshots','Final','Whole increment run']);
          assert.match(await page.locator('.lesson-table').textContent(),/not a runtime trace/);
        }
        await page.locator('.native-example').getByRole('link',{name:'Open Browser Linux'}).click();
        assert.equal(await page.locator('#linux-command').textContent(),'make example EXAMPLE=threads-'+topic+' RUN_ONLY=1');
        const tools=page.locator('#linux-source-tools');
        if (!await tools.evaluate(element=>element.open)) await tools.locator(':scope > summary').click();
        const path='native/examples/threads-'+topic+'/main.c';
        await page.waitForFunction(path=>Array.from(document.querySelector('#linux-source-file').options).some(o=>o.value===path),path);
        await page.locator('#linux-source-file').selectOption(path);
        assert.equal(await page.locator('#linux-source-code').inputValue(),fs.readFileSync(path,'utf8'));
        assert.equal(await page.getByRole('button',{name:'Run edited source in Linux'}).count(),1);
      }
      await page.goto(url+'#/chapter/threads');
      assert.match(await page.locator('#preview-content h1').textContent(),/Threads, lifetimes, and shared state/);
      assert.match(await page.locator('#preview-content .lesson-deck').textContent(),/not process creation or interprocess communication/);
      await page.goto(url+'#/chapter/threads/practice');
      const practice=page.locator('.practice-content');
      assert.match(await practice.textContent(),/make example EXAMPLE=threads-3 CC=gcc/);
      assert.equal(await practice.locator('.launch-command').textContent(),'make check-examples PART=8');
      await practice.getByRole('link',{name:'Open Browser Linux'}).click();
      assert.equal(await page.locator('#linux-command').textContent(),'make check-examples PART=8');
    }
    if (cases.hardeningWorkshop) {
      await page.goto(url+'#/chapter/hardening-tinydb/2');
      assert.deepEqual(await page.locator('.lesson-table tbody tr').evaluateAll(rows=>rows.map(row=>Array.from(row.cells).map(cell=>cell.textContent))),[
        ['Canonical 0–8 rows','Accept','Accept'],
        ['Canonical 9–128 rows','Accept','Reject; preserve'],
        ['Nonzero byte after name NUL','Accept visible name','Reject; preserve'],
        ['Malformed UTF-8','Reject','Reject; preserve'],
        ['Unsupported version','Reject','Reject; preserve']
      ]);
      await page.locator('.native-example').getByRole('link',{name:'Open Browser Linux'}).click();
      assert.equal(await page.locator('#linux-command').textContent(),'make example EXAMPLE=hardening-tinydb-2 RUN_ONLY=1');
      const tools=page.locator('#linux-source-tools');
      if (!await tools.evaluate(element=>element.open)) await tools.locator(':scope > summary').click();
      for (const file of ['main.c','portable.h','codec.c']) {
        const path='native/examples/hardening-tinydb-2/'+file;
        await page.waitForFunction(path=>Array.from(document.querySelector('#linux-source-file').options).some(o=>o.value===path),path);
        await page.locator('#linux-source-file').selectOption(path);
        assert.equal(await page.locator('#linux-source-code').inputValue(),fs.readFileSync(path,'utf8'));
      }
      assert.equal(await page.getByRole('button',{name:'Run edited source in Linux'}).count(),1);
      await page.goto(url+'#/chapter/hardening-tinydb/5');
      const artifact=page.getByRole('link',{name:'Download the shared two-row TDB1 fixture'});
      const result=await page.request.get(await artifact.evaluate(el=>el.href));
      assert.equal(result.status(),200);
      assert.deepEqual(await result.body(),fs.readFileSync('dist/assets/tinydb-sample.tdb'));
      await page.goto(url+'#/chapter/hardening-tinydb/practice');
      const practice=page.locator('.practice-content');
      assert.match(await practice.textContent(),/python3 tools\/check_release_fixture\.py \.build\/files\/hardening-tinydb-5\/audit-output\.tdb/);
      assert.match(await practice.textContent(),/python3 tools\/check_reader_compatibility\.py --compiler gcc/);
      assert.equal(await practice.locator('.launch-command').textContent(),'make check-portability');
      await practice.getByRole('link',{name:'Open Browser Linux'}).click();
      assert.equal(await page.locator('#linux-command').textContent(),'make check-portability');
    }
    if (cases.portabilityWorkshop) {
      for (const topic of [1,4,9]) {
        await page.goto(url+'#/chapter/portable-c/'+topic);
        if(topic===1)assert.deepEqual(await page.locator('.lesson-table tbody th').allTextContents(),['ISO C17','POSIX','Win32','Linux-specific']);
        await page.locator('.native-example').getByRole('link',{name:'Open Browser Linux'}).click();
        assert.equal(await page.locator('#linux-command').textContent(),'make example EXAMPLE=portable-c-'+topic+' RUN_ONLY=1');
        const tools=page.locator('#linux-source-tools');
        if (!await tools.evaluate(element=>element.open)) await tools.locator(':scope > summary').click();
        for (const file of topic===4?['main.c','sink.h','core.c','host.c']:['main.c']) {
          const path='native/examples/portable-c-'+topic+'/'+file;
          await page.waitForFunction(path=>Array.from(document.querySelector('#linux-source-file').options).some(o=>o.value===path),path);
          await page.locator('#linux-source-file').selectOption(path);
          assert.equal(await page.locator('#linux-source-code').inputValue(),fs.readFileSync(path,'utf8'));
        }
        assert.equal(await page.getByRole('button',{name:'Run edited source in Linux'}).count(),1);
      }
      await page.goto(url+'#/chapter/portable-c/practice');
      const practice=page.locator('.practice-content');
      assert.match(await practice.textContent(),/tools\/check_portability\.py/);
      assert.match(await practice.textContent(),/native\/chapters\/portable-c\/recovery-contract\.c/);
      assert.match(await practice.textContent(),/Missing gives FILE_IO and truncated gives FILE_FORMAT/);
      assert.match(await practice.textContent(),/ID 7, Keep, score 88/);
      assert.match(await practice.textContent(),/ID 42, Lin, score 87/);
      assert.equal(await practice.locator('.launch-command').textContent(),'make check-portability');
      await practice.getByRole('link',{name:'Open Browser Linux'}).click();
      assert.equal(await page.locator('#linux-command').textContent(),'make check-portability');
      const recoverySource='native/chapters/portable-c/recovery-contract.c';
      const sourceTools=page.locator('#linux-source-tools');
      if (!await sourceTools.evaluate(element=>element.open)) await sourceTools.locator(':scope > summary').click();
      await page.waitForFunction(path=>Array.from(document.querySelector('#linux-source-file').options).some(o=>o.value===path),recoverySource);
      await page.locator('#linux-source-file').selectOption(recoverySource);
      assert.equal(await page.locator('#linux-source-code').inputValue(),fs.readFileSync(recoverySource,'utf8'));
    }
    if (chapter === 'portable-c') {
      await page.goto(url+'#/chapter/portable-c/7');
      await page.locator('#inline-editor-host #editor').waitFor();
      const draft=await editor.inputValue()+'\n// retained locale lesson draft';
      await editor.fill(draft);
      const tools=page.locator('#editor-tools');
      if(!await tools.evaluate(node=>node.open))await tools.locator('summary').click();
      const downloadPromise=page.waitForEvent('download');
      await page.locator('#download-button').click();
      const exported=fs.readFileSync(await (await downloadPromise).path(),'utf8');
      assert.equal(exported,draft);
      const extension=page.locator('.topic-extension');
      if(!await extension.evaluate(node=>node.open))await extension.locator('summary').click();
      const source=await extension.locator('pre code').textContent();
      assert.equal(source,fs.readFileSync('native/demos/manual-locale.c','utf8'));
      for(const [value,expected] of [['12.5','radix=.\nreading=12.50\ncount=13'],['0.25','radix=.\nreading=0.25\ncount=12'],['1000.5','radix=.\nreading=1000.50\ncount=15']]){
        await editor.fill(edited(source,[['const double value = 12.5;','const double value = '+value+';']]));
        await run(expected);
      }
      await page.reload();
      assert.equal(await editor.inputValue(),edited(source,[['const double value = 12.5;','const double value = 1000.5;']]));
      await editor.fill(exported);
      await page.evaluate(()=>navigator.serviceWorker.ready);
      await page.waitForFunction(()=>navigator.serviceWorker.controller!==null,null,{timeout:120000});
      await context.setOffline(true);
      try {
        await page.locator('.topic-content a[href="#/manual/printf.3/EXAMPLES"]').click();
        assert.match(await page.locator('#EXAMPLES').locator('..').textContent(),/pi = %.5f/);
        await page.goBack();
        await page.locator('.topic-content a[href="#/manual/printf.3/SEE_ALSO"]').click();
        await page.locator('#SEE_ALSO').locator('..').locator('a[href="#/manual/setlocale.3"]').click();
        assert.match(await page.locator('.manual-reader h1').textContent(),/setlocale/);
        await page.locator('#SEE_ALSO').locator('..').locator('a[href="#/manual/localeconv.3"]').click();
        assert.match(await page.locator('.manual-reader h1').textContent(),/localeconv/);
        for(const [href,section,expected] of [
          ['#/manual/setlocale.3/DESCRIPTION','DESCRIPTION',/LC_NUMERIC/],
          ['#/manual/localeconv.3/SYNOPSIS','SYNOPSIS',/locale.h[\s\S]*struct lconv/],
          ['#/manual/localeconv.3/RETURN_VALUE','RETURN_VALUE',/may be overwritten/],
          ['#/manual/printf.3/ATTRIBUTES','ATTRIBUTES',/MT-Safe locale/],
          ['#/manual/setlocale.3/ATTRIBUTES','ATTRIBUTES',/MT-Unsafe const:locale env/],
          ['#/manual/localeconv.3/ATTRIBUTES','ATTRIBUTES',/MT-Unsafe race:localeconv locale/]
        ]){
          await page.goto(url+'#/chapter/portable-c/7');
          await page.locator('.topic-content a[href="'+href+'"]').click();
          assert.match(await page.locator('#'+section).locator('..').textContent(),expected);
        }
        await page.goto(url+'#/chapter/portable-c/7');
        await page.locator('.topic-content a[href="#/reference/manual-attributes"]').click();
        assert.match(await page.locator('.manual-reader h1').textContent(),/Course notes: attributes/);
        await page.goto(url+'#/chapter/portable-c/7');
        await page.reload();
        assert.equal(await editor.inputValue(),exported);
        await page.locator('.topic-extension summary').click();
        for(const width of [320,390,768]){
          await page.setViewportSize({width,height:900});
          assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
        }
        await page.locator('.topic-extension').screenshot({path:'test-results/locale-manual-768.png'});
      } finally {
        await context.setOffline(false);
        await page.setViewportSize({width:390,height:900});
      }
    }
    if (cases.guaranteesWorkshop) {
      for (const topic of [8,9,10]) {
        await page.goto(url+'#/chapter/c-guarantees/'+topic);
        await page.locator('.native-example').getByRole('link',{name:'Open Browser Linux'}).click();
        assert.equal(await page.locator('#linux-command').textContent(),'make example EXAMPLE=c-guarantees-'+topic+' RUN_ONLY=1');
        const tools=page.locator('#linux-source-tools');
        if (!await tools.evaluate(element=>element.open)) await tools.locator(':scope > summary').click();
        const path='native/examples/c-guarantees-'+topic+'/main.c';
        await page.waitForFunction(path=>Array.from(document.querySelector('#linux-source-file').options).some(o=>o.value===path),path);
        await page.locator('#linux-source-file').selectOption(path);
        assert.equal(await page.locator('#linux-source-code').inputValue(),fs.readFileSync(path,'utf8'));
        assert.equal(await page.getByRole('button',{name:'Run edited source in Linux'}).count(),1);
      }
      await page.goto(url+'#/chapter/c-guarantees/practice');
      const practice=page.locator('.practice-content');
      assert.match(await practice.textContent(),/tools\/check_numeric\.py/);
      assert.equal(await practice.locator('.launch-command').textContent(),'make check-numeric');
      await practice.getByRole('link',{name:'Open Browser Linux'}).click();
      assert.equal(await page.locator('#linux-command').textContent(),'make check-numeric');
    }
    if (cases.standardsWorkshop) {
      await page.goto(url+'#/chapter/standards-evolution/2');
      await page.locator('#inline-editor-host #editor').waitFor();
      const starter=await page.evaluate(()=>authoredLessons.content['standards-evolution'].topics['2'].code);
      const enabled=edited(starter,[['FORCE_PORTABLE 1','FORCE_PORTABLE 0']]);
      await editor.fill(enabled);
      async function observeWidth(threshold) {
        await page.locator('#run-button').click();
        await page.waitForFunction(()=>!document.querySelector('#editor').readOnly);
        assert.equal(await page.locator('#engine-status').textContent(),'Run finished');
        const result=await page.locator('#output').textContent();
        const m=/^branch=(extension|uint64_fallback) storage_bits=(\d+) threshold=(\d+) pass=([01]) preserves_uint64=1$/.exec(result);
        assert.ok(m,result);
        const width=Number(m[2]);
        assert.equal(Number(m[3]),threshold);
        assert.equal(Number(m[4]),Number(width>=threshold));
        assert.equal(width,m[1]==='extension'?128:64);
        return width;
      }
      const width=await observeWidth(64);
      await editor.fill(edited(enabled,[['threshold=64','threshold=128']]));
      assert.equal(await observeWidth(128),width);
      console.log('Observed inline optional wide storage bits='+width);
      await page.locator('.native-alternative > summary').click();
      await page.locator('.native-example').getByRole('link',{name:'Open Browser Linux'}).click();
      assert.equal(await page.locator('#linux-command').textContent(),'make example EXAMPLE=standards-evolution-2 RUN_ONLY=1');
      const tools=page.locator('#linux-source-tools');
      if (!await tools.evaluate(element=>element.open)) await tools.locator(':scope > summary').click();
      const path='native/examples/standards-evolution-2/main.c';
      await page.waitForFunction(path=>Array.from(document.querySelector('#linux-source-file').options).some(o=>o.value===path),path);
      await page.locator('#linux-source-file').selectOption(path);
      assert.equal(await page.locator('#linux-source-code').inputValue(),fs.readFileSync(path,'utf8'));
      await page.goto(url+'#/chapter/standards-evolution/practice');
      const practice=page.locator('.practice-content');
      assert.match(await practice.textContent(),/cat tools\/standards\.py/);
      assert.equal(await practice.locator('.launch-command').textContent(),'make standards-matrix');
      await practice.getByRole('link',{name:'Open Browser Linux'}).click();
      assert.equal(await page.locator('#linux-command').textContent(),'make standards-matrix');

      await page.goto(url+'#/chapter/standards-evolution/3');
      await page.locator('#inline-editor-host #editor').waitFor();
      const draft=await editor.inputValue()+'\n// retained feature probe draft';
      await editor.fill(draft);
      const tools31=page.locator('#editor-tools');
      if (!await tools31.evaluate(element=>element.open)) await tools31.locator('summary').click();
      const downloadPromise=page.waitForEvent('download');
      await page.locator('#download-button').click();
      const exported=fs.readFileSync(await (await downloadPromise).path(),'utf8');
      assert.equal(exported,draft);
      const extension=page.locator('.topic-extension');
      if (!await extension.evaluate(element=>element.open)) await extension.locator('summary').click();
      const source=await extension.locator('pre code').textContent();
      assert.equal(source,fs.readFileSync('native/demos/manual-standards.c','utf8'));
      for(const [value,expected] of [[42,'needed=5'],[7,'needed=4'],[105,'needed=6']]){
        await editor.fill(edited(source,[['int id = 42;','int id = '+value+';']]));
        await run(expected);
      }
      await page.reload();
      assert.equal(await editor.inputValue(),edited(source,[['int id = 42;','int id = 105;']]));
      await editor.fill(exported);
      await page.evaluate(()=>navigator.serviceWorker.ready);
      await page.waitForFunction(()=>navigator.serviceWorker.controller!==null,null,{timeout:120000});
      await context.setOffline(true);
      try {
        for(const [topic,section,expected] of [['1','STANDARDS',/POSIX\.1-2008/],['1','HISTORY',/SUSv2[\s\S]*C99/],['2','SYNOPSIS',/_POSIX_C_SOURCE[\s\S]*200809L/]]){
          await page.goto(url+'#/chapter/standards-evolution/'+topic);
          await page.locator('.topic-content a[href="#/manual/printf.3/'+section+'"]').first().click();
          assert.match(await page.locator('#'+section).locator('..').textContent(),expected);
          await page.goBack();
        }
        await page.goto(url+'#/chapter/standards-evolution/2');
        await page.locator('.topic-content a[href="#/manual/feature_test_macros.7"]').click();
        assert.match(await page.locator('.manual-reader h1').textContent(),/feature_test_macros/);
        await page.goto(url+'#/chapter/standards-evolution/3');
        await page.reload();
        assert.equal(await editor.inputValue(),exported);
        await page.locator('.topic-extension summary').click();
        for(const width of [320,390,768]){
          await page.setViewportSize({width,height:900});
          assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
        }
        await page.locator('.topic-extension').screenshot({path:'test-results/standards-manual-768.png'});
      } finally {
        await context.setOffline(false);
        await page.setViewportSize({width:390,height:900});
      }
    }
    for (const id of cases.practices) {
      await page.goto(url + '#/lesson/' + id);
      await page.locator('#practice-editor-host #editor').waitFor();
      const reference = await page.evaluate(key => {
        const lesson = LESSONS.find(item => item.id === key);
        return { code: lesson.solution, cases: lesson.tests.length };
      }, id);
      if (id === 'merge-runs') {
        await editor.fill(edited(reference.code, [['a[i].key <= b[j].key', 'a[i].key < b[j].key']]));
        await page.locator('#check-button').click();
        await page.waitForFunction(() => document.querySelector('#engine-status').textContent === 'Practice checks finished');
        assert.equal(await page.locator('#test-count').textContent(), '3/5');
      }
      if (id === 'records') {
        await editor.fill(edited(reference.code, [['return UPDATED;', "rows[(i + 1) % count].name[0] = '?';\n            return UPDATED;"]]));
        await run('unexpected row change');
        await editor.fill(edited(reference.code, [['return UPDATED;', 'return (Result)99;']]));
        await run('invalid update status');
        await editor.fill(edited(reference.code, [['memcpy(rows[i].name, name, strlen(name) + 1);',
          "memset(rows[i].name, 'x', sizeof rows[i].name);"]]));
        await run('name is missing its terminator');
        await editor.fill(edited(reference.code, [['    if (!name', "    rows[0].name[0] = '?';\n    if (!name"]]));
        await page.locator('[data-console="input"]').click();
        await page.locator('#stdin').fill('2\n\n');
        await run('unexpected row change');
      }
      await editor.fill(reference.code);
      await page.locator('#check-button').click();
      await page.waitForFunction(() => document.querySelector('#engine-status').textContent === 'Practice checks finished');
      assert.equal(await page.locator('#test-count').textContent(), reference.cases + '/' + reference.cases);
    }
    if (cases.parsingWorkshop) {
      const legacy = '#include <stdio.h>\nint main(void) { puts("my existing single-file draft"); return 0; }\n';
      await page.evaluate(({ legacy }) => {
        const key='c-foundry-v1', state=JSON.parse(localStorage.getItem(key));
        const id='example-parsing-1';
        state.drafts[id]=legacy;
        delete state.fileDrafts[id];
        delete state.multiFileDrafts[id];
        delete state.replacements[id];
        localStorage.setItem(key, JSON.stringify(state));
      }, { legacy });
      await page.goto(url + '#/chapter/parsing/1');
      await page.reload();
      await editor.waitFor();
      assert.equal(await editor.inputValue(), legacy);
      assert.equal(await page.locator('#source-files').isVisible(), false);
      await run('my existing single-file draft');
      const tools = page.locator('#editor-tools');
      if (!await tools.evaluate(element => element.open)) await tools.locator('summary').click();
      await page.locator('#reset-button').click();
      await page.getByRole('button', { name:'lexer.c', exact:true }).waitFor();
      await run(cases.starters[0]);
      await editor.fill('#include <stdio.h>\nint main(void) { puts("new draft without lexer include"); return 0; }\n');
      await page.reload();
      await page.getByRole('button', { name:'lexer.c', exact:true }).waitFor();
      await run('new draft without lexer include');
      if (!await tools.evaluate(element => element.open)) await tools.locator('summary').click();
      await page.locator('#undo-replace-button').click();
      assert.equal(await editor.inputValue(), legacy);
      assert.equal(await page.locator('#source-files').isVisible(), false);
      await run('my existing single-file draft');

      // Repeat with the full original lexer (not a trivial standalone test).
      const fullLegacy = fs.readFileSync('tests/fixtures/parsing-1-legacy.c','utf8');
      const unrelated = '/* unrelated saved source */';
      await page.evaluate(({ fullLegacy, unrelated }) => {
        const key='c-foundry-v1', state=JSON.parse(localStorage.getItem(key));
        const id='example-parsing-1';
        state.drafts[id]=fullLegacy;
        state.drafts['example-functions-1']=unrelated;
        delete state.fileDrafts[id]; delete state.multiFileDrafts[id];
        localStorage.setItem(key,JSON.stringify(state));
      }, { fullLegacy, unrelated });
      await page.reload();
      assert.equal(await editor.inputValue(), fullLegacy);
      const second = await context.newPage();
      second.on('pageerror', error => errors.push(error.message));
      await second.goto(url+'#/chapter/parsing/1');
      const secondEditor=second.locator('#editor'), secondTools=second.locator('#editor-tools');
      await secondEditor.waitFor();
      assert.equal(await secondEditor.inputValue(),fullLegacy);
      if (!await secondTools.evaluate(element=>element.open)) await secondTools.locator('summary').click();
      await second.locator('#reset-button').click();
      await second.getByRole('button',{name:'lexer.c',exact:true}).waitFor();
      const newMain=await secondEditor.inputValue();
      await secondEditor.fill(newMain+'\n/* new layout B */\n');
      const editedLegacy=fullLegacy+'\n/* legacy A remains standalone */\n';
      await editor.fill(editedLegacy);
      await page.reload();
      assert.equal(await editor.inputValue(),editedLegacy);
      assert.equal(await page.locator('#source-files').isVisible(),false);
      await run('words=3 numbers=0 punctuation=2');
      assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('c-foundry-v1')).drafts['example-functions-1']),unrelated);
      // A stale new-layout edit must not inherit the newer legacy main either.
      await secondEditor.fill(newMain+'\n/* new layout B wins coherent bundle */\n');
      await page.reload();
      await page.getByRole('button',{name:'lexer.c',exact:true}).waitFor();
      assert.equal(await editor.inputValue(),newMain+'\n/* new layout B wins coherent bundle */\n');
      await run(cases.starters[0]);
      // Concurrent edits within the same layout preserve different source files.
      await second.reload();
      await secondEditor.waitFor();
      const latestMain=newMain+'\n/* main B same layout */\n';
      await secondEditor.fill(latestMain);
      await page.getByRole('button',{name:'lexer.h',exact:true}).click();
      const editedHeader=(await editor.inputValue())+'\n/* header A */\n';
      await editor.fill(editedHeader);
      await second.getByRole('button',{name:'lexer.c',exact:true}).click();
      const editedLexer=(await secondEditor.inputValue())+'\n/* lexer B */\n';
      await secondEditor.fill(editedLexer);
      await page.reload();
      assert.equal(await editor.inputValue(),latestMain);
      await page.getByRole('button',{name:'lexer.h',exact:true}).click();
      assert.equal(await editor.inputValue(),editedHeader);
      await page.getByRole('button',{name:'lexer.c',exact:true}).click();
      assert.equal(await editor.inputValue(),editedLexer);
      await run(cases.starters[0]);
      await second.close();
    }
    assert.deepEqual(errors, []);
    console.log('PASS ' + chapter + ' browser starters, edits, restored examples, models and graded practices');
  } finally {
    await context.close();
  }
}

(async () => {
  const { server, url } = await start({ root: '.build/site' });
  let browser;
  try {
    browser = await chromium.launch({
      executablePath: process.env.CHROMIUM_PATH ||
        (fs.existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : chromium.executablePath()),
      headless: true
    });
    const selected = process.argv.slice(2);
    if (selected.length) assert.ok(selected.every(key => Object.hasOwn(chapters, key)), 'Unknown chapter');
    for (const chapter of selected.length ? selected : Object.keys(chapters)) {
      await verifyChapter(browser, url, chapter, chapters[chapter]);
    }
  } finally {
    await browser?.close();
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
