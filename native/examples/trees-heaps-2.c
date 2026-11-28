#include <stdio.h>

typedef struct Node {
  int key;
  struct Node *left, *right;
} Node;

Node *insert(Node *root, Node *item) {
  if (!root) return item;
  if (item->key < root->key) root->left = insert(root->left, item);
  else if (item->key > root->key) root->right = insert(root->right, item);
  return root;
}

const Node *find(const Node *node, int key) {
  while (node && node->key != key)
    node = key < node->key ? node->left : node->right;
  return node;
}

int main(void) {
  Node nodes[] = {{2, NULL, NULL}, {1, NULL, NULL}, {3, NULL, NULL}};
  Node *root = NULL;
  for (size_t i = 0; i < 3; ++i) root = insert(root, &nodes[i]);
  printf("three=%d second_missing=%d\n", find(root, 3) != NULL,
         find(root, 7) == NULL);
  return 0;
}
