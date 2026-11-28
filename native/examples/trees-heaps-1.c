#include <stdio.h>

typedef struct Node {
  int key;
  struct Node *left, *right;
} Node;

void inorder(const Node *node) {
  if (!node) return;
  inorder(node->left);
  printf(" %d", node->key);
  inorder(node->right);
}

void preorder(const Node *node) {
  if (!node) return;
  printf(" %d", node->key);
  preorder(node->left);
  preorder(node->right);
}

void postorder(const Node *node) {
  if (!node) return;
  postorder(node->left);
  postorder(node->right);
  printf(" %d", node->key);
}

int main(void) {
  Node a = {1, NULL, NULL}, b = {3, NULL, NULL}, root = {2, &a, &b};
  printf("inorder:"); inorder(&root); puts("");
  printf("preorder:"); preorder(&root); puts("");
  printf("postorder:"); postorder(&root); puts("");
  return 0;
}
