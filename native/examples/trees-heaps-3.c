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

int height(const Node *node) {
  if (!node) return 0;
  int left = height(node->left), right = height(node->right);
  return 1 + (left > right ? left : right);
}

size_t visits(const Node *node, int target) {
  size_t steps = 0;
  while (node) {
    ++steps;
    if (node->key == target) break;
    node = target < node->key ? node->left : node->right;
  }
  return steps;
}

int main(void) {
  Node chain_nodes[] = {{1, NULL, NULL}, {2, NULL, NULL}, {3, NULL, NULL}};
  Node balanced_nodes[] = {{2, NULL, NULL}, {1, NULL, NULL}, {3, NULL, NULL}};
  Node *chain = NULL, *balanced = NULL;
  for (size_t i = 0; i < 3; ++i) {
    chain = insert(chain, &chain_nodes[i]);
    balanced = insert(balanced, &balanced_nodes[i]);
  }
  printf("chain_height=%d balanced_height=%d\n", height(chain), height(balanced));
  printf("visits=%zu,%zu\n", visits(chain, 3), visits(balanced, 3));
  return 0;
}
