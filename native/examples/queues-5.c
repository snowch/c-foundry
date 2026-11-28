#include <limits.h>
#include <stdbool.h>
#include <stdio.h>

bool apply(char op, int left, int right, int *out) {
  if (op == '+') {
    if ((right > 0 && left > INT_MAX - right) ||
        (right < 0 && left < INT_MIN - right)) return false;
    *out = left + right;
  } else if (op == '-') {
    if ((right > 0 && left < INT_MIN + right) ||
        (right < 0 && left > INT_MAX + right)) return false;
    *out = left - right;
  } else return false;
  return true;
}

bool evaluate(const char *s, int *out) {
  int stack[32];
  size_t n = 0;
  for (; *s; ++s) {
    if (*s == ' ') continue;
    if (*s >= '0' && *s <= '9') {
      if (n == 32) return false;
      stack[n++] = *s - '0';
    } else {
      if (n < 2) return false;
      int right = stack[--n];
      int left = stack[--n];
      int result;
      if (!apply(*s, left, right, &result)) return false;
      stack[n++] = result;
    }
  }
  if (n != 1) return false;
  *out = stack[0];
  return true;
}

int main(void) {
  int value = 99;
  bool ok = evaluate("8 3 - 2 +", &value);
  if (ok) printf("ok=1 result=%d\n", value);
  else printf("ok=0 output_unchanged=%d\n", value == 99);
  return 0;
}
